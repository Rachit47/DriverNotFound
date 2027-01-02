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
  Maximize2,
  Minimize2,
  ChevronDown,
  HelpCircle,
} from 'lucide-react';
import { Float32Mlp, makeClonePolicy } from '../ai/behavioralCloning.ts';
import { classicalMathPolicy } from '../ai/classicalController.ts';
import { ppoActorPolicy } from '../ai/ppoPolicy.ts';
import { makeTrainedPpoPolicy } from '../ai/ppoTrainer.ts';
import { makeNeatPolicy } from '../ai/starterChampion.ts';
import { SHIPPED_EVAL_200, SHIPPED_NEAT_CHAMPION, SHIPPED_PPO_ARTIFACT, SHIPPED_PPO_CHECKPOINT } from '../ai/shippedDrivers.ts';
import { ThinkingView } from '../components/ThinkingView.tsx';
import {
  DEFAULT_PLAY_INSPECTOR_WIDTH,
  ResizableInspectorHandle,
  useResizableInspectorWidth,
} from '../components/ResizableInspectorHandle.tsx';
import { audioEngine } from '../audio/audioEngine.ts';
import { getReadyDriversLabel } from '../core/driverRegistry.ts';
import { MAX_RECORDED_SESSIONS, type RecordedDriveFrame, type RecordedDriveSession } from '../storage/localVault.ts';
import { DriveLimitModal } from '../components/DriveLimitModal.tsx';
import { DecisionRecorderPanel } from '../components/DecisionRecorderPanel.tsx';
import { ExperimentWorkbenchPanel } from '../components/ExperimentWorkbenchPanel.tsx';
import { ProfessorDirectorBar } from '../components/ProfessorDirectorBar.tsx';
import { ScenarioForgePanel } from '../components/ScenarioForgePanel.tsx';
import { getDailyIstSeed } from '../core/prng.ts';
import { getDirectorMessage } from '../core/directorRules.ts';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { TopBar } from '../components/TopBar.tsx';
import {
  runCounterfactualComparison,
  type CounterfactualComparison,
  type CounterfactualKind,
} from '../core/counterfactual.ts';
import { DecisionRecorder, type DecisionPipelineRecord } from '../core/decisionRecorder.ts';
import { buildMissionPassedEvent, type SimulationEvent } from '../core/events.ts';
import { FIXED_DT, ttcColor } from '../core/physics.ts';
import { RingBuffer } from '../core/ringBuffer.ts';
import { CORRIDORS } from '../core/roadSpline.ts';
import {
  decodeScenarioUrlToken,
  scenarioToSimConfig,
  type CustomScenario,
} from '../core/scenarioForge.ts';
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
  type PerceptionQualityMode,
  type PolicyId,
  type SimConfig,
  type SimSnapshot,
} from '../core/types.ts';
import { HighwayCanvas } from '../game/HighwayCanvas.tsx';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { serializeTelemetryCsv, type TelemetryRow } from '../utils/csvCodec.ts';
import { FIRST_DRIVE_FIRED_KEY, trackAnalyticsEvent } from '../utils/analytics.ts';
import { trackLocalEvent } from '../utils/localAnalytics.ts';
import { formatBeatMyRoadUrl, formatDailyShareText, formatMissionShareText } from '../utils/shareText.ts';
import { decodeReplayParams, encodeReplayParams } from '../utils/urlCodec.ts';

type PlayTab = 'missions' | 'battle' | 'daily' | 'forge' | 'experiments';

const WELCOME_LS_KEY = 'dnf_play_welcomed_v1';
const COACH_LS_KEY = 'dnf_play_coach_dismissed_v1';

const CHAOS_LABELS: Record<ChaosKind, string> = {
  'stalled-car': 'Stalled Car',
  'auto-cutin': 'Cut-In Auto',
  'wrong-way': 'Wrong Way',
  puddle: 'Puddle',
  cone: 'Cone',
};

