import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  X,
  Share2,
  Download,
  Star,
  AlertTriangle,
  Rewind,
} from 'lucide-react';
import { Float32Mlp, makeClonePolicy } from '../ai/behavioralCloning.ts';
import { classicalMathPolicy } from '../ai/classicalController.ts';
import { ppoActorPolicy } from '../ai/ppoPolicy.ts';
import { makeNeatPolicy, STARTER_NEAT_CHAMPION } from '../ai/starterChampion.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { FIXED_DT, ttcColor } from '../core/physics.ts';
import { RingBuffer } from '../core/ringBuffer.ts';
import { CORRIDORS } from '../core/roadSpline.ts';
import {
  CAMPAIGN_MISSIONS,
  buildDailyConfig,
  buildMissionConfig,
} from '../core/scenarios.ts';
import { HighwaySimulation } from '../core/simulation.ts';
import {
  POLICY_META,
  type ChaosKind,
  type PolicyId,
  type SimConfig,
  type SimSnapshot,
} from '../core/types.ts';
import { HighwayCanvas } from '../game/HighwayCanvas.tsx';
import { useAppStore } from '../store/useAppStore.ts';
import { serializeTelemetryCsv, type TelemetryRow } from '../utils/csvCodec.ts';
import { decodeReplayParams, encodeReplayParams } from '../utils/urlCodec.ts';

type PlayTab = 'missions' | 'battle' | 'daily';

const SALIENCY_LABELS = [
  'Far Left',
  'Near Left',
  'Center Ray',
  'Near Right',
  'Far Right',
  'Speed',
  'Lane Offset',
  'Heading Err',
  'Road Grip μ',
];

