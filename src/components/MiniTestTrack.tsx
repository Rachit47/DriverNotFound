import { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Shuffle, AlertTriangle, CheckCircle2, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HighwayCanvas } from '../game/HighwayCanvas.tsx';
import { HighwaySimulation, type PolicyDecisionFn } from '../core/simulation.ts';
import { FIXED_DT, ttcColor } from '../core/physics.ts';
import { CORRIDORS } from '../core/roadSpline.ts';
import { nextDynamicSeed } from '../core/scenarios.ts';
import type { SimulationEvent } from '../core/events.ts';
import type { CorridorId, PolicyId, SimSnapshot, WeatherId } from '../core/types.ts';

interface MiniTestTrackProps {
  policyId: PolicyId;
  policyFn: PolicyDecisionFn;
  corridorId?: CorridorId;
  weather?: WeatherId;
  label: string;
  accentColor: string;
  durationMeters?: number;
  initialSeed?: number;
  resetKey?: string | number;
  onOutcome?: (outcome: 'passed' | 'crashed', distanceM: number) => void;
}

/**
 * Compact, real 60 FPS embedded test corridor powered by HighwaySimulation.
 * Used inside Clone Lab and Evolution Lab so learners immediately watch their
 * trained/evolved brains handle dynamic traffic with Sprint 1's causal debrief.
 */