const HUD_METRIC_TIPS: Record<'speed' | 'ttc' | 'jerk' | 'grip', { title: string; line1: string; line2: string }> = {
  speed: {
    title: 'Speed',
    line1: 'How fast Unit 404 is moving right now.',
    line2: 'Higher speed needs much more room to brake.',
  },
  ttc: {
    title: 'Crash Margin (TTC)',
    line1: 'Seconds left before impact if nobody brakes.',
    line2: 'Green > 2.4s is safe. Red < 1.0s is danger.',
  },
  jerk: {
    title: 'Smoothness (Jerk)',
    line1: 'How suddenly the car brakes or turns.',
    line2: 'Lower number = smoother, safer ride.',
  },
  grip: {
    title: 'Road Grip (μ)',
    line1: '1.0 = dry road, 0.4 = slippery rain.',
    line2: 'Low grip makes stopping and turning harder.',
  },
};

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
    return false;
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
  const completedUnits = useAppStore((s) => s.completedUnits);
  const missionStars = useAppStore((s) => s.missionStars);
  const setMissionStars = useAppStore((s) => s.setMissionStars);
  const recordDailyScore = useAppStore((s) => s.recordDailyScore);
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);
  const recordedSessions = useAppStore((s) => s.recordedSessions);
  const addRecordedSession = useAppStore((s) => s.addRecordedSession);
  const deleteRecordedSession = useAppStore((s) => s.deleteRecordedSession);
  const [pendingDrive, setPendingDrive] = useState<RecordedDriveSession | null>(null);
  const openNotebook = useAppStore((s) => s.openNotebook);
  const [useTrainedPpo, setUseTrainedPpo] = useState(false);
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [recFrameCount, setRecFrameCount] = useState(0);
  const [latestDecision, setLatestDecision] = useState<DecisionPipelineRecord | null>(null);
  const [cfResult, setCfResult] = useState<CounterfactualComparison | null>(null);
  const recFramesRef = useRef<RecordedDriveFrame[]>([]);
  const recStateRef = useRef<'idle' | 'recording' | 'paused'>('idle');
  recStateRef.current = recState;
  const decisionRecRef = useRef<DecisionRecorder>(new DecisionRecorder());

  const urlForgeToken = searchParams.get('forge');
  const urlForgeScenario = urlForgeToken ? decodeScenarioUrlToken(urlForgeToken) : null;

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

  // Zero blocking welcome popup on first visit — start right on 1 road, 1 car, 1 calm inline hint.
  const [showWelcome, setShowWelcome] = useState<boolean>(false);
  const [playing, setPlaying] = useState<boolean>(true);
  const [moreModesOpen, setMoreModesOpen] = useState<boolean>(false);
  const [slowMoPlayback, setSlowMoPlayback] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const cockpitGridRef = useRef<HTMLDivElement | null>(null);
  const inspectorResize = useResizableInspectorWidth({
    containerRef: cockpitGridRef,
    defaultWidth: DEFAULT_PLAY_INSPECTOR_WIDTH,
    minWidth: 280,
    maxWidth: 560,
    maxViewportRatio: 0.45,
    storageKey: 'dnf_play_inspector_w_v1',
  });
  const [stageExpanded, setStageExpanded] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [activeHudTip, setActiveHudTip] = useState<'speed' | 'ttc' | 'jerk' | 'grip' | null>(null);
  const [coachStage, setCoachStage] = useState<0 | 1 | 2>(() => {
    try {
      return localStorage.getItem(COACH_LS_KEY) === '1' ? 2 : 0;
    } catch {
      return 0;
    }
  });
  const [touchPadOn, setTouchPadOn] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 1024 || window.matchMedia?.('(pointer: coarse)').matches === true;
  });
  const [activePedals, setActivePedals] = useState({ left: false, right: false, gas: false, brake: false });
  const [showRays, setShowRays] = useState(true);
  const [showShadows, setShowShadows] = useState(true);
  const [perceptionMode, setPerceptionMode] = useState<PerceptionQualityMode>('fused-kalman');
  const [raceMode, setRaceMode] = useState<'ghost' | 'shared'>('ghost');
  const [thinkingOpen, setThinkingOpen] = useState(false);
  const [beliefCurtainOn, setBeliefCurtainOn] = useState(false);
  const [beliefCurtainPct, setBeliefCurtainPct] = useState(50);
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
  const skipAutoResetCountRef = useRef(0);

  const activeMission = CAMPAIGN_MISSIONS[missionIdx] ?? CAMPAIGN_MISSIONS[0];

  const makeConfig = (seedOverride?: number, endlessOverride?: boolean, tabOverride?: PlayTab, manualOverride?: boolean): { config: SimConfig; dateKey?: string } => {
    const useTab = tabOverride ?? tab;
    const useManual = manualOverride ?? manualMode;
    const useEndless = useTab === 'daily' ? false : (endlessOverride ?? endlessMode);
    const hasClone = Boolean(cloneModel);
    const hasPpo = Boolean(SHIPPED_PPO_CHECKPOINT || (useTrainedPpo && ppoModel));
    const battlePolicies: PolicyId[] = useManual
      ? hasPpo ? ['manual', 'math', 'neat', 'rl'] : ['manual', 'math', 'neat']
      : hasClone
        ? hasPpo ? ['math', 'neat', 'clone', 'rl'] : ['math', 'neat', 'clone']
        : hasPpo ? ['math', 'neat', 'rl'] : ['math', 'neat'];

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
          perceptionMode,
          raceMode,
        },
      };
    }
    return {
      config: {
        ...buildMissionConfig(
          activeMission,
          useManual ? ['manual'] : ['math'],
          { seed: seedOverride ?? activeSeed, endless: useEndless }
        ),
        perceptionMode,
      },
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
    const neatPol = makeNeatPolicy(neatChampion ?? SHIPPED_NEAT_CHAMPION);
    const cloneNet = cloneModel ? Float32Mlp.deserialize(cloneModel) : null;
    const clonePol = makeClonePolicy(cloneNet);

    const rlCkpt = useTrainedPpo && ppoModel ? ppoModel : SHIPPED_PPO_CHECKPOINT;
    const sim = new HighwaySimulation(config, {
      math: classicalMathPolicy,
      neat: neatPol,
      clone: clonePol,
      rl: rlCkpt ? makeTrainedPpoPolicy(rlCkpt, { applyShield: false }) : ppoActorPolicy,
    });
    simRef.current = sim;
    ringRef.current.clear();
    decisionRecRef.current.clear();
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
    setCfResult(null);
    setLatestDecision(null);
    setFocusPolicy(opts?.focus ?? (useManual ? 'manual' : 'math'));

    const snap = sim.snapshot();
    ringRef.current.push(snap);
    setSnapshot(snap);
    setPlaying(opts?.autoStart ?? !showWelcome);
    setStatusMsg('');
  };

  const launchCustomScenario = (sc: CustomScenario) => {
    const cfg = scenarioToSimConfig(sc);
    const neatPol = makeNeatPolicy(neatChampion ?? SHIPPED_NEAT_CHAMPION);
    const cloneNet = cloneModel ? Float32Mlp.deserialize(cloneModel) : null;
    const rlCkpt = useTrainedPpo && ppoModel ? ppoModel : SHIPPED_PPO_CHECKPOINT;
    const sim = new HighwaySimulation(cfg, {
      math: classicalMathPolicy,
      neat: neatPol,
      clone: makeClonePolicy(cloneNet),
      rl: rlCkpt ? makeTrainedPpoPolicy(rlCkpt, { applyShield: false }) : ppoActorPolicy,
    });
    for (const hz of sc.hazards) {
      sim.injectChaos(hz.kind, hz.offsetM, hz.lane);
    }
    simRef.current = sim;
    ringRef.current.clear();
    decisionRecRef.current.clear();
    csvRowsRef.current = [];
    seenEventsRef.current.clear();
    debriefShownRef.current = false;
    const willTriggerAutoReset =
      tab !== 'missions' || manualMode !== (sc.policy === 'manual') || perceptionMode !== sc.perceptionMode;
    if (willTriggerAutoReset) skipAutoResetCountRef.current += 1;
    setTab('missions');
    setManualMode(sc.policy === 'manual');
    setPerceptionMode(sc.perceptionMode);
    setFocusPolicy(sc.policy);
    setActiveSeed(sc.seed);
    setDebriefEvent(null);
    setCfResult(null);
    setSnapshot(sim.snapshot());
    setPlaying(true);
    setStatusMsg(`Launched Forge: "${sc.name}" (#${sc.seed})`);
  };

  useEffect(() => {
    if (urlForgeScenario) {
      markWelcomed();
      setShowWelcome(false);
      skipAutoResetCountRef.current += 1; // skip initial mount Effect 2
      launchCustomScenario(urlForgeScenario);
    }
  }, []);

  const handleRunCounterfactual = (kind: CounterfactualKind) => {
    if (!simRef.current) return;
    const neatPol = makeNeatPolicy(neatChampion ?? SHIPPED_NEAT_CHAMPION);
    const cloneNet = cloneModel ? Float32Mlp.deserialize(cloneModel) : null;
    const rlCkpt = useTrainedPpo && ppoModel ? ppoModel : SHIPPED_PPO_CHECKPOINT;
    const cmp = runCounterfactualComparison({
      kind,
      baseConfig: simRef.current.config,
      focusPolicy,
      swapToPolicy: focusPolicy === 'math' ? 'neat' : 'math',
      policyMap: {
        math: classicalMathPolicy,
        neat: neatPol,
        clone: makeClonePolicy(cloneNet),
        rl: rlCkpt ? makeTrainedPpoPolicy(rlCkpt, { applyShield: false }) : ppoActorPolicy,
      },
    });
    setCfResult(cmp);
  };

  const watchCounterfactualLive = () => {
    if (!cfResult) return;
    const neatPol = makeNeatPolicy(neatChampion ?? SHIPPED_NEAT_CHAMPION);
    const cloneNet = cloneModel ? Float32Mlp.deserialize(cloneModel) : null;
    const rlCkpt = useTrainedPpo && ppoModel ? ppoModel : SHIPPED_PPO_CHECKPOINT;
    const sim = new HighwaySimulation(
      { ...cfResult.altConfig, activePolicies: [cfResult.altPolicy], endless: false },
      {
        math: classicalMathPolicy,
        neat: neatPol,
        clone: makeClonePolicy(cloneNet),
        rl: rlCkpt ? makeTrainedPpoPolicy(rlCkpt, { applyShield: false }) : ppoActorPolicy,
      }
    );
    simRef.current = sim;
    ringRef.current.clear();
    decisionRecRef.current.clear();
    debriefShownRef.current = false;
    setDebriefEvent(null);
    setCfResult(null);
    const altMode = cfResult.altConfig.perceptionMode ?? 'ground-truth';
    if (altMode !== perceptionMode) skipAutoResetCountRef.current += 1;
    setPerceptionMode(altMode);
    setFocusPolicy(cfResult.altPolicy);
    setSnapshot(sim.snapshot());
    setPlaying(true);
    setStatusMsg(`Watching Counterfactual Live: ${cfResult.changeSummary}`);
  };

  // Re-initialize when key modes change
  useEffect(() => {
    if (skipAutoResetCountRef.current > 0) {
      skipAutoResetCountRef.current -= 1;
      return;
    }
    if (tab === 'forge' || tab === 'experiments') return;
    const seedForRun =
      tab === 'missions' && !dynamicTraffic
        ? activeMission.seed
        : activeSeed;
    resetSim({ seed: seedForRun, autoStart: !showWelcome });
  }, [tab, missionIdx, manualMode, endlessMode, perceptionMode, raceMode, useTrainedPpo, ppoModel, cloneModel, neatChampion]);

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
        decisionRecRef.current.recordSnapshot(snap, focusPolicy);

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

          // Real Manual Drive Recording (10 Hz aligned features + controls, filtering idle frames)
          const manualEgo = snap.egos.find((e) => e.policy === 'manual');
          if (
            manualEgo &&
            recStateRef.current === 'recording' &&
            !manualEgo.crashed &&
            manualEgo.v > 0.8 &&
            simRef.current
          ) {
            const feats = simRef.current.extractFeatures(manualEgo);
            if (Array.from(feats).every((val) => Number.isFinite(val))) {
              recFramesRef.current.push({
                features: Array.from(feats),
                steer: Math.max(-1, Math.min(1, steer)),
                throttle: Math.max(-1, Math.min(1, throttle)),
                speedKmh: Number((manualEgo.v * 3.6).toFixed(1)),
                mu: Number(manualEgo.mu.toFixed(2)),
                weather: snap.weather,
                seed: snap.seed,
                timestampMs: Math.round(snap.timeSec * 1000),
              });
              setRecFrameCount(recFramesRef.current.length);
            }
          }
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
              if (ev.kind === 'collision') {
                audioEngine.playCollisionImpact();
              } else {
                audioEngine.playSafetyShieldFire();
              }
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
              trackLocalEvent('daily_played');
              setStatusMsg(`Daily Corridor finished! Score ${Math.round(focus.score)}.`);
            }
            if (!debriefShownRef.current) {
              debriefShownRef.current = true;
              try {
                if (typeof localStorage !== 'undefined' && localStorage.getItem(FIRST_DRIVE_FIRED_KEY) !== '1') {
                  localStorage.setItem(FIRST_DRIVE_FIRED_KEY, '1');
                  trackAnalyticsEvent('first_drive');
                }
              } catch {
                // Ignore storage errors
              }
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
        setLatestDecision(decisionRecRef.current.latest());
        const f = latest?.egos.find((e) => e.policy === focusPolicy) ?? latest?.egos[0];
        if (f) {
          audioEngine.updateDriveFoley(f.v, f.slipping, latest?.weather === 'wet' || latest?.weather === 'monsoon');
          if (f.shieldActive) {
            audioEngine.playSafetyShieldFire();
          } else if (f.frontTtc < 1.6) {
            audioEngine.playTtcCaution();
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

  // Lock body scroll & close mobile inspector drawer on Escape
  useEffect(() => {
    const onBlur = () => {
      keysRef.current = { left: false, right: false, gas: false, brake: false };
      setActivePedals({ left: false, right: false, gas: false, brake: false });
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  useEffect(() => {
    if (!debriefEvent) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDebriefEvent(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [debriefEvent]);

  useEffect(() => {
    if (!drawerOpen || typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onEsc);
    };
  }, [drawerOpen]);

  // Conflict-free Keyboard Map
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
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
        if (e.key === 'ArrowLeft') e.preventDefault();
        keysRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (e.key === 'ArrowRight') e.preventDefault();
        keysRef.current.right = true;
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (e.key === 'ArrowUp') e.preventDefault();
        keysRef.current.gas = true;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (e.key === 'ArrowDown') e.preventDefault();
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
    audioEngine.unlock();
    audioEngine.playRewindSweep();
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
      if (tab !== 'missions' || manualMode) skipAutoResetCountRef.current += 1;
      setTab('missions');
      setManualMode(false);
      resetSim({ tab: 'missions', manual: false, autoStart: true, focus: 'math', seed: activeSeed });
    } else if (choice === 'manual') {
      if (tab !== 'missions' || !manualMode) skipAutoResetCountRef.current += 1;
      setTab('missions');
      setManualMode(true);
      resetSim({ tab: 'missions', manual: true, autoStart: true, focus: 'manual', seed: activeSeed });
    } else {
      if (tab !== 'battle' || manualMode) skipAutoResetCountRef.current += 1;
      setTab('battle');
      setManualMode(false);
      resetSim({ tab: 'battle', manual: false, autoStart: true, focus: 'math', seed: activeSeed });
    }
  };

  const handleChaos = (kind: ChaosKind, targetS?: number, targetLane?: number) => {
    audioEngine.unlock();
    if (kind === 'puddle') audioEngine.playPuddleSplash();
    else audioEngine.playHazardDrop();
    if (!simRef.current) return;
    simRef.current.injectChaos(kind, targetS, targetLane);
    setStatusMsg(`Added ${CHAOS_LABELS[kind]} ahead`);
    setCoachStage((prev) => (prev === 0 ? 1 : prev));
  };

  const dismissCoach = () => {
    setCoachStage(2);
    try {
      localStorage.setItem(COACH_LS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };
  void dismissCoach;

  const [shareMsg, setShareMsg] = useState('');

  const handleShare = async () => {
    const sim = simRef.current;
    if (!sim) return;
    trackLocalEvent('share_clicked');
    trackAnalyticsEvent('share');
    const url = formatBeatMyRoadUrl(window.location.origin, {
      seed: sim.config.seed,
      mode: manualMode ? 'manual' : tab === 'missions' || tab === 'forge' || tab === 'experiments' ? 'campaign' : tab,
      preset: sim.config.corridorId,
      weather: sim.config.weather,
      focus: focusPolicy,
      lens,
    });
    const ego = snapshot?.egos.find((e) => e.policy === focusPolicy) ?? snapshot?.egos[0];
    let text = `Beat my road on DriverNotFound — ${url}`;
    if (tab === 'daily') {
      const { dayNum } = getDailyIstSeed();
      const shortM = Math.max(0, Math.round((sim.config.durationMeters - (ego?.s ?? 0))));
      const outcomeLine = ego?.crashed
        ? `stopped ${shortM} m short`
        : ego?.finished
          ? 'finished clean'
          : `${Math.round(ego?.s ?? 0)} m driven`;
      text = formatDailyShareText({ dayNum, outcomeLine, stars: debriefStars ?? (ego?.finished ? 2 : 0), url });
    } else if (debriefEvent?.kind === 'mission-passed') {
      const driverName =
        manualMode
          ? 'Manual Driving'
          : focusPolicy === 'math'
            ? 'Atlas'
            : focusPolicy === 'neat'
              ? 'Darwin'
              : focusPolicy === 'rl'
                ? 'Nova'
                : 'Echo';
      text = formatMissionShareText({
        missionName: activeMission.title,
        stars: debriefStars ?? 1,
        driverName,
        url: 'https://drivernotfound.vercel.app/',
      });
    }
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: 'DriverNotFound Result', text });
        setShareMsg('Shared!');
        setStatusMsg('Shared your result!');
        return;
      }
    } catch {
      // User dismissed or share unavailable — fall through to clipboard
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareMsg('Copied to share!');
      setStatusMsg(tab === 'daily' ? `Copied Daily share: ${text.slice(0, 48)}…` : 'Copied to share!');
    } catch {
      setShareMsg('Copy ready');
      setStatusMsg(`Share: ${text}`);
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

  // Calm 1-line plain-English action caption so beginners understand WHY cars move
  const liveCaption = (() => {
    if (!focusEgo) return 'Loading highway view…';
    if (manualMode) {
      if (focusEgo.crashed) return 'Impact occurred — tap Restart or slow down earlier.';
      return 'You are driving — steer with arrows/WASD or touch pedals.';
    }
    if (tab === 'battle') {
      return `Comparing drivers (${getReadyDriversLabel(Boolean(cloneModel))}) · watching ${focusPolicy === 'math' ? 'Atlas' : focusPolicy === 'neat' ? 'Darwin' : focusPolicy === 'rl' ? 'Nova' : 'Echo'}.`;
    }
    if (focusEgo.crashed) return 'Impact occurred — tap Replay or try a lower speed.';
    if (focusEgo.mrmActive) return 'Unsafe conditions — pulling calmly toward the shoulder.';
    if (focusEgo.shieldActive) return 'Safety brake stepped in! Gap ahead closed too fast.';
    if (focusEgo.frontTtc < 1.2) return 'Red rays! Close obstacle ahead → braking hard to avoid a hit.';
    if (focusEgo.frontTtc < 2.6) {
      if (focusEgo.stateLabel.toLowerCase().includes('lane') || Math.abs(focusEgo.aLat) > 0.8) {
        return 'Yellow rays spotted slow traffic → shifting smoothly into open lane.';
      }
      return 'Yellow rays spotted a gap shrinking → easing off speed ahead.';
    }
    if (focusEgo.mu < 0.6) return 'Slippery road (low grip) → holding extra safe space.';
    if (Math.abs(focusEgo.aLat) > 0.8) return 'Steering smoothly into the clearer lane ahead.';
    return 'Green rays see open road ahead → cruising calmly.';
  })();

  const setTouchKey = (k: 'left' | 'right' | 'gas' | 'brake', val: boolean) => {
    audioEngine.unlock();
    keysRef.current[k] = val;
    setActivePedals((prev) => (prev[k] === val ? prev : { ...prev, [k]: val }));
  };

  const showTouchPedals = manualMode && touchPadOn && !debriefEvent && !showWelcome;

  return (
    <div
      className={
        tab === 'forge' || tab === 'experiments'
          ? 'min-h-screen flex flex-col bg-[#07090d] text-[#f2f4f8]'
          : 'min-h-screen lg:h-dvh flex flex-col bg-[#07090d] text-[#f2f4f8]'
      }
    >
      <TopBar subtitle={`Proving Ground · ${corridorMeta.name}`} />

      {/* Top Mode & Variety Controls Bar — clean default with secondary modes tucked behind "More" */}
      <div className="dnf-play-toolbar bg-[#0c1017] border-b border-[rgba(180,194,214,0.14)] px-2.5 sm:px-3 py-2 flex flex-wrap items-center justify-between gap-2 relative z-40">
        <div className="flex items-center gap-1.5 sm:gap-2 max-w-full">
          <div className="dnf-seg shrink-0">
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                setTab('missions');
                setMoreModesOpen(false);
              }}
              className={`dnf-seg-btn ${tab === 'missions' ? 'active' : ''}`}
            >
              10 Missions
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.unlock();
              setManualMode((m) => {
                const next = !m;
                if (next) audioEngine.playToggleOn();
                else audioEngine.playToggleOff();
                return next;
              });
            }}
            className={`dnf-btn !min-h-[44px] sm:!min-h-[34px] !py-1 !px-2.5 !text-[12px] shrink-0 ${
              manualMode ? 'dnf-btn-warm' : ''
            }`}
          >
            {manualMode ? 'Manual: ON' : 'Auto AI'}
          </button>

          {/* Secondary modes tucked behind a calm "More" menu */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playUiTap();
                setMoreModesOpen((v) => !v);
              }}
              aria-expanded={moreModesOpen}
              className={`dnf-btn !min-h-[44px] sm:!min-h-[34px] !py-1 !px-2.5 !text-[12px] ${
                tab !== 'missions' ? 'dnf-btn-cyan' : ''
              }`}
            >
              More{tab !== 'missions' ? ` · ${tab === 'battle' ? 'Chaos' : tab === 'daily' ? 'Daily' : tab === 'forge' ? 'Scenarios' : 'Exp.'}` : ''}{' '}
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {moreModesOpen && (
              <div className="anim-modal absolute left-0 top-[calc(100%+6px)] w-[230px] bg-[#121822] border border-[rgba(180,194,214,0.28)] rounded-[8px] shadow-2xl p-2 flex flex-col gap-1.5 z-[115]">
                <div className="px-2 py-1 text-[11px] font-mono-tab text-[#9fb0c4] border-b border-white/10">
                  {getReadyDriversLabel(Boolean(cloneModel))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playUiTap();
                    setTab('battle');
                    setMoreModesOpen(false);
                  }}
                  className={`dnf-btn w-full !justify-start ${tab === 'battle' ? 'dnf-btn-cyan' : ''}`}
                >
                  4-Brain Chaos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playUiTap();
                    setTab('daily');
                    setMoreModesOpen(false);
                  }}
                  className={`dnf-btn w-full !justify-start ${tab === 'daily' ? 'dnf-btn-cyan' : ''}`}
                >
                  Daily Seed
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playUiTap();
                    setTab('forge');
                    setMoreModesOpen(false);
                  }}
                  className={`dnf-btn w-full !justify-start ${tab === 'forge' ? 'dnf-btn-cyan' : ''}`}
                >
                  Scenarios
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playUiTap();
                    setTab('experiments');
                    setMoreModesOpen(false);
                  }}
                  className={`dnf-btn w-full !justify-start ${tab === 'experiments' ? 'dnf-btn-cyan' : ''}`}
                >
                  Experiments
                </button>
              </div>
            )}
          </div>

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
                className={`hidden sm:inline-flex dnf-btn !min-h-[34px] !py-1 !px-2.5 !text-[11.5px] shrink-0 ${
                  dynamicTraffic ? 'dnf-btn-cyan' : ''
                }`}
                title="Switch between fresh dynamic traffic seeds and the fixed challenge seed"
              >
                {dynamicTraffic ? <Shuffle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{dynamicTraffic ? 'Dynamic' : 'Fixed Seed'}</span>
                <span className="font-mono-tab text-[10.5px] opacity-85">#{activeSeed}</span>
              </button>

              <button
                type="button"
                onClick={() => setEndlessMode((e) => !e)}
                className={`hidden sm:inline-flex dnf-btn !min-h-[34px] !py-1 !px-2.5 !text-[11.5px] shrink-0 ${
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

        <div className="flex items-center gap-1.5 shrink-0">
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
            className="dnf-btn dnf-btn-cyan !min-h-[44px] !min-w-[44px] sm:!min-h-[34px] sm:!min-w-0 !py-1 !px-2.5"
            aria-label={playing && scrubIdx === null ? 'Pause simulation' : 'Run simulation'}
          >
            {playing && scrubIdx === null ? <Pause className="w-4 h-4 sm:w-3.5 sm:h-3.5" /> : <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
            <span className="hidden sm:inline">{playing && scrubIdx === null ? 'Pause' : 'Run'}</span>
          </button>
          <button
            type="button"
            onClick={() => (dynamicTraffic ? handleRetryNewTraffic() : handleRetrySameSeed())}
            className="dnf-btn !min-h-[44px] !min-w-[44px] sm:!min-h-[34px] sm:!min-w-0 !py-1 !px-2.5"
            aria-label="Restart simulation"
            title={dynamicTraffic ? 'Restart with fresh traffic seed' : 'Restart same seed'}
          >
            <RotateCcw className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className={`dnf-btn dnf-signal-help !min-h-[44px] sm:!min-h-[34px] !py-1 !px-2.5 !text-[12px] ${legendOpen ? 'ring-1 ring-[#f5b982]/70' : ''}`}
            aria-expanded={legendOpen}
            aria-label="Symbols map key"
            title="What's on screen? Tap to see road rays, arrows & hazards key"
          >
            <span className="dnf-signal-dot" aria-hidden="true" />
            <HelpCircle className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span>Symbols</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="hidden sm:inline-flex dnf-btn !min-h-[34px] !py-1 !px-2.5"
            title="Copy Shareable Replay URL"
            aria-label="Copy Shareable Replay URL"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="hidden sm:inline-flex dnf-btn !min-h-[34px] !py-1 !px-2.5"
            title="Export Telemetry CSV"
            aria-label="Export Telemetry CSV"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {/* Compact mobile Tools popover (< 640px) */}
          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setToolsOpen((v) => !v)}
              className="dnf-btn !min-h-[44px] !px-2.5 !text-[12px]"
              aria-expanded={toolsOpen}
              aria-label="More road tools"
            >
              Tools <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {toolsOpen && (
              <div className="anim-modal absolute right-0 top-[calc(100%+6px)] w-[216px] bg-[#121822] border border-[rgba(180,194,214,0.28)] rounded-[8px] shadow-2xl p-2 flex flex-col gap-1.5 z-[110]">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen((o) => !o);
                    setToolsOpen(false);
                  }}
                  className="dnf-btn w-full !justify-start"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" /> Open XAI Inspector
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
                        setToolsOpen(false);
                      }}
                      className={`dnf-btn w-full !justify-start ${dynamicTraffic ? 'dnf-btn-cyan' : ''}`}
                    >
                      {dynamicTraffic ? <Shuffle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {dynamicTraffic ? 'Dynamic' : 'Fixed'} #{activeSeed}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEndlessMode((e) => !e);
                        setToolsOpen(false);
                      }}
                      className={`dnf-btn w-full !justify-start ${endlessMode ? 'dnf-btn-emerald' : ''}`}
                    >
                      <InfinityIcon className="w-3.5 h-3.5" />
                      Endless: {endlessMode ? 'ON' : 'OFF'}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void handleShare();
                    setToolsOpen(false);
                  }}
                  className="dnf-btn w-full !justify-start"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share Replay Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleExportCsv();
                    setToolsOpen(false);
                  }}
                  className="dnf-btn w-full !justify-start"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV Log
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            className="hidden sm:inline-flex dnf-btn !min-h-[34px] !py-1 !px-2.5"
            title="Toggle XAI Inspector (Hotkey X)"
            aria-label="Toggle XAI Inspector"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Inspector</span>
          </button>
        </div>
      </div>

      {/* Embedded Custom Scenario Forge & Library Tab */}
      {tab === 'forge' && (
        <ScenarioForgePanel onLaunchScenario={launchCustomScenario} />
      )}

      {/* Embedded Multi-Config Experiment Workbench Tab */}
      {tab === 'experiments' && (
        <ExperimentWorkbenchPanel />
      )}

      {/* Main Split Grid */}
      <div
        ref={cockpitGridRef}
        data-drawer-open={drawerOpen ? 'true' : 'false'}
        className={
          tab === 'forge' || tab === 'experiments'
            ? 'dnf-cockpit-grid flex-1 min-h-[500px] relative'
            : 'dnf-cockpit-grid flex-1 min-h-0 relative overflow-hidden'
        }
      >
        {drawerOpen && (
          <ResizableInspectorHandle
            containerRef={cockpitGridRef}
            widthPx={inspectorResize.widthPx}
            minWidth={inspectorResize.minWidth}
            maxWidth={inspectorResize.maxWidth}
            maxViewportRatio={inspectorResize.maxViewportRatio}
            onPreview={inspectorResize.applyDomVar}
            onCommit={inspectorResize.commitWidth}
            onReset={inspectorResize.resetWidth}
            ariaLabel="Resize Proving Ground inspector panel"
          />
        )}
        {/* Highway Stage */}
        <section
          className={
            stageExpanded
              ? 'fixed inset-0 z-[105] flex flex-col bg-[#07090d] pt-safe'
              : 'flex flex-col min-h-0 relative bg-[#07090d]'
          }
        >
          {/* State-Aware Professor Easimov Director Strip (zero-cost, non-blocking) */}
          {tab !== 'forge' && tab !== 'experiments' && (
            <div className="dnf-play-director px-2 py-1 bg-[#090d13] border-b border-[rgba(180,194,214,0.12)]">
              <ProfessorDirectorBar
                compact
                message={getDirectorMessage({
                  route: '/play',
                  currentStep: getCurrentJourneyStep({
                    completedUnits,
                    missionStars,
                    hasCloneModel: Boolean(cloneModel),
                    hasNeatChampion: Boolean(neatChampion),
                    hasPpoModel: Boolean(ppoModel),
                  }),
                  isFirstPlayVisit: coachStage === 0,
                  manualMode,
                  crashed: Boolean(focusEgo?.crashed),
                  weather: snapshot?.weather,
                  perceptionMode,
                })}
                onAction={(msg) => {
                  if (msg.actionKind === 'kalman') {
                    setPerceptionMode('fused-kalman');
                    handleRetrySameSeed();
                  } else if (msg.actionKind === 'replay') {
                    handleRetrySameSeed();
                  }
                }}
              />
            </div>
          )}

          {/* Calm 1-line live plain-English action caption + honest Ghost badge for multi-car runs */}
          {tab !== 'forge' && (
            <div className="dnf-play-caption bg-[#090d13] border-b border-[rgba(180,194,214,0.12)] px-3 py-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[12px] text-[#dbe6f5]">
              <div className="flex items-center gap-2 min-w-[200px] flex-1">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    background: !focusEgo
                      ? '#38bdf8'
                      : focusEgo.crashed || focusEgo.frontTtc < 1.2
                        ? '#f43f5e'
                        : focusEgo.frontTtc < 2.6 || focusEgo.mu < 0.6
                          ? '#f59e0b'
                          : '#34d399',
                  }}
                />
                <span className="truncate">{liveCaption}</span>
              </div>
              {snapshot && snapshot.egos.length > 1 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono-tab text-[10px] px-2 py-0.5 rounded-[4px] bg-[#171f2c] border border-[rgba(180,194,214,0.22)] text-[#fde68a] whitespace-nowrap">
                    {raceMode === 'shared' && tab === 'battle'
                      ? 'Shared road: sandbox only (not scored)'
                      : 'Ghost: cars cannot touch each other'}
                  </span>
                  {tab === 'battle' && (
                    <button
                      type="button"
                      onClick={() => setRaceMode((m) => (m === 'ghost' ? 'shared' : 'ghost'))}
                      className="font-mono-tab text-[10px] px-2 py-0.5 rounded-[4px] border border-[rgba(180,194,214,0.28)] bg-[#0c1017] text-[#dbe6f5] cursor-pointer hover:border-[#38bdf8] whitespace-nowrap"
                    >
                      {raceMode === 'ghost' ? 'Switch to Shared' : 'Switch to Ghost'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            className={
              tab === 'forge'
                ? 'relative flex-1 min-h-[420px]'
                : 'dnf-play-stage relative flex-1 min-h-[290px] sm:min-h-[340px] lg:min-h-0'
            }
          >
            <HighwayCanvas
              snapshot={snapshot}
              focusPolicyId={focusPolicy}
              showRays={showRays}
              showShadows={showShadows}
              showTouchPedals={showTouchPedals}
              policyLabels={{
                manual: 'YOU',
                math: 'ATLAS',
                clone: cloneModel ? 'ECHO' : 'ECHO (LOCKED)',
                neat: neatChampion ? 'DARWIN' : 'DARWIN (GEN 11)',
                rl: useTrainedPpo && ppoModel
                  ? 'NOVA'
                  : SHIPPED_PPO_ARTIFACT.shipped
                    ? 'NOVA · PPO'
                    : 'NOVA (LOCKED)',
              }}
              beliefCurtainPct={beliefCurtainOn ? beliefCurtainPct : null}
              onBeliefCurtainChange={setBeliefCurtainPct}
              onRoadClick={(sOff, laneIdx) => {
                const leadS = snapshot?.egos[0]?.s ?? 10;
                handleChaos('cone', leadS + sOff, laneIdx);
              }}
            />

            {/* Unified non-overlapping Top HUD Overlay (Telemetry + Record + Status + Fullscreen + Legend + Toast) */}
            <div className="absolute top-2 left-2 right-2 z-20 flex flex-col gap-1.5 pointer-events-none">
              <div className="flex items-start justify-between gap-1.5 w-full min-w-0">
                {focusEgo && (
                  <div className="bg-[#090d13]/92 border border-[rgba(180,194,214,0.22)] rounded-[6px] px-2 sm:px-3 py-1 sm:py-1.5 pointer-events-auto flex items-center gap-2 sm:gap-3.5 flex-wrap min-w-0 max-w-[calc(100%-46px)]">
                    <button
                      type="button"
                      onClick={() => setActiveHudTip((t) => (t === 'speed' ? null : 'speed'))}
                      className="text-left bg-transparent border-0 p-0 cursor-pointer"
                      title="Speed metric explanation"
                    >
                      <div className="font-mono-tab text-[9px] sm:text-[10px] text-[#8e9cb2] uppercase flex items-center">
                        Speed
                      </div>
                      <div className="font-mono-tab text-[12.5px] sm:text-[15px] font-bold text-[#f2f4f8] leading-tight">
                        {(focusEgo.v * 3.6).toFixed(0)} <span className="text-[9.5px] font-normal text-[#8e9cb2]">km/h</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveHudTip((t) => (t === 'ttc' ? null : 'ttc'))}
                      className="text-left bg-transparent border-0 p-0 cursor-pointer"
                      title="Crash Margin (TTC) metric explanation"
                    >
                      <div className="font-mono-tab text-[9px] sm:text-[10px] text-[#8e9cb2] uppercase flex items-center gap-0.5">
                        {lens === 'plain' ? 'Crash Margin' : 'TTC'}
                      </div>
                      <div
                        className="font-mono-tab text-[12.5px] sm:text-[15px] font-bold leading-tight"
                        style={{ color: ttcColor(focusEgo.frontTtc) }}
                      >
                        {focusEgo.frontTtc > 30 ? '∞' : `${focusEgo.frontTtc.toFixed(2)}s`}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveHudTip((t) => (t === 'jerk' ? null : 'jerk'))}
                      className="hidden sm:block text-left bg-transparent border-0 p-0 cursor-pointer"
                      title="Smoothness (Jerk) metric explanation"
                    >
                      <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase flex items-center">
                        {lens === 'plain' ? 'Smooth' : 'Jerk'}
                      </div>
                      <div className="font-mono-tab text-[14.5px] font-bold text-[#f2f4f8] leading-tight">
                        {Math.abs(focusEgo.jerk).toFixed(1)} <span className="text-[10px] text-[#8e9cb2] font-normal">m/s³</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveHudTip((t) => (t === 'grip' ? null : 'grip'))}
                      className="text-left bg-transparent border-0 p-0 cursor-pointer"
                      title="Road Grip metric explanation"
                    >
                      <div className="font-mono-tab text-[9px] sm:text-[10px] text-[#8e9cb2] uppercase flex items-center">
                        {lens === 'plain' ? 'Road Grip' : 'μ Grip'}
                      </div>
                      <div
                        className="font-mono-tab text-[12.5px] sm:text-[14.5px] font-bold leading-tight"
                        style={{ color: focusEgo.slipping ? '#f43f5e' : '#34d399' }}
                      >
                        {focusEgo.mu.toFixed(2)}
                      </div>
                    </button>
                    <div className="hidden md:block">
                      <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">
                        {snapshot?.endless ? 'Distance' : 'Progress'}
                      </div>
                      <div className="font-mono-tab text-[14px] font-bold text-[#d98a4a] leading-tight">
                        {Math.round(focusEgo.s)} m{snapshot?.endless ? ' ∞' : ` / ${snapshot?.durationMeters ?? 550} m`}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
                  {/* Expand / Fullscreen Stage button — always inside viewport bounds */}
                  <button
                    type="button"
                    onClick={() => setStageExpanded((v) => !v)}
                    className="inline-flex items-center justify-center w-[36px] h-[36px] sm:w-[34px] sm:h-[34px] rounded-[5px] bg-[#090d13]/92 border border-[rgba(180,194,214,0.3)] text-[#f2f4f8] cursor-pointer hover:border-[#d98a4a] shrink-0"
                    aria-label={stageExpanded ? 'Exit fullscreen road' : 'Expand road fullscreen'}
                    title={stageExpanded ? 'Exit fullscreen' : 'Expand fullscreen'}
                  >
                    {stageExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Manual-mode Recorder & Touch Pad strip (flows cleanly below HUD, zero right-edge clipping) */}
              {manualMode && !debriefEvent && !showWelcome && (
                <div className="flex items-center gap-1.5 pointer-events-auto flex-wrap">
                  <button
                    type="button"
                    onClick={() => setTouchPadOn((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] rounded-[5px] border font-mono-tab text-[10.5px] cursor-pointer ${
                      touchPadOn
                        ? 'bg-[#d98a4a]/20 border-[#d98a4a]/55 text-[#f5b982]'
                        : 'bg-[#090d13]/90 border-[rgba(180,194,214,0.26)] text-[#b6c2d4]'
                    }`}
                    title="Toggle on-screen touch pedals"
                    aria-label="Toggle on-screen touch pedals"
                  >
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>Pedals</span>
                  </button>

                  <div className="flex items-center gap-1.5 bg-[#090d13]/92 border border-[rgba(180,194,214,0.28)] rounded-full px-2.5 py-0.5 shadow-lg">
                    {recState === 'idle' ? (
                      <button
                        type="button"
                        onClick={() => {
                          recFramesRef.current = [];
                          setRecFrameCount(0);
                          setRecState('recording');
                          setStatusMsg('Recording manual drive (10 Hz)…');
                        }}
                        className="inline-flex items-center gap-1.5 bg-transparent border-0 text-[#fda4af] font-mono-tab text-[11px] font-bold cursor-pointer min-h-[30px]"
                        title="Record your manual drive to train Clone Lab"
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e]" /> Record
                      </button>
                    ) : (
                      <>
                        <span className="font-mono-tab text-[10.5px] text-[#f2f4f8] flex items-center gap-1.5 pr-1">
                          <span className={`w-2 h-2 rounded-full ${recState === 'recording' ? 'bg-[#f43f5e] animate-pulse' : 'bg-[#f59e0b]'}`} />
                          {recFrameCount}f
                        </span>
                        <button
                          type="button"
                          onClick={() => setRecState((s) => (s === 'recording' ? 'paused' : 'recording'))}
                          className="px-2 py-0.5 rounded-[4px] bg-[#171f2c] border border-[rgba(180,194,214,0.24)] text-[#f2f4f8] font-mono-tab text-[10px] cursor-pointer min-h-[28px]"
                          aria-label={recState === 'recording' ? 'Pause recording' : 'Resume recording'}
                        >
                          {recState === 'recording' ? '❚❚' : '▶'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const frames = recFramesRef.current;
                            if (frames.length >= 3) {
                              const newSession: RecordedDriveSession = {
                                id: `rec-${Date.now()}`,
                                label: `${corridorMeta.city} · ${frames.length}f`,
                                corridorId: corridorMeta.id,
                                weather: snapshot?.weather ?? 'dry',
                                seed: activeSeed,
                                createdAt: new Date().toISOString(),
                                frames: [...frames],
                              };
                              if (recordedSessions.length >= MAX_RECORDED_SESSIONS) {
                                setPendingDrive(newSession);
                                setStatusMsg('All 20 drive slots are full. Choose which drive to replace or cancel.');
                              } else {
                                addRecordedSession(newSession);
                                setStatusMsg(`Saved ${frames.length} human frames to Clone Lab!`);
                              }
                            } else {
                              setStatusMsg('Drive a little further (≥3 moving frames) before saving.');
                            }
                            recFramesRef.current = [];
                            setRecFrameCount(0);
                            setRecState('idle');
                          }}
                          className="px-2 py-0.5 rounded-[4px] bg-[#34d399]/20 border border-[#34d399]/55 text-[#6ee7b7] font-mono-tab text-[10px] font-bold cursor-pointer min-h-[28px]"
                          aria-label="Stop and save recorded session"
                        >
                          ■ Save
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Crisp 2-line Plain-English HUD Metric Popover */}
              {activeHudTip && (
                <div className="anim-modal self-start max-w-[min(300px,100%)] bg-[#121822]/96 border border-[#d98a4a]/50 rounded-[7px] px-3 py-2 shadow-xl pointer-events-auto flex items-start justify-between gap-2">
                  <div className="text-[12px] leading-snug">
                    <div className="font-mono-tab text-[10.5px] font-bold uppercase text-[#f5b982]">
                      {HUD_METRIC_TIPS[activeHudTip].title}
                    </div>
                    <div className="text-[#f2f4f8] mt-0.5">{HUD_METRIC_TIPS[activeHudTip].line1}</div>
                    <div className="text-[#b6c2d4]">{HUD_METRIC_TIPS[activeHudTip].line2}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveHudTip(null)}
                    className="bg-transparent border-0 text-[#8e9cb2] hover:text-[#f2f4f8] p-0.5 cursor-pointer shrink-0"
                    aria-label="Close metric tip"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* 1-Tap Dynamic "? Symbols" Visual Legend Overlay (lists only active elements on screen) */}
              {legendOpen && (() => {
                const activePolicies = new Set((snapshot?.egos ?? []).map((e) => e.policy));
                const hasHazards = (snapshot?.actors ?? []).some(
                  (a) =>
                    a.kind === 'cone' ||
                    a.kind === 'truck-stalled' ||
                    a.kind === 'wrong-way-scooter' ||
                    Boolean(a.cutInTriggered)
                );
                const hasPuddles = (snapshot?.actors ?? []).some((a) => a.kind === 'puddle');
                const anyShield = (snapshot?.egos ?? []).some((e) => e.shieldActive);
                const entries: Array<{ swatch: string; label: string; desc: string; triangle?: boolean }> = [];
                if (showRays) {
                  entries.push({
                    swatch: '#34d399',
                    label: 'Green / Red Rays',
                    desc: 'Sensor beams — Unit 404 measures distance to cars ahead (green = safe, red = danger).',
                  });
                }
                if (showShadows) {
                  entries.push({
                    swatch: '#475569',
                    label: 'Dark Shadow Cones',
                    desc: 'Blind-spot areas blocked behind tall buses or trucks.',
                  });
                }
                entries.push({
                  swatch: '#f59e0b',
                  label: 'Yellow Triangles',
                  desc: hasHazards
                    ? 'Active hazard / close-call warning on the road right now.'
                    : 'Hazard / Close-call warning — a sudden obstacle or tight gap detected.',
                  triangle: true,
                });
                if (hasPuddles) {
                  entries.push({
                    swatch: '#38bdf8',
                    label: 'Water Puddles',
                    desc: 'Low-grip wet patches that lengthen stopping distance and cause spray.',
                  });
                }
                if (anyShield) {
                  entries.push({
                    swatch: '#f43f5e',
                    label: 'Safety Shield Flash',
                    desc: 'Emergency brake just stepped in to protect Unit 404.',
                  });
                }
                if (activePolicies.has('manual')) {
                  entries.push({
                    swatch: '#f4f7fb',
                    label: 'White Car (You)',
                    desc: 'Your manual drive — steer with arrow keys, WASD, or touch pedals.',
                  });
                }
                if (activePolicies.has('math')) {
                  entries.push({
                    swatch: '#38bdf8',
                    label: 'Blue Car (Atlas · Rule-Based)',
                    desc: 'Uses fixed physics equations, rules, and safety checks — no AI training.',
                  });
                }
                if (activePolicies.has('clone')) {
                  entries.push({
                    swatch: '#f4f7fb',
                    label: 'White Car (Echo · Behaviour Cloning)',
                    desc: 'Learns by copying human driving examples and rescue corrections (DAgger).',
                  });
                }
                if (activePolicies.has('neat')) {
                  entries.push({
                    swatch: '#a78bfa',
                    label: 'Purple Car (Darwin · NEAT)',
                    desc: 'Grows and improves its own neural wiring across generations of trial and error.',
                  });
                }
                if (activePolicies.has('rl')) {
                  entries.push({
                    swatch: '#2dd4bf',
                    label: 'Teal Car (Nova · PPO)',
                    desc: 'Learns through repeated driving trials using rewards and penalties.',
                  });
                }
                return (
                  <div className="anim-modal self-start w-full max-w-[min(380px,100%)] bg-[#121822]/96 border border-[#38bdf8]/45 rounded-[8px] p-3 shadow-2xl pointer-events-auto flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tab text-[10.5px] font-bold uppercase text-[#7dd3fc]">
                        What&apos;s On Screen? (Active Layers: {entries.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setLegendOpen(false)}
                        className="bg-transparent border-0 text-[#8e9cb2] hover:text-[#f2f4f8] p-1 min-h-[32px] min-w-[32px] flex items-center justify-center cursor-pointer"
                        aria-label="Close symbol legend"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex flex-col gap-1.5 text-[11.5px] sm:text-[12px] text-[#dbe6f5] leading-snug">
                      {entries.map((item) => (
                        <div key={item.label} className="flex items-start gap-2">
                          {item.triangle ? (
                            <span className="text-[#f59e0b] font-bold shrink-0 w-[22px] text-center">▲</span>
                          ) : item.label === 'Green / Red Rays' ? (
                            <span className="inline-flex items-center gap-0.5 shrink-0 mt-1">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#34d399]" />
                              <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e]" />
                            </span>
                          ) : (
                            <span
                              className="w-[22px] h-2.5 rounded-[2px] shrink-0 mt-1"
                              style={{ background: item.swatch }}
                            />
                          )}
                          <span>
                            <strong className="text-[#f2f4f8]">{item.label}:</strong> {item.desc}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Non-blocking inline Co-Pilot callout (flows below HUD — zero overlap!) */}
              {inlineToast && !debriefEvent && !showWelcome && (
                <div
                  className="anim-enter self-start max-w-full sm:max-w-[340px] bg-[#090d13]/94 border rounded-[7px] px-3 py-2 flex items-start gap-2.5 shadow-lg pointer-events-auto"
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
            </div>

            {/* Subtle desktop keyboard controls legend when touch pedals are hidden */}
            {manualMode && !showTouchPedals && !debriefEvent && !showWelcome && (
              <div className="hidden sm:flex absolute bottom-3 left-3 z-10 items-center gap-2 bg-[#090d13]/82 border border-[rgba(180,194,214,0.18)] rounded-[5px] px-2.5 py-1 font-mono-tab text-[10.5px] text-[#b6c2d4] pointer-events-none">
                <span><strong className="text-[#f2f4f8]">W/↑</strong> Gas</span>
                <span><strong className="text-[#f2f4f8]">S/↓</strong> Brake</span>
                <span><strong className="text-[#f2f4f8]">A/D · ←/→</strong> Steer</span>
                <span><strong className="text-[#f2f4f8]">Space</strong> Pause</span>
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

            {/* Guided First-Time Welcome Overlay (fixed responsive sheet) */}
            {showWelcome && (
              <div className="fixed inset-0 z-[110] bg-[#07090d]/72 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-2 sm:p-6">
                <div className="anim-modal reticle dnf-welcome-card w-full max-w-[500px] max-h-[88dvh] overflow-y-auto p-5 pb-safe sm:p-6 bg-[#121822]">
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

                  <p className="dnf-welcome-desc prose-workshop text-[14px] mb-4">
                    Unit 404 is paused at the starting line of <strong className="text-[#f2f4f8]">{corridorMeta.name}</strong>. Choose a mode below—you can switch anytime.
                  </p>

                  {/* Visual sensor legend */}
                  <div className="dnf-welcome-legend grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 mb-5 bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] text-[12px]">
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

            {/* Causal Post-Crash / Off-Road / Mission Complete Debrief Card (fixed responsive sheet) */}
            {debriefEvent && (
              <div
                className="fixed inset-0 z-[110] bg-[#07090d]/58 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-2 sm:p-5"
                onClick={() => setDebriefEvent(null)}
              >
                <div
                  className="anim-modal reticle w-full sm:max-w-[460px] max-h-[88dvh] overflow-y-auto p-4 pb-safe sm:p-5 bg-[#121822]/98 border-[rgba(180,194,214,0.28)] shadow-2xl"
                  role="dialog"
                  aria-modal="true"
                  aria-label={debriefEvent.title}
                  onClick={(e) => e.stopPropagation()}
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

                    <div className="flex items-center gap-1.5 shrink-0">
                      {debriefStars !== undefined && (
                        <div className="flex items-center gap-0.5 text-[#f59e0b] shrink-0">
                          {[1, 2, 3].map((n) => (
                            <Star
                              key={n}
                              className={`w-4 h-4 ${n <= debriefStars ? 'fill-[#f59e0b]' : 'opacity-25'}`}
                            />
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setDebriefEvent(null)}
                        className="dnf-btn !min-h-[40px] !w-[40px] !p-0 shrink-0"
                        aria-label="Close crash debrief"
                        title="Close (Esc)"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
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

                  {/* Phase D: True Deterministic Same-Seed Counterfactual Replay */}
                  <div className="mt-3 pt-3 border-t border-[rgba(180,194,214,0.14)] flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tab text-[10px] uppercase text-[#7dd3fc] font-bold">
                        Run Real Counterfactual (Same Seed #{activeSeed})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          openNotebook({
                            title: debriefEvent.title,
                            topic: debriefEvent.kind,
                            linkedUnitId: debriefEvent.linkedUnitPath.split('unit=')[1] ?? '1.3',
                            seed: activeSeed,
                            policy: focusPolicy,
                            settingsSummary: `${corridorMeta.name} · ${snapshot?.weather ?? 'dry'} · ${perceptionMode}`,
                            observation: `${debriefEvent.whatHappened} (Min TTC ${focusEgo ? focusEgo.minTtc.toFixed(2) : '—'}s)`,
                          });
                        }}
                        className="px-2 py-1 rounded-[4px] bg-[#d98a4a]/16 border border-[#d98a4a]/45 text-[#f5b982] font-mono-tab text-[10px] cursor-pointer"
                      >
                        Log Experiment
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={handleShare}
                        className="dnf-btn dnf-btn-cyan !min-h-[44px] !px-3 !text-[12.5px]"
                      >
                        <Share2 className="w-3.5 h-3.5" /> {shareMsg || 'Share my result'}
                      </button>
                      <button type="button" onClick={() => handleRunCounterfactual('speed-minus-20')} className="dnf-btn !min-h-[30px] !py-0.5 !px-2 !text-[11px]">
                        Speed −20 km/h
                      </button>
                      <button type="button" onClick={() => handleRunCounterfactual('kalman-vs-noisy')} className="dnf-btn !min-h-[30px] !py-0.5 !px-2 !text-[11px]">
                        Kalman vs. Noisy
                      </button>
                      <button type="button" onClick={() => handleRunCounterfactual('swap-policy')} className="dnf-btn !min-h-[30px] !py-0.5 !px-2 !text-[11px]">
                        Swap Policy
                      </button>
                      <button type="button" onClick={() => handleRunCounterfactual('shield-toggle')} className="dnf-btn !min-h-[30px] !py-0.5 !px-2 !text-[11px]">
                        Shield OFF Test
                      </button>
                    </div>
                    {cfResult && (
                      <div className="bg-[#090d13] border border-[#38bdf8]/40 rounded-[6px] p-2.5 flex flex-col gap-1.5 text-[11.5px]">
                        <div className="text-[#7dd3fc] font-semibold">{cfResult.changeSummary}</div>
                        <div className="grid grid-cols-2 gap-2 font-mono-tab text-[10.5px]">
                          <div className="bg-[#121822] p-2 rounded-[4px]">
                            <div className="text-[#8e9cb2]">Original</div>
                            <div className={cfResult.original.crashed ? 'text-[#fda4af] font-bold' : 'text-[#6ee7b7] font-bold'}>
                              {cfResult.original.crashed ? 'CRASH' : 'PASS'} · {cfResult.original.distanceM}m
                            </div>
                            <div className="text-[#b6c2d4]">TTC {cfResult.original.minTtc > 30 ? '∞' : `${cfResult.original.minTtc}s`}</div>
                          </div>
                          <div className="bg-[#121822] p-2 rounded-[4px]">
                            <div className="text-[#8e9cb2]">Counterfactual</div>
                            <div className={cfResult.counterfactual.crashed ? 'text-[#fda4af] font-bold' : 'text-[#6ee7b7] font-bold'}>
                              {cfResult.counterfactual.crashed ? 'CRASH' : 'PASS'} · {cfResult.counterfactual.distanceM}m
                            </div>
                            <div className="text-[#b6c2d4]">TTC {cfResult.counterfactual.minTtc > 30 ? '∞' : `${cfResult.counterfactual.minTtc}s`}</div>
                          </div>
                        </div>
                        <button type="button" onClick={watchCounterfactualLive} className="dnf-btn dnf-btn-cyan !min-h-[32px] !text-[11px] w-full">
                          Watch Counterfactual Live →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* (Recorder pill moved cleanly into the unified top HUD flex bar above) */}

            {/* True Multi-Touch Ergonomic Driving Pedals (Portrait + Landscape safe-area) */}
            {showTouchPedals && (
              <div className="absolute bottom-3 left-2.5 right-2.5 pl-safe pr-safe pb-safe flex items-end justify-between gap-2 pointer-events-none select-none">
                <div className="flex gap-2 pointer-events-auto">
                  {([
                    { key: 'left' as const, label: '◀', aria: 'Steer Left' },
                    { key: 'right' as const, label: '▶', aria: 'Steer Right' },
                  ]).map((pad) => (
                    <button
                      key={pad.key}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setTouchKey(pad.key, true);
                      }}
                      onPointerUp={() => setTouchKey(pad.key, false)}
                      onPointerCancel={() => setTouchKey(pad.key, false)}
                      onContextMenu={(e) => e.preventDefault()}
                      className={`w-[58px] h-[58px] rounded-[8px] border text-[#f2f4f8] font-mono-tab text-xl font-bold canvas-touch-lock transition-transform ${
                        activePedals[pad.key]
                          ? 'bg-[#38bdf8]/32 border-[#38bdf8] scale-95 shadow-[0_0_16px_rgba(56,189,248,0.4)]'
                          : 'bg-[#121822]/90 border-[rgba(180,194,214,0.42)]'
                      }`}
                      aria-label={pad.aria}
                    >
                      {pad.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setTouchKey('brake', true);
                    }}
                    onPointerUp={() => setTouchKey('brake', false)}
                    onPointerCancel={() => setTouchKey('brake', false)}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`w-[64px] h-[58px] rounded-[8px] border text-[#fda4af] font-mono-tab text-xs font-bold canvas-touch-lock transition-transform ${
                      activePedals.brake
                        ? 'bg-[#f43f5e]/42 border-[#f43f5e] scale-95 shadow-[0_0_16px_rgba(244,63,94,0.4)]'
                        : 'bg-[#f43f5e]/20 border-[#f43f5e]/65'
                    }`}
                    aria-label="Brake"
                  >
                    BRK
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setTouchKey('gas', true);
                    }}
                    onPointerUp={() => setTouchKey('gas', false)}
                    onPointerCancel={() => setTouchKey('gas', false)}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`w-[64px] h-[58px] rounded-[8px] border text-[#a7f3d0] font-mono-tab text-xs font-bold canvas-touch-lock transition-transform ${
                      activePedals.gas
                        ? 'bg-[#34d399]/40 border-[#34d399] scale-95 shadow-[0_0_16px_rgba(52,211,153,0.4)]'
                        : 'bg-[#34d399]/20 border-[#34d399]/65'
                    }`}
                    aria-label="Throttle"
                  >
                    GAS
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Red-Team Chaos Injection + Ring-Buffer Scrubber Strip */}
          <div className="dnf-play-chaos bg-[#0c1017] border-t border-[rgba(180,194,214,0.14)] px-2.5 sm:px-3 py-2 flex flex-wrap items-center justify-between gap-2 pb-safe">
            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
              <span className="font-mono-tab text-[12px] text-[#f59e0b] uppercase shrink-0 flex items-center gap-1 mr-0.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Drop:
              </span>
              {(['stalled-car', 'auto-cutin', 'wrong-way', 'puddle'] as ChaosKind[]).map((ck) => (
                <button
                  key={ck}
                  type="button"
                  onClick={() => handleChaos(ck)}
                  className="dnf-btn !min-h-[44px] sm:!min-h-[34px] !py-1.5 sm:!py-1 !px-2.5 !text-[12px] shrink-0"
                >
                  + {CHAOS_LABELS[ck]}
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

        {/* Right XAI Inspector (Slide-over drawer with dimmed backdrop on < 1024px) */}
        {drawerOpen && (
          <>
            <div
              className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-[1px] lg:hidden"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside
              className={`fixed lg:static inset-y-0 right-0 z-[80] w-[320px] sm:w-[364px] lg:w-auto max-w-[92vw] bg-[#0c1017] border-l border-[rgba(180,194,214,0.18)] flex flex-col min-h-0 overflow-hidden shadow-2xl lg:shadow-none ${
                tab === 'forge' ? 'lg:max-h-[calc(100dvh-54px)] lg:sticky lg:top-[54px]' : ''
              }`}
            >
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
              {/* Competing Brains Selector + Honest Comparison Popover (hidden in manual mode) */}
              {!manualMode && (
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
                      <div><strong className="text-[#38bdf8]">Atlas · Rule-Based:</strong> Uses fixed physics equations, rules, and safety checks — no AI training.</div>
                      <div><strong className="text-[#a78bfa]">Darwin · NEAT:</strong> {neatChampion ? `Your evolved neural network (gen ${neatChampion.generation}).` : `Built-in NEAT sample (seed 4042026, gen 11, ${SHIPPED_EVAL_200.drivers.neat.native?.completionRatePct ?? 0}% across ${SHIPPED_EVAL_200.seedCount} unseen roads).`}</div>
                      <div><strong className="text-[#f4f7fb]">Echo · Behaviour Cloning:</strong> {cloneModel ? 'Copies your driving examples from Clone Lab.' : 'LOCKED until you record a drive and train in Clone Lab.'}</div>
                      <div><strong className="text-[#2dd4bf]">Nova · PPO:</strong> {useTrainedPpo && ppoModel ? 'Your trained PPO model from Evolution Lab.' : SHIPPED_PPO_ARTIFACT.shipped ? `Built-in PPO sample (seed ${SHIPPED_PPO_ARTIFACT.seed}, ${SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0}% across ${SHIPPED_EVAL_200.seedCount} unseen roads, zero safety shield).` : 'LOCKED — train your own in Evolution Lab.'}</div>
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
                          {e.policy === 'neat'
                            ? neatChampion ? 'Darwin (Yours)' : 'Darwin (Gen 11)'
                            : e.policy === 'math'
                              ? 'Atlas'
                              : e.policy === 'clone'
                                ? 'Echo'
                                : e.policy === 'rl'
                                  ? 'Nova'
                                  : pm.shortLabel}
                        </div>
                        <div className="font-mono-tab text-[10px] text-[#b6c2d4] mt-0.5">
                          {e.crashed ? 'CRASH' : e.stateLabel} · {Math.round(e.s)}m
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Plain-English / Engineer Counterfactual (hidden in manual mode — §8.6) */}
              {focusEgo && !manualMode && (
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

              {/* §15 Watching Algorithms Think — placed high in Inspector (hidden in manual mode) */}
              {!manualMode && (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setThinkingOpen((v) => !v)}
                    className={`dnf-btn !min-h-[40px] !text-[12px] ${thinkingOpen ? 'dnf-signal-go' : 'dnf-signal-help'}`}
                    title="Inspect what the active AI sees, decides, and acts on frame by frame"
                  >
                    {!thinkingOpen && <span className="dnf-signal-dot" aria-hidden="true" />}
                    <Eye className="w-3.5 h-3.5" /> {thinkingOpen ? 'Hide Thinking View' : 'Thinking View (See → Decide → Act)'}
                  </button>
                  {thinkingOpen && (
                    <ThinkingView
                      ego={focusEgo ?? null}
                      playing={playing}
                      slowMo={slowMoPlayback}
                      onTogglePlay={() => setPlaying((v) => !v)}
                      onStepOne={() => {
                        if (!simRef.current) return;
                        setPlaying(false);
                        simRef.current.step();
                        const nextSnap = simRef.current.snapshot();
                        ringRef.current.push(nextSnap);
                        setSnapshot(nextSnap);
                        setBufferSize(ringRef.current.size);
                      }}
                      onToggleSlowMo={() => setSlowMoPlayback((v) => !v)}
                      hasCloneModel={Boolean(cloneModel)}
                      hasPpoModel={Boolean(ppoModel)}
                      cloneModel={cloneModel}
                      neatChampion={neatChampion}
                      ppoModel={ppoModel}
                    />
                  )}
                </div>
              )}

              {/* Perturbation Saliency Bars (hidden in manual mode — §8.6 / A7) */}
              {focusEgo && !manualMode && (
                <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-3 rounded-[5px]">
                  <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase mb-0.5 flex items-center justify-between">
                    <span>What mattered most</span>
                    <span className="text-[#34d399]">{showRays ? 'Rays ON' : 'Rays OFF'}</span>
                  </div>
                  <p className="text-[11.5px] text-[#8e9cb2] m-0 mb-2 leading-snug">
                    These inputs changed the driver&apos;s output most (perturbation test).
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
                <div className="flex-1 flex items-center gap-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => setShowShadows((v) => !v)}
                    aria-pressed={showShadows}
                    className={`dnf-btn flex-1 !min-h-[34px] !text-[12px] ${showShadows ? 'dnf-btn-emerald' : ''}`}
                  >
                    Shadows
                  </button>
                  <TermBadge termId="occlusion" />
                </div>
              </div>

              {/* Phase B: Perception Pipeline & Belief Split Curtain (hidden in manual mode — §5) */}
              {!manualMode && (
              <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tab text-[10px] text-[#34d399] uppercase font-bold">
                    Simulated Perception &amp; Belief
                  </span>
                  <button
                    type="button"
                    onClick={() => setBeliefCurtainOn((v) => !v)}
                    className={`dnf-btn !min-h-[30px] !py-0.5 !px-2 !text-[11px] ${beliefCurtainOn ? 'dnf-btn-emerald' : ''}`}
                  >
                    {beliefCurtainOn ? 'Curtain ON' : 'Belief Curtain'}
                  </button>
                </div>

                <select
                  value={perceptionMode}
                  onChange={(e) => setPerceptionMode(e.target.value as PerceptionQualityMode)}
                  className="w-full px-2.5 py-2 bg-[#121822] border border-[rgba(180,194,214,0.22)] rounded-[5px] text-[12px] text-[#f2f4f8]"
                  aria-label="Perception quality mode"
                >
                  <option value="ground-truth">1. Perfect Ground Truth (Baseline)</option>
                  <option value="raw-noisy">2. Raw Noisy Sensors (Unfiltered)</option>
                  <option value="fused-kalman">3. Fused Kalman World Model</option>
                  <option value="degraded">4. Degraded (Camera Glare Blinded)</option>
                </select>

                {beliefCurtainOn && (
                  <label className="block">
                    <div className="flex justify-between font-mono-tab text-[10px] text-[#b6c2d4]">
                      <span>Actual Road</span>
                      <span>{beliefCurtainPct}%</span>
                      <span>Unit 404 Belief</span>
                    </div>
                    <input
                      type="range"
                      className="dnf-dial"
                      min={10}
                      max={90}
                      value={beliefCurtainPct}
                      onChange={(e) => setBeliefCurtainPct(Number(e.target.value))}
                      aria-label="Belief split curtain position"
                    />
                  </label>
                )}

                {snapshot?.worldModel && (
                  <div className="grid grid-cols-3 gap-1.5 font-mono-tab text-[10px] text-[#b6c2d4]">
                    <div className="bg-[#121822] rounded-[4px] px-2 py-1">
                      Cam: <strong className="text-[#f2f4f8]">{snapshot.worldModel.stats.cameraDetections}</strong>
                    </div>
                    <div className="bg-[#121822] rounded-[4px] px-2 py-1">
                      LiDAR: <strong className="text-[#f2f4f8]">{snapshot.worldModel.stats.lidarReturns}</strong>
                    </div>
                    <div className="bg-[#121822] rounded-[4px] px-2 py-1">
                      Radar: <strong className="text-[#34d399]">{snapshot.worldModel.stats.radarDetections}</strong>
                    </div>
                  </div>
                )}

                {/* Phase C: Honest RL Slot Selector (Risk-Aware Heuristic vs. Trained PPO Checkpoint) */}
                <div className="pt-1 border-t border-[rgba(180,194,214,0.1)] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#8e9cb2] font-mono-tab">4th Slot:</span>
                  {ppoModel ? (
                    <button
                      type="button"
                      onClick={() => setUseTrainedPpo((v) => !v)}
                      className={`dnf-btn !min-h-[28px] !py-0.5 !px-2 !text-[10.5px] ${useTrainedPpo ? 'dnf-btn-emerald' : ''}`}
                    >
                      {useTrainedPpo ? 'Your Trained PPO ✓' : SHIPPED_PPO_ARTIFACT.shipped ? `Shipped PPO (${SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0}%)` : 'Risk Heuristic'}
                    </button>
                  ) : SHIPPED_PPO_ARTIFACT.shipped ? (
                    <Link to="/evolve" className="text-[#2dd4bf] font-mono-tab no-underline hover:underline">
                      Shipped PPO ({SHIPPED_EVAL_200.drivers.rl.native?.completionRatePct ?? 0}%) · Train Yours →
                    </Link>
                  ) : (
                    <Link to="/evolve" className="text-[#2dd4bf] font-mono-tab no-underline hover:underline">
                      No PPO Yet · Train →
                    </Link>
                  )}
                </div>

                {/* Subtle MOBIL lane-change telemetry from nearby traffic */}
                {(() => {
                  const moving = snapshot?.actors.find((a) => a.laneChangeReason && Math.abs(a.vd) > 0.01);
                  if (!moving?.laneChangeReason) return null;
                  return (
                    <div className="text-[11px] text-[#fcd34d] bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded-[4px] px-2 py-1.5 font-mono-tab">
                      MOBIL · {moving.kind}: {moving.laneChangeReason}
                    </div>
                  );
                })()}
              </div>
              )}

              {/* Visual Autonomy Debugger Timeline (hidden in manual mode — §5) */}
              {!manualMode && (
                <DecisionRecorderPanel record={latestDecision} records={decisionRecRef.current.getAll()} />
              )}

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
          </>
        )}
      </div>

      <DriveLimitModal
        open={pendingDrive !== null}
        sessions={recordedSessions}
        pendingLabel={pendingDrive?.label ?? 'New Drive'}
        onReplaceOldest={(oldestId) => {
          if (pendingDrive) {
            addRecordedSession(pendingDrive, oldestId);
            setStatusMsg(`Replaced oldest drive and saved ${pendingDrive.frames.length} frames to Clone Lab!`);
          }
          setPendingDrive(null);
        }}
        onDeleteSession={(id) => deleteRecordedSession(id)}
        onSaveNow={() => {
          if (pendingDrive) {
            addRecordedSession(pendingDrive);
            setStatusMsg(`Saved ${pendingDrive.frames.length} human frames to Clone Lab!`);
          }
          setPendingDrive(null);
        }}
        onCancel={() => {
          setPendingDrive(null);
          setStatusMsg('Save canceled. All existing drives were kept.');
        }}
      />
    </div>
  );
}