export function ProvingGroundPage() {
  const [searchParams] = useSearchParams();
  const lens = useAppStore((s) => s.lens);
  const toggleLens = useAppStore((s) => s.toggleLens);
  const activeTermId = useAppStore((s) => s.activeTermId);
  const missionStars = useAppStore((s) => s.missionStars);
  const setMissionStars = useAppStore((s) => s.setMissionStars);
  const recordDailyScore = useAppStore((s) => s.recordDailyScore);
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);

  const urlParsed = decodeReplayParams(searchParams.toString());

  const [tab, setTab] = useState<PlayTab>(
    urlParsed.mode === 'battle'
      ? 'battle'
      : urlParsed.mode === 'daily'
        ? 'daily'
        : 'missions'
  );
  const [missionIdx, setMissionIdx] = useState(0);
  const [manualMode, setManualMode] = useState(urlParsed.mode === 'manual');
  const [playing, setPlaying] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 960 : true
  );
  const [showRays, setShowRays] = useState(true);
  const [showShadows, setShowShadows] = useState(true);
  const [focusPolicy, setFocusPolicy] = useState<PolicyId>(urlParsed.focus ?? 'math');
  const [snapshot, setSnapshot] = useState<SimSnapshot | null>(null);
  const [scrubIdx, setScrubIdx] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [bufferSize, setBufferSize] = useState(0);

  const simRef = useRef<HighwaySimulation | null>(null);
  const ringRef = useRef<RingBuffer<SimSnapshot>>(new RingBuffer<SimSnapshot>(1800));
  const csvRowsRef = useRef<TelemetryRow[]>([]);
  const keysRef = useRef({ left: false, right: false, gas: false, brake: false });

  const activeMission = CAMPAIGN_MISSIONS[missionIdx] ?? CAMPAIGN_MISSIONS[0];

  const makeConfig = (): { config: SimConfig; dateKey?: string } => {
    const battlePolicies: PolicyId[] = manualMode
      ? ['manual', 'math', 'neat', 'rl']
      : ['math', 'neat', 'clone', 'rl'];

    if (tab === 'daily') {
      return buildDailyConfig(battlePolicies);
    }
    if (tab === 'battle') {
      return {
        config: {
          seed: urlParsed.seed ?? 404999,
          corridorId: urlParsed.preset ?? 'nh-909',
          weather: urlParsed.weather ?? 'wet',
          mode: 'battle',
          targetSpeedKmh: 82,
          durationMeters: 620,
          trafficCount: 18,
          laneCount: 4,
          laneWidth: 3.5,
          chaosRate: 0.42,
          sensorNoiseStd: 0.25,
          sensorDropoutRate: 0.04,
          latencyTicks: 4,
          activePolicies: battlePolicies,
        },
      };
    }
    return {
      config: buildMissionConfig(
        activeMission,
        manualMode ? ['manual'] : ['math', 'neat', 'clone', 'rl']
      ),
    };
  };

  const resetSim = () => {
    const { config } = makeConfig();
    const neatPol = makeNeatPolicy(neatChampion ?? STARTER_NEAT_CHAMPION);
    const cloneNet = cloneModel ? Float32Mlp.deserialize(cloneModel) : null;
    const clonePol = makeClonePolicy(cloneNet);

    const sim = new HighwaySimulation(config, {
      math: classicalMathPolicy,
      neat: neatPol,
      clone: clonePol,
      rl: ppoActorPolicy,
    });
    simRef.current = sim;
    ringRef.current.clear();
    csvRowsRef.current = [];
    setScrubIdx(null);
    setBufferSize(0);
    setFocusPolicy(manualMode ? 'manual' : 'math');
    const snap = sim.snapshot();
    ringRef.current.push(snap);
    setSnapshot(snap);
    setPlaying(true);
    setStatusMsg('');
  };

  useEffect(() => {
    resetSim();
  }, [tab, missionIdx, manualMode, cloneModel, neatChampion]);

  // Fixed-timestep simulation loop (pauses cleanly when TermRefresher modal open or tab hidden)
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let lastUi = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dtReal = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!playing || activeTermId || scrubIdx !== null || document.hidden || !simRef.current) {
        audioEngine.silenceDriveFoley();
        return;
      }

      acc += dtReal;
      while (acc >= FIXED_DT) {
        const k = keysRef.current;
        const steer = (k.right ? 1 : 0) - (k.left ? 1 : 0);
        const throttle = (k.gas ? 0.95 : 0) - (k.brake ? 1.0 : 0);
        simRef.current.step({ steer, throttle });
        const snap = simRef.current.snapshot();
        ringRef.current.push(snap);

        // Record sparse telemetry row every 6 ticks (10 Hz CSV log)
        const lead = snap.egos[0];
        if (lead && snap.tick % 6 === 0) {
          csvRowsRef.current.push({
            timeSec: Number(snap.timeSec.toFixed(2)),
            policy: lead.policy,
            x: Number(lead.x.toFixed(2)),
            y: Number(lead.y.toFixed(2)),
            speedKmh: Number((lead.v * 3.6).toFixed(1)),
            steerDeg: Number((lead.delta * 57.3).toFixed(1)),
            aLong: Number(lead.aLong.toFixed(2)),
            aLat: Number(lead.aLat.toFixed(2)),
            jerk: Number(lead.jerk.toFixed(2)),
            ttc: Number(Math.min(99, lead.frontTtc).toFixed(2)),
            mu: Number(lead.mu.toFixed(2)),
            state: lead.stateLabel,
          });
        }

        if (snap.finished) {
          setPlaying(false);
          const focus = snap.egos.find((e) => e.policy === focusPolicy) ?? snap.egos[0];
          if (focus && !focus.crashed && tab === 'missions') {
            const avgKmh = (focus.distance / Math.max(0.1, focus.ticks / 60)) * 3.6;
            const rmsJerk = Math.sqrt(focus.jerkSqSum / Math.max(1, focus.ticks));
            const stars =
              1 +
              (rmsJerk <= activeMission.maxJerkTarget ? 1 : 0) +
              (avgKmh >= activeMission.minAvgKmhTarget ? 1 : 0);
            setMissionStars(activeMission.id, stars);
            audioEngine.playCertificationChord();
            setStatusMsg(`Mission ${activeMission.number} passed! Earned ${stars}/3 stars.`);
          } else if (focus && !focus.crashed && tab === 'daily') {
            const { dateKey } = buildDailyConfig(['math']);
            recordDailyScore(dateKey, Math.round(focus.score));
            audioEngine.playCertificationChord();
            setStatusMsg(`Daily Corridor finished! Score ${Math.round(focus.score)}.`);
          }
          break;
        }
        acc -= FIXED_DT;
      }

      if (now - lastUi > 48) {
        lastUi = now;
        const latest = ringRef.current.latest() ?? null;
        setSnapshot(latest);
        setBufferSize(ringRef.current.size);
        const f = latest?.egos.find((e) => e.policy === focusPolicy) ?? latest?.egos[0];
        if (f) {
          audioEngine.updateDriveFoley(f.v, f.slipping, latest?.weather === 'wet' || latest?.weather === 'monsoon');
          if (f.frontTtc < 1.2) {
            audioEngine.playSonar(0, f.frontTtc);
          }
        }
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      audioEngine.silenceDriveFoley();
    };
  }, [playing, activeTermId, scrubIdx, focusPolicy, tab, missionIdx]);

  // Conflict-free Keyboard Map (never bind bare Tab — reserved by PixiJS v8)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'x' || e.key === 'X') {
        setDrawerOpen((o) => !o);
      } else if (e.key === 'e' || e.key === 'E') {
        toggleLens();
      } else if (e.key === 'r' || e.key === 'R') {
        const sz = ringRef.current.size;
        if (sz > 10) {
          setPlaying(false);
          const idx = Math.max(0, sz - 300);
          setScrubIdx(idx);
          setSnapshot(ringRef.current.get(idx) ?? null);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = true;
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        keysRef.current.gas = true;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        keysRef.current.brake = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.gas = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.brake = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [toggleLens]);

  const handleChaos = (kind: ChaosKind, targetS?: number, targetLane?: number) => {
    audioEngine.unlock();
    audioEngine.playClick();
    if (!simRef.current) return;
    simRef.current.injectChaos(kind, targetS, targetLane);
    setStatusMsg(`Injected ${kind.replace('-', ' ')} ahead!`);
  };

  const handleShare = async () => {
    const sim = simRef.current;
    if (!sim) return;
    const qs = encodeReplayParams({
      seed: sim.config.seed,
      mode: manualMode ? 'manual' : tab === 'missions' ? 'campaign' : tab,
      preset: sim.config.corridorId,
      weather: sim.config.weather,
      focus: focusPolicy,
      lens,
    });
    const full = `${window.location.origin}/play${qs}`;
    try {
      await navigator.clipboard.writeText(full);
      setStatusMsg('Shareable replay URL copied!');
    } catch {
      setStatusMsg(`URL: /play${qs}`);
    }
  };

  const handleExportCsv = () => {
    const csv = serializeTelemetryCsv(csvRowsRef.current);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DriverNotFound-telemetry-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${csvRowsRef.current.length} telemetry rows.`);
  };

  const focusEgo =
    snapshot?.egos.find((e) => e.policy === focusPolicy) ?? snapshot?.egos[0];
  const corridorMeta = snapshot ? CORRIDORS[snapshot.corridorId] : CORRIDORS['hyderabad-orr'];

  const setTouchKey = (k: 'left' | 'right' | 'gas' | 'brake', val: boolean) => {
    audioEngine.unlock();
    keysRef.current[k] = val;
  };

  return (
    <div className="min-h-screen lg:h-dvh flex flex-col bg-[#05080d] text-[#eef3fa]">
      <TopBar subtitle={`Proving Ground · ${corridorMeta.name}`} />

      {/* Top Mode & Controls Bar */}
      <div className="bg-[#0c131f] border-b border-[rgba(148,163,184,0.16)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="dnf-seg">
            <button
              type="button"
              onClick={() => setTab('missions')}
              className={`dnf-seg-btn ${tab === 'missions' ? 'active' : ''}`}
            >
              10 Missions
            </button>
            <button
              type="button"
              onClick={() => setTab('battle')}
              className={`dnf-seg-btn ${tab === 'battle' ? 'active' : ''}`}
            >
              4-Brain Chaos
            </button>
            <button
              type="button"
              onClick={() => setTab('daily')}
              className={`dnf-seg-btn ${tab === 'daily' ? 'active' : ''}`}
            >
              Daily Seed
            </button>
          </div>

          <button
            type="button"
            onClick={() => setManualMode((m) => !m)}
            className={`dnf-btn !min-h-[32px] !py-1 !px-2.5 !text-[11.5px] ${
              manualMode ? 'dnf-btn-amber' : ''
            }`}
          >
            {manualMode ? 'Manual: ON' : 'Auto AI'}
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setScrubIdx(null);
              setPlaying((p) => !p);
            }}
            className="dnf-btn dnf-btn-cyan !min-h-[32px] !py-1 !px-2.5"
          >
            {playing && scrubIdx === null ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{playing && scrubIdx === null ? 'Pause' : 'Run'}</span>
          </button>
          <button
            type="button"
            onClick={resetSim}
            className="dnf-btn !min-h-[32px] !py-1 !px-2.5"
            aria-label="Reset simulation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="dnf-btn !min-h-[32px] !py-1 !px-2.5"
            title="Copy Shareable Replay URL"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="dnf-btn !min-h-[32px] !py-1 !px-2.5"
            title="Export Telemetry CSV"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            className="dnf-btn !min-h-[32px] !py-1 !px-2.5"
            title="Toggle XAI Inspector (Hotkey X)"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Inspector</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="dnf-cockpit-grid flex-1 min-h-0 relative overflow-hidden">
        {/* Highway Stage */}
        <section className="flex flex-col min-h-0 relative bg-[#05080d]">
          <div className="relative flex-1 min-h-[380px]">
            <HighwayCanvas
              snapshot={snapshot}
              focusPolicyId={focusPolicy}
              showRays={showRays}
              showShadows={showShadows}
              onRoadClick={(sOff, laneIdx) => {
                const leadS = snapshot?.egos[0]?.s ?? 10;
                handleChaos('cone', leadS + sOff, laneIdx);
              }}
            />

            {/* Top-Left Compact Live Telemetry Overlay */}
            {focusEgo && (
              <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-2 pointer-events-none">
                <div className="bg-[#070b12]/90 border border-[rgba(148,163,184,0.28)] rounded-[2px] px-2.5 py-1.5 pointer-events-auto flex items-center gap-3 flex-wrap">
                  <div>
                    <div className="font-mono-tab text-[8.5px] text-[#64748b] uppercase flex items-center">
                      Speed <TermBadge termId="pure-pursuit" />
                    </div>
                    <div className="font-mono-tab text-[15px] font-bold text-[#eef3fa]">
                      {(focusEgo.v * 3.6).toFixed(0)} km/h
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tab text-[8.5px] text-[#64748b] uppercase flex items-center">
                      TTC <TermBadge termId="ttc" />
                    </div>
                    <div
                      className="font-mono-tab text-[15px] font-bold"
                      style={{ color: ttcColor(focusEgo.frontTtc) }}
                    >
                      {focusEgo.frontTtc > 30 ? '∞' : `${focusEgo.frontTtc.toFixed(2)} s`}
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <div className="font-mono-tab text-[8.5px] text-[#64748b] uppercase flex items-center">
                      Jerk <TermBadge termId="jerk" />
                    </div>
                    <div className="font-mono-tab text-[14px] font-bold text-[#eef3fa]">
                      {Math.abs(focusEgo.jerk).toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tab text-[8.5px] text-[#64748b] uppercase flex items-center">
                      Grip μ <TermBadge termId="friction-circle" />
                    </div>
                    <div
                      className="font-mono-tab text-[14px] font-bold"
                      style={{ color: focusEgo.slipping ? '#f43f5e' : '#34d399' }}
                    >
                      {focusEgo.mu.toFixed(2)}
                    </div>
                  </div>
                </div>

                {statusMsg && (
                  <div className="bg-[#070b12]/92 border border-[#34d399]/50 text-[#a7f3d0] font-mono-tab text-[10.5px] px-2.5 py-1.5 rounded-[2px] max-w-[240px]">
                    {statusMsg}
                  </div>
                )}
              </div>
            )}

            {/* Mobile / Manual On-Screen Touch Driving Pedals */}
            {manualMode && (
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                <div className="flex gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onPointerDown={() => setTouchKey('left', true)}
                    onPointerUp={() => setTouchKey('left', false)}
                    onPointerCancel={() => setTouchKey('left', false)}
                    onPointerLeave={() => setTouchKey('left', false)}
                    className="w-14 h-14 rounded-[4px] bg-[#0c131f]/90 border border-[rgba(148,163,184,0.45)] text-[#eef3fa] font-mono-tab text-xl font-bold active:bg-[#38bdf8]/30 canvas-touch-lock"
                    aria-label="Steer Left"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchKey('right', true)}
                    onPointerUp={() => setTouchKey('right', false)}
                    onPointerCancel={() => setTouchKey('right', false)}
                    onPointerLeave={() => setTouchKey('right', false)}
                    className="w-14 h-14 rounded-[4px] bg-[#0c131f]/90 border border-[rgba(148,163,184,0.45)] text-[#eef3fa] font-mono-tab text-xl font-bold active:bg-[#38bdf8]/30 canvas-touch-lock"
                    aria-label="Steer Right"
                  >
                    ▶
                  </button>
                </div>
                <div className="flex gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onPointerDown={() => setTouchKey('brake', true)}
                    onPointerUp={() => setTouchKey('brake', false)}
                    onPointerCancel={() => setTouchKey('brake', false)}
                    onPointerLeave={() => setTouchKey('brake', false)}
                    className="w-16 h-14 rounded-[4px] bg-[#f43f5e]/20 border border-[#f43f5e]/65 text-[#fda4af] font-mono-tab text-xs font-bold active:bg-[#f43f5e]/40 canvas-touch-lock"
                    aria-label="Brake"
                  >
                    BRK
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchKey('gas', true)}
                    onPointerUp={() => setTouchKey('gas', false)}
                    onPointerCancel={() => setTouchKey('gas', false)}
                    onPointerLeave={() => setTouchKey('gas', false)}
                    className="w-16 h-14 rounded-[4px] bg-[#34d399]/20 border border-[#34d399]/65 text-[#a7f3d0] font-mono-tab text-xs font-bold active:bg-[#34d399]/40 canvas-touch-lock"
                    aria-label="Throttle"
                  >
                    GAS
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Red-Team Chaos Injection + Ring-Buffer Scrubber Strip */}
          <div className="bg-[#0c131f] border-t border-[rgba(148,163,184,0.16)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 pb-safe">
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="font-mono-tab text-[9.5px] text-[#f59e0b] uppercase shrink-0 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Chaos:
              </span>
              {(['stalled-car', 'auto-cutin', 'wrong-way', 'puddle'] as ChaosKind[]).map((ck) => (
                <button
                  key={ck}
                  type="button"
                  onClick={() => handleChaos(ck)}
                  className="dnf-btn !min-h-[32px] !py-1 !px-2 !text-[10.5px] shrink-0"
                >
                  + {ck.replace('-', ' ')}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 min-w-[190px] flex-1 max-w-[300px]">
              <Rewind className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
              <input
                type="range"
                className="dnf-dial"
                aria-label="Ring-buffer slow motion scrubber"
                min={0}
                max={Math.max(1, bufferSize - 1)}
                value={scrubIdx ?? Math.max(0, bufferSize - 1)}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setPlaying(false);
                  setScrubIdx(idx);
                  const frame = ringRef.current.get(idx);
                  if (frame) setSnapshot(frame);
                }}
              />
              <span className="font-mono-tab text-[9.5px] text-[#9fb0c7] whitespace-nowrap">
                {scrubIdx !== null ? `-${((bufferSize - 1 - scrubIdx) / 60).toFixed(1)}s` : 'LIVE'}
              </span>
            </div>
          </div>
        </section>

        {/* Right XAI Inspector (Slide-over drawer on mobile < 960px) */}
        {drawerOpen && (
          <aside className="fixed lg:static inset-y-0 right-0 z-[80] w-[320px] sm:w-[360px] lg:w-auto max-w-[92vw] bg-[#0c131f] border-l border-[rgba(148,163,184,0.22)] flex flex-col min-h-0 overflow-hidden shadow-2xl lg:shadow-none">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#070b12] border-b border-[rgba(148,163,184,0.16)]">
              <div className="font-mono-tab text-[10.5px] font-bold text-[#38bdf8] uppercase flex items-center gap-1.5">
                XAI Inspector &amp; Missions
                <TermBadge termId="saliency" />
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="dnf-btn !min-h-[30px] !w-[30px] !p-0 lg:hidden"
                aria-label="Close Inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3.5">
              {/* Competing Brains Selector */}
              <div>
                <div className="font-mono-tab text-[9.5px] text-[#64748b] uppercase mb-1.5">
                  Focus Driver Cast
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {snapshot?.egos.map((e) => {
                    const pm = POLICY_META[e.policy];
                    const active = focusPolicy === e.policy;
                    return (
                      <button
                        key={e.policy}
                        type="button"
                        onClick={() => setFocusPolicy(e.policy)}
                        className={`p-2 rounded-[2px] border text-left cursor-pointer ${
                          active ? 'bg-[#121c2d]' : 'bg-[#070b12] border-[rgba(148,163,184,0.16)]'
                        }`}
                        style={active ? { borderColor: pm.color } : undefined}
                      >
                        <div className="flex items-center gap-1.5 font-mono-tab text-[10px] font-bold" style={{ color: pm.color }}>
                          <span className="w-2 h-2 rounded-[1px]" style={{ background: pm.color }} />
                          {pm.shortLabel}
                        </div>
                        <div className="font-mono-tab text-[9.5px] text-[#9fb0c7] mt-0.5">
                          {e.crashed ? 'CRASH' : e.stateLabel} · {Math.round(e.s)}m
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Plain-English / Engineer Counterfactual */}
              {focusEgo && (
                <div className="bg-[#070b12] border border-[rgba(148,163,184,0.18)] border-l-[3px] border-l-[#38bdf8] p-3 rounded-[2px]">
                  <div className="flex items-center justify-between font-mono-tab text-[9px] text-[#38bdf8] uppercase mb-1">
                    <span>Live Decision Reason ({lens === 'plain' ? 'Plain' : 'Eng'})</span>
                    <TermBadge termId="saliency" />
                  </div>
                  <p className="text-[12px] text-[#dbe6f5] m-0 leading-relaxed">
                    {focusEgo.counterfactual}
                  </p>
                </div>
              )}

              {/* Perturbation Saliency Bars */}
              {focusEgo && (
                <div className="bg-[#070b12] border border-[rgba(148,163,184,0.16)] p-3 rounded-[2px]">
                  <div className="font-mono-tab text-[9.5px] text-[#64748b] uppercase mb-2 flex items-center justify-between">
                    <span>Saliency Attribution</span>
                    <span className="text-[#34d399]">{showRays ? 'Rays ON' : 'Rays OFF'}</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {SALIENCY_LABELS.map((lbl, i) => {
                      const val = focusEgo.saliency[i] ?? 0.08;
                      return (
                        <div key={lbl} className="flex items-center gap-2 font-mono-tab text-[9.5px]">
                          <span className="w-[74px] text-[#9fb0c7] truncate">{lbl}</span>
                          <div className="flex-1 h-2 bg-[#121c2d] rounded-[1px] overflow-hidden">
                            <div
                              className="h-full bg-[#38bdf8]"
                              style={{ width: `${Math.min(100, Math.round(val * 240))}%` }}
                            />
                          </div>
                          <span className="w-7 text-right text-[#eef3fa]">{Math.round(val * 100)}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Layer Toggles */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowRays((v) => !v)}
                  className={`dnf-btn flex-1 !min-h-[32px] !text-[11px] ${showRays ? 'dnf-btn-cyan' : ''}`}
                >
                  LiDAR Rays
                </button>
                <button
                  type="button"
                  onClick={() => setShowShadows((v) => !v)}
                  className={`dnf-btn flex-1 !min-h-[32px] !text-[11px] ${showShadows ? 'dnf-btn-emerald' : ''}`}
                >
                  Shadows <TermBadge termId="occlusion" />
                </button>
              </div>

              {/* 10-Mission Selector */}
              {tab === 'missions' && (
                <div>
                  <div className="font-mono-tab text-[9.5px] text-[#64748b] uppercase mb-1.5">
                    10-Mission Certification Campaign
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {CAMPAIGN_MISSIONS.map((m, idx) => {
                      const stars = missionStars[m.id] ?? 0;
                      const active = idx === missionIdx;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMissionIdx(idx)}
                          className={`p-2.5 rounded-[2px] border text-left cursor-pointer ${
                            active
                              ? 'bg-[#121c2d] border-[#38bdf8]'
                              : 'bg-[#070b12] border-[rgba(148,163,184,0.14)] hover:border-[rgba(148,163,184,0.34)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tab text-[10px] font-bold text-[#eef3fa]">
                              #{m.number} {m.title}
                            </span>
                            <span className="flex items-center gap-0.5 text-[#f59e0b]">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-3 h-3 ${n <= stars ? 'fill-[#f59e0b]' : 'opacity-25'}`}
                                />
                              ))}
                            </span>
                          </div>
                          <div className="font-mono-tab text-[9.5px] text-[#64748b] mt-0.5">
                            {m.hazardTag} · {CORRIDORS[m.corridorId].city}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
