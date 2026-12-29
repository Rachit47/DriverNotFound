import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  Shuffle,
  Infinity as InfinityIcon,
  BookOpen,
  ArrowRight,
  Lock,
  CheckCircle2,
  Gamepad2,
  Zap,
  Eye,
  Info,
} from 'lucide-react';
import { Float32Mlp, makeClonePolicy } from '../ai/behavioralCloning.ts';
import { classicalMathPolicy } from '../ai/classicalController.ts';
import { ppoActorPolicy } from '../ai/ppoPolicy.ts';
import { makeNeatPolicy, STARTER_NEAT_CHAMPION } from '../ai/starterChampion.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { buildMissionPassedEvent, type SimulationEvent } from '../core/events.ts';
import { FIXED_DT, ttcColor } from '../core/physics.ts';
import { RingBuffer } from '../core/ringBuffer.ts';
import { CORRIDORS } from '../core/roadSpline.ts';
import {
  CAMPAIGN_MISSIONS,
  buildDailyConfig,
  buildMissionConfig,
  nextDynamicSeed,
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
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { serializeTelemetryCsv, type TelemetryRow } from '../utils/csvCodec.ts';
import { decodeReplayParams, encodeReplayParams } from '../utils/urlCodec.ts';

type PlayTab = 'missions' | 'battle' | 'daily';

const WELCOME_LS_KEY = 'dnf_play_welcomed_v1';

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

function readWelcomed(): boolean {
  try {
    return localStorage.getItem(WELCOME_LS_KEY) === '1';
  } catch {
    return true;
  }
}

function markWelcomed(): void {
  try {
    localStorage.setItem(WELCOME_LS_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function ProvingGroundPage() {
  useDocumentTitle('Proving Ground — DriverNotFound');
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
  const hasUrlSeed = urlParsed.seed !== undefined;

  const [tab, setTab] = useState<PlayTab>(
    urlParsed.mode === 'battle'
      ? 'battle'
      : urlParsed.mode === 'daily'
        ? 'daily'
        : 'missions'
  );
  const [missionIdx, setMissionIdx] = useState(0);
  const [manualMode, setManualMode] = useState(urlParsed.mode === 'manual');
  const [dynamicTraffic, setDynamicTraffic] = useState(!hasUrlSeed);
  const [endlessMode, setEndlessMode] = useState(false);
  const [activeSeed, setActiveSeed] = useState<number>(urlParsed.seed ?? CAMPAIGN_MISSIONS[0].seed);

  const [showWelcome, setShowWelcome] = useState<boolean>(() => !hasUrlSeed && !readWelcomed());
  const [playing, setPlaying] = useState<boolean>(() => hasUrlSeed || readWelcomed());
  const [slowMoPlayback, setSlowMoPlayback] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 960 : true
  );
  const [showRays, setShowRays] = useState(true);
  const [showShadows, setShowShadows] = useState(true);
  const [compareInfoOpen, setCompareInfoOpen] = useState(false);
  const [focusPolicy, setFocusPolicy] = useState<PolicyId>(urlParsed.focus ?? 'math');
  const [snapshot, setSnapshot] = useState<SimSnapshot | null>(null);
  const [scrubIdx, setScrubIdx] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [bufferSize, setBufferSize] = useState(0);
  const [debriefEvent, setDebriefEvent] = useState<SimulationEvent | null>(null);
  const [debriefStars, setDebriefStars] = useState<number | undefined>(undefined);
  const [inlineToast, setInlineToast] = useState<SimulationEvent | null>(null);

  const simRef = useRef<HighwaySimulation | null>(null);
  const ringRef = useRef<RingBuffer<SimSnapshot>>(new RingBuffer<SimSnapshot>(1800));
  const csvRowsRef = useRef<TelemetryRow[]>([]);
  const keysRef = useRef({ left: false, right: false, gas: false, brake: false });
  const seedSaltRef = useRef(1);
  const seenEventsRef = useRef<Set<string>>(new Set());
  const debriefShownRef = useRef(false);
  const skipAutoResetRef = useRef(false);

  const activeMission = CAMPAIGN_MISSIONS[missionIdx] ?? CAMPAIGN_MISSIONS[0];

  const makeConfig = (seedOverride?: number, endlessOverride?: boolean, tabOverride?: PlayTab, manualOverride?: boolean): { config: SimConfig; dateKey?: string } => {
    const useTab = tabOverride ?? tab;
    const useManual = manualOverride ?? manualMode;
    const useEndless = useTab === 'daily' ? false : (endlessOverride ?? endlessMode);
    const battlePolicies: PolicyId[] = useManual
      ? ['manual', 'math', 'neat', 'rl']
      : ['math', 'neat', 'clone', 'rl'];

    if (useTab === 'daily') {
      return buildDailyConfig(battlePolicies);
    }
    if (useTab === 'battle') {
      const corridorId = urlParsed.preset ?? 'nh-909';
      const corridor = CORRIDORS[corridorId];
      return {
        config: {
          seed: seedOverride ?? activeSeed,
          corridorId,
          weather: urlParsed.weather ?? 'wet',
          mode: 'battle',
          targetSpeedKmh: 84,
          durationMeters: 860,
          trafficCount: 22,
          laneCount: corridor.lanes,
          laneWidth: corridor.laneWidth,
          chaosRate: 0.44,
          sensorNoiseStd: 0.25,
          sensorDropoutRate: 0.04,
          latencyTicks: 4,
          activePolicies: battlePolicies,
          endless: useEndless,
        },
      };
    }
    return {
      config: buildMissionConfig(
        activeMission,
        useManual ? ['manual'] : ['math', 'neat', 'clone', 'rl'],
        { seed: seedOverride ?? activeSeed, endless: useEndless }
      ),
    };
  };

  const resetSim = (opts?: {
    seed?: number;
    autoStart?: boolean;
    endless?: boolean;
    tab?: PlayTab;
    manual?: boolean;
    focus?: PolicyId;
  }) => {
    const useTab = opts?.tab ?? tab;
    const useManual = opts?.manual ?? manualMode;
    const chosenSeed =
      opts?.seed ??
      (useTab === 'missions' && !dynamicTraffic
        ? activeMission.seed
        : activeSeed);

    const { config } = makeConfig(chosenSeed, opts?.endless, useTab, useManual);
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
    seenEventsRef.current.clear();
    debriefShownRef.current = false;

    setActiveSeed(config.seed);
    setScrubIdx(null);
    setSlowMoPlayback(false);
    setBufferSize(0);
    setDebriefEvent(null);
    setDebriefStars(undefined);
    setInlineToast(null);
    setFocusPolicy(opts?.focus ?? (useManual ? 'manual' : 'math'));

    const snap = sim.snapshot();
    ringRef.current.push(snap);
    setSnapshot(snap);
    setPlaying(opts?.autoStart ?? !showWelcome);
    setStatusMsg('');
  };

  // Re-initialize when key modes change
  useEffect(() => {
    if (skipAutoResetRef.current) {
      skipAutoResetRef.current = false;
      return;
    }
    const seedForRun =
      tab === 'missions' && !dynamicTraffic
        ? activeMission.seed
        : activeSeed;
    resetSim({ seed: seedForRun, autoStart: !showWelcome });
  }, [tab, missionIdx, manualMode, endlessMode, cloneModel, neatChampion]);

  // Auto-dismiss subtle inline telemetry toast after 4.5s
  useEffect(() => {
    if (!inlineToast) return;
    const id = window.setTimeout(() => setInlineToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [inlineToast]);

  // 0.25x Slow-Motion Ring-Buffer Rewind Playback
  useEffect(() => {
    if (!slowMoPlayback || scrubIdx === null) return;
    const id = window.setInterval(() => {
      setScrubIdx((prev) => {
        if (prev === null) return null;
        const maxIdx = Math.max(0, ringRef.current.size - 1);
        if (prev >= maxIdx) {
          setSlowMoPlayback(false);
          return maxIdx;
        }
        const next = prev + 1;
        const frame = ringRef.current.get(next);
        if (frame) setSnapshot(frame);
        return next;
      });
    }, 66); // ~15 fps = 0.25x of 60 Hz sim
    return () => window.clearInterval(id);
  }, [slowMoPlayback, scrubIdx !== null]);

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

      if (!playing || showWelcome || activeTermId || scrubIdx !== null || slowMoPlayback || document.hidden || !simRef.current) {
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

        // Check for real causal events emitted for focused vehicle
        const focus = snap.egos.find((e) => e.policy === focusPolicy) ?? snap.egos[0];
        if (focus) {
          for (const ev of snap.events) {
            if (ev.policy !== focus.policy || seenEventsRef.current.has(ev.id)) continue;
            seenEventsRef.current.add(ev.id);

            if ((ev.kind === 'collision' || ev.kind === 'off-road') && !debriefShownRef.current) {
              debriefShownRef.current = true;
              setPlaying(false);
              setSnapshot(snap);
              setBufferSize(ringRef.current.size);
              setDebriefStars(undefined);
              setDebriefEvent(ev);
              audioEngine.silenceDriveFoley();
              break;
            } else if (ev.kind === 'skid-warning' || ev.kind === 'safe-avoidance') {
              setInlineToast(ev);
            }
          }
        }

        if (debriefShownRef.current) break;

        if (snap.finished && !snap.endless) {
          setPlaying(false);
          setSnapshot(snap);
          setBufferSize(ringRef.current.size);
          if (focus && !focus.crashed) {
            const avgKmh = (focus.distance / Math.max(0.1, focus.ticks / 60)) * 3.6;
            const rmsJerk = Math.sqrt(focus.jerkSqSum / Math.max(1, focus.ticks));
            let stars: number | undefined;
            if (tab === 'missions') {
              stars =
                1 +
                (rmsJerk <= activeMission.maxJerkTarget ? 1 : 0) +
                (avgKmh >= activeMission.minAvgKmhTarget ? 1 : 0);
              setMissionStars(activeMission.id, stars);
              setStatusMsg(`Mission ${activeMission.number} passed! ${stars}/3 stars.`);
            } else if (tab === 'daily') {
              const { dateKey } = buildDailyConfig(['math']);
              recordDailyScore(dateKey, Math.round(focus.score));
              setStatusMsg(`Daily Corridor finished! Score ${Math.round(focus.score)}.`);
            }
            if (!debriefShownRef.current) {
              debriefShownRef.current = true;
              setDebriefStars(stars);
              setDebriefEvent(
                buildMissionPassedEvent({
                  id: `pass-${snap.tick}`,
                  tick: snap.tick,
                  timeSec: snap.timeSec,
                  policy: focus.policy,
                  distanceM: focus.s,
                  avgSpeedKmh: avgKmh,
                  rmsJerk,
                  minTtc: focus.minTtc,
                  starsEarned: stars,
                  maxJerkTarget: tab === 'missions' ? activeMission.maxJerkTarget : undefined,
                  minAvgKmhTarget: tab === 'missions' ? activeMission.minAvgKmhTarget : undefined,
                })
              );
              audioEngine.playCertificationChord();
            }
          }
          break;
        }
        acc -= FIXED_DT;
      }

      if (now - lastUi > 48 && !debriefShownRef.current) {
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
  }, [playing, showWelcome, activeTermId, scrubIdx, slowMoPlayback, focusPolicy, tab, missionIdx]);

  // Conflict-free Keyboard Map
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (showWelcome) return;
        setSlowMoPlayback(false);
        setScrubIdx(null);
        setPlaying((p) => !p);
      } else if (e.key === 'x' || e.key === 'X') {
        setDrawerOpen((o) => !o);
      } else if (e.key === 'e' || e.key === 'E') {
        toggleLens();
      } else if (e.key === 'r' || e.key === 'R') {
        handleRewindSlowMo();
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
  }, [toggleLens, showWelcome]);

  const handleRewindSlowMo = () => {
    const sz = ringRef.current.size;
    if (sz < 5) return;
    setDebriefEvent(null);
    setPlaying(false);
    const startIdx = Math.max(0, sz - 300);
    setBufferSize(sz);
    setScrubIdx(startIdx);
    const frame = ringRef.current.get(startIdx);
    if (frame) setSnapshot(frame);
    setSlowMoPlayback(true);
    setStatusMsg('Replaying last 5s at 0.25× slow motion');
  };

  const handleRetryNewTraffic = () => {
    seedSaltRef.current += 1;
    const freshSeed = nextDynamicSeed(activeSeed, seedSaltRef.current);
    setDynamicTraffic(true);
    resetSim({ seed: freshSeed, autoStart: true });
    setStatusMsg(`Fresh traffic loaded (Seed #${freshSeed})`);
  };

  const handleRetrySameSeed = () => {
    resetSim({ seed: activeSeed, autoStart: true });
    setStatusMsg(`Replaying exact Seed #${activeSeed}`);
  };

  const handleWelcomeChoice = (choice: 'watch' | 'manual' | 'battle') => {
    markWelcomed();
    setShowWelcome(false);
    audioEngine.unlock();
    audioEngine.playClick();

    if (choice === 'watch') {
      skipAutoResetRef.current = tab !== 'missions' || manualMode;
      setTab('missions');
      setManualMode(false);
      resetSim({ tab: 'missions', manual: false, autoStart: true, focus: 'math', seed: activeSeed });
    } else if (choice === 'manual') {
      skipAutoResetRef.current = tab !== 'missions' || !manualMode;
      setTab('missions');
      setManualMode(true);
      resetSim({ tab: 'missions', manual: true, autoStart: true, focus: 'manual', seed: activeSeed });
    } else {
      skipAutoResetRef.current = tab !== 'battle' || manualMode;
      setTab('battle');
      setManualMode(false);
      resetSim({ tab: 'battle', manual: false, autoStart: true, focus: 'math', seed: activeSeed });
    }
  };

  const handleChaos = (kind: ChaosKind, targetS?: number, targetLane?: number) => {
    audioEngine.unlock();
    audioEngine.playClick();
    if (!simRef.current) return;
    simRef.current.injectChaos(kind, targetS, targetLane);
    setStatusMsg(`Added ${kind.replace('-', ' ')} ahead`);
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
      setStatusMsg(`Copied replay link (Seed #${sim.config.seed})`);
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
    a.download = `DriverNotFound-seed-${activeSeed}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${csvRowsRef.current.length} telemetry rows`);
  };

  const focusEgo =
    snapshot?.egos.find((e) => e.policy === focusPolicy) ?? snapshot?.egos[0];
  const corridorMeta = snapshot ? CORRIDORS[snapshot.corridorId] : CORRIDORS['hyderabad-orr'];
  const progressPct = snapshot && !snapshot.endless
    ? Math.min(100, Math.round(((focusEgo?.s ?? 0) / Math.max(1, snapshot.durationMeters)) * 100))
    : 0;
  const hasNextMission = tab === 'missions' && missionIdx < CAMPAIGN_MISSIONS.length - 1;

  const setTouchKey = (k: 'left' | 'right' | 'gas' | 'brake', val: boolean) => {
    audioEngine.unlock();
    keysRef.current[k] = val;
  };

  return (
    <div className="min-h-screen lg:h-dvh flex flex-col bg-[#07090d] text-[#f2f4f8]">
      <TopBar subtitle={`Proving Ground · ${corridorMeta.name}`} />

      {/* Top Mode & Variety Controls Bar */}
      <div className="bg-[#0c1017] border-b border-[rgba(180,194,214,0.14)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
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
            className={`dnf-btn !min-h-[32px] !py-1 !px-2.5 !text-[12px] ${
              manualMode ? 'dnf-btn-warm' : ''
            }`}
          >
            {manualMode ? 'Manual: ON' : 'Auto AI'}
          </button>

          {tab !== 'daily' && (
            <>
              <button
                type="button"
                onClick={() => {
                  const next = !dynamicTraffic;
                  setDynamicTraffic(next);
                  if (!next && tab === 'missions') {
                    resetSim({ seed: activeMission.seed, autoStart: !showWelcome });
                  } else if (next) {
                    seedSaltRef.current += 1;
                    resetSim({ seed: nextDynamicSeed(activeSeed, seedSaltRef.current), autoStart: !showWelcome });
                  }
                }}
                className={`dnf-btn !min-h-[32px] !py-1 !px-2.5 !text-[11.5px] ${
                  dynamicTraffic ? 'dnf-btn-cyan' : ''
                }`}
                title="Switch between fresh dynamic traffic seeds and the fixed challenge seed"
              >
                {dynamicTraffic ? <Shuffle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{dynamicTraffic ? 'Dynamic' : 'Fixed Seed'}</span>
                <span className="font-mono-tab text-[10.5px] opacity-85">#{activeSeed}</span>
              </button>

              <button
                type="button"
                onClick={() => setEndlessMode((e) => !e)}
                className={`dnf-btn !min-h-[32px] !py-1 !px-2.5 !text-[11.5px] ${
                  endlessMode ? 'dnf-btn-emerald' : ''
                }`}
                title="Continuously recycle traffic ahead so the run never stops at 24 seconds"
              >
                <InfinityIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Endless</span>
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              if (showWelcome) {
                markWelcomed();
                setShowWelcome(false);
              }
              setDebriefEvent(null);
              setSlowMoPlayback(false);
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
            onClick={() => (dynamicTraffic ? handleRetryNewTraffic() : handleRetrySameSeed())}
            className="dnf-btn !min-h-[32px] !py-1 !px-2.5"
            aria-label="Restart simulation"
            title={dynamicTraffic ? 'Restart with fresh traffic seed' : 'Restart same seed'}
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
        <section className="flex flex-col min-h-0 relative bg-[#07090d]">
          <div className="relative flex-1 min-h-[390px]">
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
                <div className="bg-[#090d13]/92 border border-[rgba(180,194,214,0.22)] rounded-[6px] px-3 py-1.5 pointer-events-auto flex items-center gap-3.5 flex-wrap">
                  <div>
                    <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase flex items-center">
                      Speed <TermBadge termId="pure-pursuit" />
                    </div>
                    <div className="font-mono-tab text-[15px] font-bold text-[#f2f4f8]">
                      {(focusEgo.v * 3.6).toFixed(0)} km/h
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase flex items-center">
                      TTC <TermBadge termId="ttc" />
                    </div>
                    <div
                      className="font-mono-tab text-[15px] font-bold"
                      style={{ color: ttcColor(focusEgo.frontTtc) }}
                      title="Time-to-Collision: higher is safer"
                    >
                      {focusEgo.frontTtc > 30 ? '∞' : `${focusEgo.frontTtc.toFixed(2)} s`}
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase flex items-center">
                      Jerk <TermBadge termId="jerk" />
                    </div>
                    <div
                      className="font-mono-tab text-[14.5px] font-bold text-[#f2f4f8]"
                      title="Smoothness in m/s³: lower is smoother"
                    >
                      {Math.abs(focusEgo.jerk).toFixed(1)} <span className="text-[10px] text-[#8e9cb2] font-normal">m/s³</span>
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase flex items-center">
                      Grip μ <TermBadge termId="friction-circle" />
                    </div>
                    <div
                      className="font-mono-tab text-[14.5px] font-bold"
                      style={{ color: focusEgo.slipping ? '#f43f5e' : '#34d399' }}
                      title="Surface friction: higher gives stronger grip"
                    >
                      {focusEgo.mu.toFixed(2)}
                    </div>
                  </div>
                  <div className="hidden md:block">
                    <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">
                      {snapshot?.endless ? 'Distance' : 'Progress'}
                    </div>
                    <div className="font-mono-tab text-[14px] font-bold text-[#d98a4a]">
                      {Math.round(focusEgo.s)} m{snapshot?.endless ? ' ∞' : ` / ${snapshot?.durationMeters ?? 550} m`}
                    </div>
                  </div>
                </div>

                {statusMsg && !debriefEvent && !showWelcome && (
                  <div className="bg-[#090d13]/92 border border-[#34d399]/45 text-[#a7f3d0] font-mono-tab text-[11px] px-2.5 py-1.5 rounded-[5px] max-w-[260px]">
                    {statusMsg}
                  </div>
                )}
              </div>
            )}

            {/* Non-blocking inline Co-Pilot callout (safe avoidance, early braking, wet recovery, skid) */}
            {inlineToast && !debriefEvent && !showWelcome && (
              <div
                className="anim-enter absolute top-[72px] left-2.5 bg-[#090d13]/94 border rounded-[7px] px-3 py-2.5 max-w-[340px] flex items-start gap-2.5 shadow-lg"
                style={{
                  borderColor:
                    inlineToast.severity === 'warning'
                      ? 'rgba(245, 158, 11, 0.55)'
                      : inlineToast.severity === 'success'
                        ? 'rgba(52, 211, 153, 0.52)'
                        : 'rgba(56, 189, 248, 0.45)',
                }}
              >
                <span
                  className="font-mono-tab text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[3px] shrink-0"
                  style={{
                    color:
                      inlineToast.severity === 'warning'
                        ? '#fcd34d'
                        : inlineToast.severity === 'success'
                          ? '#6ee7b7'
                          : '#7dd3fc',
                    background:
                      inlineToast.severity === 'warning'
                        ? 'rgba(245, 158, 11, 0.14)'
                        : inlineToast.severity === 'success'
                          ? 'rgba(52, 211, 153, 0.14)'
                          : 'rgba(56, 189, 248, 0.14)',
                  }}
                >
                  {inlineToast.keyMetricValue}
                </span>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[#f2f4f8]">
                    {inlineToast.title}
                  </div>
                  <div className="text-[12px] text-[#dbe6f5] leading-snug">
                    {inlineToast.whatHappened}
                  </div>
                  <div className="text-[11.5px] text-[#8e9cb2] leading-snug mt-0.5">
                    {inlineToast.whatVehicleDid}
                  </div>
                </div>
              </div>
            )}

            {/* Mission distance progress bar */}
            {snapshot && !snapshot.endless && (
              <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/[0.06] pointer-events-none">
                <div
                  className="h-full progress-fill bg-[#d98a4a]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            {/* Guided First-Time Welcome Overlay */}
            {showWelcome && (
              <div className="absolute inset-0 z-30 bg-[#07090d]/72 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6">
                <div className="anim-modal reticle w-full max-w-[500px] p-5 sm:p-6 bg-[#121822]">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <span className="font-mono-tab text-[10.5px] uppercase tracking-[0.09em] text-[#d98a4a]">
                        Welcome to the Proving Ground
                      </span>
                      <h2 className="font-display text-[22px] sm:text-[24px] font-bold mt-1 leading-tight">
                        Pick how you want to start
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleWelcomeChoice('watch')}
                      className="dnf-btn !min-h-[34px] !w-[34px] !p-0"
                      aria-label="Skip welcome card"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="prose-workshop text-[14px] mb-4">
                    Unit 404 is paused at the starting line of <strong className="text-[#f2f4f8]">{corridorMeta.name}</strong>. Choose a mode below—you can switch anytime.
                  </p>

                  {/* Visual sensor legend */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 mb-5 bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] text-[11.5px]">
                    <div className="flex items-center gap-1.5 text-[#b6c2d4]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#34d399]" /> Clear ray
                    </div>
                    <div className="flex items-center gap-1.5 text-[#b6c2d4]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" /> Caution ray
                    </div>
                    <div className="flex items-center gap-1.5 text-[#b6c2d4]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e]" /> Danger ray
                    </div>
                    <div className="flex items-center gap-1.5 text-[#b6c2d4]">
                      <span className="w-3 h-[3px] rounded-full bg-[#38bdf8]" /> AI car
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleWelcomeChoice('watch')}
                      className="dnf-btn dnf-btn-primary w-full !justify-between !py-3"
                    >
                      <span className="flex items-center gap-2">
                        <Eye className="w-4 h-4" /> Watch Unit 404 Drive
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWelcomeChoice('manual')}
                      className="dnf-btn dnf-btn-warm w-full !justify-between !py-3"
                    >
                      <span className="flex items-center gap-2">
                        <Gamepad2 className="w-4 h-4" /> Take Control Yourself
                      </span>
                      <span className="font-mono-tab text-[11px] opacity-80">WASD / Touch</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWelcomeChoice('battle')}
                      className="dnf-btn dnf-btn-cyan w-full !justify-between !py-3"
                    >
                      <span className="flex items-center gap-2">
                        <Zap className="w-4 h-4" /> Compare 4 AI Brains
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Causal Post-Crash / Off-Road / Mission Complete Debrief Card */}
            {debriefEvent && (
              <div className="absolute inset-0 z-30 bg-[#07090d]/56 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:justify-end p-2.5 sm:p-5 overflow-y-auto">
                <div
                  className="anim-modal reticle w-full sm:max-w-[430px] p-4 sm:p-5 bg-[#121822]/98 border-[rgba(180,194,214,0.28)] shadow-2xl"
                  role="dialog"
                  aria-label={debriefEvent.title}
                >
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div>
                      <div
                        className="font-mono-tab text-[10.5px] font-bold uppercase tracking-[0.08em] flex items-center gap-1.5"
                        style={{
                          color: debriefEvent.severity === 'success' ? '#4ade80' : '#fda4af',
                        }}
                      >
                        {debriefEvent.severity === 'success' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {debriefEvent.kind === 'mission-passed'
                          ? 'Corridor Complete'
                          : debriefEvent.kind === 'off-road'
                            ? 'Off-Road Debrief'
                            : 'Crash Debrief'}
                        <span className="text-[#8e9cb2] font-normal">
                          · t={debriefEvent.timeSec.toFixed(1)}s · #{activeSeed}
                        </span>
                      </div>
                      <h3 className="font-display text-[20px] font-bold text-[#f2f4f8] mt-1 leading-snug">
                        {debriefEvent.title}
                      </h3>
                    </div>

                    {debriefStars !== undefined && (
                      <div className="flex items-center gap-0.5 text-[#f59e0b] shrink-0 pt-1">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-4 h-4 ${n <= debriefStars ? 'fill-[#f59e0b]' : 'opacity-25'}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Plain-English What & Why */}
                  <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px] p-3 mb-3 flex flex-col gap-2 text-[13.5px] leading-relaxed">
                    <p className="m-0 text-[#f2f4f8]">
                      <strong>What happened:</strong> {debriefEvent.whatHappened}
                    </p>
                    <p className="m-0 text-[#b6c2d4]">
                      <strong className="text-[#f2f4f8]">Why:</strong> {debriefEvent.whyItHappened}
                    </p>
                    <p className="m-0 text-[#b6c2d4]">
                      <strong className="text-[#f2f4f8]">Car response:</strong> {debriefEvent.whatVehicleDid}
                    </p>
                  </div>

                  {/* Key real measurements */}
                  {focusEgo && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                      {[
                        { k: 'Speed', v: `${(focusEgo.v * 3.6).toFixed(0)} km/h`, note: 'At end' },
                        {
                          k: 'Min TTC',
                          v: focusEgo.minTtc > 30 ? '∞' : `${focusEgo.minTtc.toFixed(2)} s`,
                          note: 'Closest gap',
                        },
                        { k: 'Grip μ', v: focusEgo.mu.toFixed(2), note: focusEgo.slipping ? 'Skidding' : 'Holding' },
                        {
                          k: 'RMS Jerk',
                          v: `${Math.sqrt(focusEgo.jerkSqSum / Math.max(1, focusEgo.ticks)).toFixed(1)}`,
                          note: 'm/s³',
                        },
                      ].map((m) => (
                        <div key={m.k} className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[5px] p-2">
                          <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">{m.k}</div>
                          <div className="font-mono-tab text-[14px] font-bold text-[#f2f4f8]">{m.v}</div>
                          <div className="text-[10.5px] text-[#8e9cb2]">{m.note}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="text-[13px] text-[#b6c2d4] border-l-2 border-[#d98a4a] pl-2.5 mb-4">
                    <strong className="text-[#f5b982]">Try next:</strong> {debriefEvent.tryNext}
                  </div>

                  {/* 4 Clear Next-Direction Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleRewindSlowMo}
                      className="dnf-btn dnf-btn-amber w-full"
                    >
                      <Rewind className="w-4 h-4" /> Rewind 5s (0.25×)
                    </button>
                    <button
                      type="button"
                      onClick={handleRetryNewTraffic}
                      className="dnf-btn dnf-btn-cyan w-full"
                    >
                      <Shuffle className="w-4 h-4" /> Retry New Traffic
                    </button>
                    <button
                      type="button"
                      onClick={handleRetrySameSeed}
                      className="dnf-btn w-full"
                    >
                      <RotateCcw className="w-4 h-4" /> Retry Seed #{activeSeed}
                    </button>
                    {debriefEvent.kind === 'mission-passed' && hasNextMission ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMissionIdx((i) => i + 1);
                          setDebriefEvent(null);
                        }}
                        className="dnf-btn dnf-btn-emerald w-full"
                      >
                        Next Mission <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <Link
                        to={debriefEvent.linkedUnitPath}
                        className="dnf-btn dnf-btn-warm w-full"
                      >
                        <BookOpen className="w-4 h-4" /> Learn Concept →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Mobile / Manual On-Screen Touch Driving Pedals */}
            {manualMode && !debriefEvent && !showWelcome && (
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                <div className="flex gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onPointerDown={() => setTouchKey('left', true)}
                    onPointerUp={() => setTouchKey('left', false)}
                    onPointerCancel={() => setTouchKey('left', false)}
                    onPointerLeave={() => setTouchKey('left', false)}
                    className="w-14 h-14 rounded-[6px] bg-[#121822]/92 border border-[rgba(180,194,214,0.42)] text-[#f2f4f8] font-mono-tab text-xl font-bold active:bg-[#38bdf8]/30 canvas-touch-lock"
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
                    className="w-14 h-14 rounded-[6px] bg-[#121822]/92 border border-[rgba(180,194,214,0.42)] text-[#f2f4f8] font-mono-tab text-xl font-bold active:bg-[#38bdf8]/30 canvas-touch-lock"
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
                    className="w-16 h-14 rounded-[6px] bg-[#f43f5e]/20 border border-[#f43f5e]/65 text-[#fda4af] font-mono-tab text-xs font-bold active:bg-[#f43f5e]/40 canvas-touch-lock"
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
                    className="w-16 h-14 rounded-[6px] bg-[#34d399]/20 border border-[#34d399]/65 text-[#a7f3d0] font-mono-tab text-xs font-bold active:bg-[#34d399]/40 canvas-touch-lock"
                    aria-label="Throttle"
                  >
                    GAS
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Red-Team Chaos Injection + Ring-Buffer Scrubber Strip */}
          <div className="bg-[#0c1017] border-t border-[rgba(180,194,214,0.14)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 pb-safe">
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="font-mono-tab text-[10px] text-[#f59e0b] uppercase shrink-0 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Drop:
              </span>
              {(['stalled-car', 'auto-cutin', 'wrong-way', 'puddle'] as ChaosKind[]).map((ck) => (
                <button
                  key={ck}
                  type="button"
                  onClick={() => handleChaos(ck)}
                  className="dnf-btn !min-h-[32px] !py-1 !px-2.5 !text-[11px] shrink-0"
                >
                  + {ck.replace('-', ' ')}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 min-w-[190px] flex-1 max-w-[300px]">
              <button
                type="button"
                onClick={handleRewindSlowMo}
                className="text-[#f59e0b] bg-transparent border-0 p-1 cursor-pointer"
                title="Rewind 5 seconds in slow motion (R)"
                aria-label="Rewind 5 seconds in slow motion"
              >
                <Rewind className="w-4 h-4" />
              </button>
              <input
                type="range"
                className="dnf-dial"
                aria-label="Ring-buffer slow motion scrubber"
                min={0}
                max={Math.max(1, bufferSize - 1)}
                value={scrubIdx ?? Math.max(0, bufferSize - 1)}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSlowMoPlayback(false);
                  setPlaying(false);
                  setDebriefEvent(null);
                  setScrubIdx(idx);
                  const frame = ringRef.current.get(idx);
                  if (frame) setSnapshot(frame);
                }}
              />
              <span className="font-mono-tab text-[10.5px] text-[#b6c2d4] whitespace-nowrap">
                {slowMoPlayback
                  ? '0.25×'
                  : scrubIdx !== null
                    ? `-${((bufferSize - 1 - scrubIdx) / 60).toFixed(1)}s`
                    : 'LIVE'}
              </span>
            </div>
          </div>
        </section>

        {/* Right XAI Inspector (Slide-over drawer on mobile < 960px) */}
        {drawerOpen && (
          <aside className="fixed lg:static inset-y-0 right-0 z-[80] w-[320px] sm:w-[364px] lg:w-auto max-w-[92vw] bg-[#0c1017] border-l border-[rgba(180,194,214,0.18)] flex flex-col min-h-0 overflow-hidden shadow-2xl lg:shadow-none">
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#090d13] border-b border-[rgba(180,194,214,0.14)]">
              <div className="font-mono-tab text-[11px] font-bold text-[#38bdf8] uppercase flex items-center gap-1.5">
                XAI Inspector &amp; Missions
                <TermBadge termId="saliency" />
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="dnf-btn !min-h-[32px] !w-[32px] !p-0 lg:hidden"
                aria-label="Close Inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3.5">
              {/* Competing Brains Selector + Honest Comparison Popover */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">
                    Focus Driver Cast
                  </span>
                  <button
                    type="button"
                    onClick={() => setCompareInfoOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#d98a4a] bg-transparent border-0 cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" /> Compare Brains Honestly
                  </button>
                </div>

                <div className="dnf-accordion mb-2" data-open={compareInfoOpen ? 'true' : 'false'}>
                  <div>
                    <div className="bg-[#090d13] border border-[#d98a4a]/35 rounded-[5px] p-2.5 text-[11.5px] text-[#b6c2d4] flex flex-col gap-1.5">
                      <div><strong className="text-[#38bdf8]">Math Rules:</strong> Hand-written lane scorer + IDM + Pure Pursuit.</div>
                      <div><strong className="text-[#a78bfa]">NEAT Brain:</strong> Evolved acyclic graph (no backprop).</div>
                      <div><strong className="text-[#f4f7fb]">AI Twin:</strong> Your 9→N→2 MLP from Clone Lab (default cautious until trained).</div>
                      <div><strong className="text-[#2dd4bf]">Risk Heuristic:</strong> Hand-coded risk controller (NOT trained PPO; upgrades when ONNX model loaded).</div>
                    </div>
                  </div>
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
                        className={`p-2 rounded-[5px] border text-left cursor-pointer transition-colors ${
                          active ? 'bg-[#171f2c]' : 'bg-[#090d13] border-[rgba(180,194,214,0.14)]'
                        }`}
                        style={active ? { borderColor: pm.color } : undefined}
                      >
                        <div className="flex items-center gap-1.5 font-mono-tab text-[11px] font-bold" style={{ color: pm.color }}>
                          <span className="w-2 h-2 rounded-[2px]" style={{ background: pm.color }} />
                          {pm.shortLabel}
                        </div>
                        <div className="font-mono-tab text-[10px] text-[#b6c2d4] mt-0.5">
                          {e.crashed ? 'CRASH' : e.stateLabel} · {Math.round(e.s)}m
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Plain-English / Engineer Counterfactual */}
              {focusEgo && (
                <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] border-l-[3px] border-l-[#38bdf8] p-3 rounded-[5px]">
                  <div className="flex items-center justify-between font-mono-tab text-[10px] text-[#38bdf8] uppercase mb-1">
                    <span>Why Unit 404 chose this ({lens === 'plain' ? 'Plain' : 'Eng'})</span>
                    <TermBadge termId="saliency" />
                  </div>
                  <p className="text-[13px] text-[#dbe6f5] m-0 leading-relaxed">
                    {focusEgo.counterfactual}
                  </p>
                </div>
              )}

              {/* Perturbation Saliency Bars */}
              {focusEgo && (
                <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-3 rounded-[5px]">
                  <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase mb-0.5 flex items-center justify-between">
                    <span>What mattered most</span>
                    <span className="text-[#34d399]">{showRays ? 'Rays ON' : 'Rays OFF'}</span>
                  </div>
                  <p className="text-[11.5px] text-[#8e9cb2] m-0 mb-2 leading-snug">
                    Shows which sensor mattered most for the car&apos;s current turn or brake (real perturbation).
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {SALIENCY_LABELS.map((lbl, i) => {
                      const val = focusEgo.saliency[i] ?? 0.08;
                      return (
                        <div key={lbl} className="flex items-center gap-2 font-mono-tab text-[10.5px]">
                          <span className="w-[78px] text-[#b6c2d4] truncate">{lbl}</span>
                          <div className="flex-1 h-2 bg-[#171f2c] rounded-[2px] overflow-hidden">
                            <div
                              className="h-full bg-[#38bdf8] progress-fill"
                              style={{ width: `${Math.min(100, Math.round(val * 240))}%` }}
                            />
                          </div>
                          <span className="w-8 text-right text-[#f2f4f8]">{Math.round(val * 100)}%</span>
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
                  className={`dnf-btn flex-1 !min-h-[34px] !text-[12px] ${showRays ? 'dnf-btn-cyan' : ''}`}
                >
                  LiDAR Rays
                </button>
                <button
                  type="button"
                  onClick={() => setShowShadows((v) => !v)}
                  className={`dnf-btn flex-1 !min-h-[34px] !text-[12px] ${showShadows ? 'dnf-btn-emerald' : ''}`}
                >
                  Shadows <TermBadge termId="occlusion" />
                </button>
              </div>

              {/* 10-Mission Selector */}
              {tab === 'missions' && (
                <div>
                  <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase mb-1.5">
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
                          onClick={() => {
                            setMissionIdx(idx);
                            if (!dynamicTraffic) setActiveSeed(m.seed);
                          }}
                          className={`p-2.5 rounded-[5px] border text-left cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#171f2c] border-[#d98a4a]'
                              : 'bg-[#090d13] border-[rgba(180,194,214,0.14)] hover:border-[rgba(180,194,214,0.32)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tab text-[11px] font-bold text-[#f2f4f8]">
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
                          <div className="font-mono-tab text-[10px] text-[#8e9cb2] mt-0.5">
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