export function MiniTestTrack({
  policyId,
  policyFn,
  corridorId = 'hyderabad-orr',
  weather = 'dry',
  label,
  accentColor,
  durationMeters = 420,
  initialSeed = 404555,
  resetKey = 'default',
  onOutcome,
}: MiniTestTrackProps) {
  const [seed, setSeed] = useState(initialSeed);
  const [running, setRunning] = useState(true);
  const [snapshot, setSnapshot] = useState<SimSnapshot | null>(null);
  const [debrief, setDebrief] = useState<SimulationEvent | null>(null);

  const simRef = useRef<HighwaySimulation | null>(null);
  const saltRef = useRef(1);
  const policyFnRef = useRef(policyFn);
  policyFnRef.current = policyFn;
  const onOutcomeRef = useRef(onOutcome);
  onOutcomeRef.current = onOutcome;
  const reportedRef = useRef(false);

  const createSim = (useSeed: number) => {
    const c = CORRIDORS[corridorId];
    const sim = new HighwaySimulation(
      {
        seed: useSeed,
        corridorId,
        weather,
        mode: 'battle',
        targetSpeedKmh: 76,
        durationMeters,
        trafficCount: 13,
        laneCount: c.lanes,
        laneWidth: c.laneWidth,
        chaosRate: 0.28,
        sensorNoiseStd: weather === 'fog' ? 0.55 : 0.14,
        sensorDropoutRate: weather === 'fog' ? 0.1 : 0.02,
        latencyTicks: 3,
        activePolicies: [policyId],
      },
      { [policyId]: ((ego, feats, actors, cfg, t) => policyFnRef.current(ego, feats, actors, cfg, t)) as PolicyDecisionFn }
    );
    simRef.current = sim;
    reportedRef.current = false;
    setDebrief(null);
    setSnapshot(sim.snapshot());
    setRunning(true);
  };

  useEffect(() => {
    createSim(seed);
  }, [seed, corridorId, weather, policyId, resetKey]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let lastUi = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!running || document.hidden || !simRef.current) return;

      acc += dt;
      while (acc >= FIXED_DT) {
        simRef.current.step();
        const snap = simRef.current.snapshot();
        if (snap.finished) {
          setRunning(false);
          setSnapshot(snap);
          const ego = snap.egos[0];
          const finalEvt = snap.events.find(
            (e) => e.kind === 'collision' || e.kind === 'off-road' || e.kind === 'mission-passed'
          );
          if (finalEvt) setDebrief(finalEvt);
          if (!reportedRef.current && ego) {
            reportedRef.current = true;
            onOutcomeRef.current?.(ego.crashed ? 'crashed' : 'passed', ego.s);
          }
          break;
        }
        acc -= FIXED_DT;
      }

      if (now - lastUi > 55) {
        lastUi = now;
        if (simRef.current) setSnapshot(simRef.current.snapshot());
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const rollTraffic = () => {
    saltRef.current += 1;
    setSeed(nextDynamicSeed(seed, saltRef.current));
  };

  const ego = snapshot?.egos[0];
  const progressPct = ego ? Math.min(100, Math.round((ego.s / Math.max(1, durationMeters)) * 100)) : 0;

  return (
    <div className="workshop-card overflow-hidden flex flex-col">
      <div className="px-3.5 py-2.5 bg-[#090d13] border-b border-[rgba(180,194,214,0.14)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: accentColor }} />
          <span className="text-[13px] font-semibold text-[#f2f4f8] truncate">{label}</span>
          <span className="font-mono-tab text-[10.5px] text-[#8e9cb2]">#{seed}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (debrief ? createSim(seed) : setRunning((r) => !r))}
            className="dnf-btn !min-h-[32px] !py-1 !px-2.5 !text-[12px]"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Pause' : debrief ? 'Replay' : 'Run'}
          </button>
          <button
            type="button"
            onClick={() => createSim(seed)}
            className="dnf-btn !min-h-[32px] !py-1 !px-2"
            title="Replay exact same seed"
            aria-label="Replay exact same seed"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={rollTraffic}
            className="dnf-btn dnf-btn-cyan !min-h-[32px] !py-1 !px-2.5 !text-[12px]"
          >
            <Shuffle className="w-3.5 h-3.5" /> New Traffic
          </button>
        </div>
      </div>

      <div className="relative h-[240px] sm:h-[290px] bg-[#07090d]">
        <HighwayCanvas
          snapshot={snapshot}
          focusPolicyId={policyId}
          showRays
          showShadows
        />

        {ego && (
          <div className="absolute top-2.5 left-2.5 bg-[#090d13]/90 border border-[rgba(180,194,214,0.2)] rounded-[5px] px-2.5 py-1.5 flex items-center gap-3 font-mono-tab text-[11px]">
            <span className="text-[#f2f4f8] font-bold">{(ego.v * 3.6).toFixed(0)} km/h</span>
            <span style={{ color: ttcColor(ego.frontTtc) }}>
              TTC {ego.frontTtc > 30 ? '∞' : `${ego.frontTtc.toFixed(1)}s`}
            </span>
            <span className="text-[#d98a4a]">{Math.round(ego.s)}/{durationMeters}m</span>
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/[0.06]">
          <div className="h-full progress-fill" style={{ width: `${progressPct}%`, background: accentColor }} />
        </div>

        {debrief && (
          <div className="absolute inset-0 bg-[#07090d]/78 backdrop-blur-[2px] flex items-center justify-center p-2.5 overflow-y-auto">
            <div className="anim-modal bg-[#121822] border border-[rgba(180,194,214,0.28)] rounded-[8px] p-3.5 max-w-[380px] w-full max-h-full overflow-y-auto">
              <div
                className="font-mono-tab text-[10.5px] font-bold uppercase flex items-center gap-1.5 mb-1"
                style={{ color: debrief.severity === 'success' ? '#4ade80' : '#fda4af' }}
              >
                {debrief.severity === 'success' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                {debrief.title}
              </div>
              <p className="text-[12.5px] text-[#dbe6f5] m-0 leading-snug mb-1.5">{debrief.whatHappened}</p>
              <p className="text-[12px] text-[#b6c2d4] m-0 leading-snug mb-3">{debrief.whyItHappened}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={rollTraffic} className="dnf-btn dnf-btn-cyan !min-h-[34px] !text-[12px] flex-1">
                  <Shuffle className="w-3.5 h-3.5" /> New Traffic
                </button>
                <Link to={debrief.linkedUnitPath} className="dnf-btn dnf-btn-warm !min-h-[34px] !text-[12px] flex-1">
                  <BookOpen className="w-3.5 h-3.5" /> Lesson
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
