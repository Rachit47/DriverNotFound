import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, SkipForward, Gauge, SlidersHorizontal, ArrowRight } from 'lucide-react';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';
import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import {
  DRIVER_DISPLAY,
  SHIPPED_NEAT_ARTIFACT,
  SHIPPED_NEAT_CHAMPION,
  SHIPPED_PPO_ARTIFACT,
  SHIPPED_PPO_CHECKPOINT,
} from '../ai/shippedDrivers.ts';
import {
  AUTONOMOUS_DRIVER_IDS,
  DRIVER_REGISTRY,
  type AutonomousDriverId,
} from '../core/driverRegistry.ts';
import type { VehicleState } from '../core/types.ts';
import {
  AtlasLogicCircuit,
  DarwinBrainGraph,
  EchoFlashcardStage,
  MiniRoadStage,
  NovaPpoStage,
  UNTRAINED_GEN0_GENOME,
  evaluateAllFourBrains,
  getBrainDecision,
  usePrefersReducedMotion,
  type ArenaScenarioPreset,
} from './BrainVisualStage.tsx';

interface ThinkingViewProps {
  ego: VehicleState | null;
  playing: boolean;
  slowMo: boolean;
  onTogglePlay: () => void;
  onStepOne: () => void;
  onToggleSlowMo: () => void;
  hasCloneModel: boolean;
  hasPpoModel: boolean;
  cloneModel?: SerializedMlp | null;
  neatChampion?: NeatGenome | null;
  ppoModel?: SerializedPpoCheckpoint | null;
  neatGenHistory?: Array<{ gen: number; bestFitness: number }>;
  ppoRewardCurve?: Array<{ iteration: number; avgReward: number }>;
}

const PRESETS: Record<ArenaScenarioPreset, { label: string; speedKmh: number; gapM: number; rainNoisePct: number; laneOffset: number }> = {
  cruise: { label: 'Clear Cruise', speedKmh: 62, gapM: 56, rainNoisePct: 5, laneOffset: 0.02 },
  truck: { label: 'Drop Slow Truck', speedKmh: 72, gapM: 17, rainNoisePct: 15, laneOffset: 0.04 },
  'cutin-rain': { label: 'Cut-In + Rain', speedKmh: 84, gapM: 11, rainNoisePct: 80, laneOffset: 0.28 },
};

/**
 * Game-like "Inside the 4 Brains" visual arena paired with live frame-by-frame
 * See → Decide → Act inspection. Calls real policies with zero invented rewards.
 */
export function ThinkingView({
  ego,
  playing,
  slowMo,
  onTogglePlay,
  onStepOne,
  onToggleSlowMo,
  hasCloneModel,
  hasPpoModel,
  cloneModel = null,
  neatChampion = null,
  ppoModel = null,
  neatGenHistory,
  ppoRewardCurve,
}: ThinkingViewProps) {
  const [speedKmh, setSpeedKmh] = useState(72);
  const [gapM, setGapM] = useState(17);
  const [rainNoisePct, setRainNoisePct] = useState(15);
  const [laneOffset, setLaneOffset] = useState(0.04);
  const [arenaMode, setArenaMode] = useState<'single' | 'compare'>('compare');
  const [activeBrain, setActiveBrain] = useState<AutonomousDriverId>('math');
  const [technical, setTechnical] = useState(false);
  const [daggerRescued, setDaggerRescued] = useState(false);
  const [compareGen0, setCompareGen0] = useState(false);
  const [roadPhase, setRoadPhase] = useState(0);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !playing) return;
    const id = window.setInterval(() => setRoadPhase((p) => p + 4), 120);
    return () => window.clearInterval(id);
  }, [reducedMotion, playing]);

  const activeNeat = compareGen0 ? UNTRAINED_GEN0_GENOME : (neatChampion ?? SHIPPED_NEAT_CHAMPION);
  const activePpo = ppoModel ?? SHIPPED_PPO_CHECKPOINT;

  const evalResult = useMemo(
    () =>
      evaluateAllFourBrains({
        speedKmh,
        gapM,
        rainNoisePct,
        laneOffset,
        cloneModel,
        neatGenome: activeNeat,
        ppoModel: activePpo,
        daggerRescued,
      }),
    [speedKmh, gapM, rainNoisePct, laneOffset, cloneModel, activeNeat, activePpo, daggerRescued]
  );

  const applyPreset = (key: ArenaScenarioPreset) => {
    const p = PRESETS[key];
    setSpeedKmh(p.speedKmh);
    setGapM(p.gapM);
    setRainNoisePct(p.rainNoisePct);
    setLaneOffset(p.laneOffset);
    setDaggerRescued(false);
  };

  const showLiveStrip = Boolean(ego && ego.policy !== 'manual');
  const spec = showLiveStrip && ego ? DRIVER_DISPLAY[ego.policy as AutonomousDriverId] : null;
  const hist = neatGenHistory ?? SHIPPED_NEAT_ARTIFACT.generationHistory;
  const maxFit = Math.max(1, ...hist.map((h) => h.bestFitness));
  const minFit = Math.min(0, ...hist.map((h) => h.bestFitness));
  const fitSpan = Math.max(1, maxFit - minFit);

  const rewCurve = ppoRewardCurve ?? SHIPPED_PPO_ARTIFACT.rewardCurve;
  const maxRew = Math.max(0, ...rewCurve.map((r) => r.avgReward));
  const minRew = Math.min(-1, ...rewCurve.map((r) => r.avgReward));
  const rewSpan = Math.max(1, maxRew - minRew);

  const renderBrainStage = (id: AutonomousDriverId) => {
    if (id === 'math') return <AtlasLogicCircuit evalResult={evalResult} technical={technical} />;
    if (id === 'clone') {
      return (
        <EchoFlashcardStage
          evalResult={evalResult}
          daggerRescued={daggerRescued}
          onToggleRainDrift={() => {
            setRainNoisePct(80);
            setGapM(12);
            setLaneOffset(0.32);
            setDaggerRescued(false);
          }}
          onToggleDaggerRescue={() => setDaggerRescued((v) => !v)}
          technical={technical}
        />
      );
    }
    if (id === 'neat') {
      return (
        <DarwinBrainGraph
          evalResult={evalResult}
          compareGen0={compareGen0}
          onToggleGen0={() => setCompareGen0((v) => !v)}
          technical={technical}
        />
      );
    }
    return <NovaPpoStage evalResult={evalResult} technical={technical} />;
  };

  const formatPedal = (t: number) => (t >= 0 ? `+${Math.round(t * 100)}% gas` : `${Math.round(t * 100)}% brake`);

  return (
    <section
      className="rounded-[8px] border border-[rgba(180,194,214,0.22)] bg-[#0b1118] text-[#f2f4f8] p-2.5 flex flex-col gap-2.5 max-w-full overflow-hidden"
      aria-label="Thinking view — Same Road, 4 Brains"
    >
      {/* Header + Live Playback Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {spec && <span className="w-2.5 h-2.5 rounded-[2px] shrink-0" style={{ background: spec.color }} aria-hidden="true" />}
          <span className="font-mono-tab text-[11.5px] font-bold uppercase truncate">
            Same Road, 4 Brains
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTechnical((v) => !v)}
            className={`px-2 py-1 min-h-[30px] rounded-[5px] border font-mono-tab text-[10px] cursor-pointer ${
              technical
                ? 'border-[#38bdf8] bg-[#0a1c2d] text-[#bae6fd]'
                : 'border-white/20 bg-[#121822] text-[#cbd5e1]'
            }`}
          >
            {technical ? 'Technical' : 'Plain'}
          </button>
          {showLiveStrip && (
            <>
              <button
                type="button"
                onClick={onTogglePlay}
                className="px-2 py-1 min-h-[30px] rounded-[5px] border border-white/20 bg-[#121822] text-[10.5px] text-[#f2f4f8] inline-flex items-center gap-1 cursor-pointer"
                aria-label={playing ? 'Pause simulation' : 'Resume simulation'}
              >
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={onStepOne}
                className="px-2 py-1 min-h-[30px] rounded-[5px] border border-white/20 bg-[#121822] text-[10.5px] text-[#f2f4f8] inline-flex items-center gap-1 cursor-pointer"
                aria-label="Step one frame"
              >
                <SkipForward className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onToggleSlowMo}
                className={`px-1.5 py-1 min-h-[30px] rounded-[5px] border text-[10px] inline-flex items-center gap-0.5 cursor-pointer ${
                  slowMo ? 'bg-[#0c6b45] border-[#f4f7f5] text-white' : 'border-white/20 bg-[#121822] text-[#f2f4f8]'
                }`}
                aria-label="Toggle quarter speed"
              >
                <Gauge className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Playable Instant Scenario Triggers */}
      <div className="flex flex-wrap gap-1">
        {(Object.keys(PRESETS) as ArenaScenarioPreset[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => applyPreset(key)}
            className="px-2 py-1 min-h-[30px] rounded-[5px] border border-[#d98a4a]/45 bg-[#1b150e] hover:bg-[#2a1f13] text-[#fde68a] font-mono-tab text-[10px] cursor-pointer"
          >
            {PRESETS[key].label}
          </button>
        ))}
      </div>

      {/* Live Top-Down Playable Mini-Road Stage */}
      <MiniRoadStage evalResult={evalResult} activeBrain={activeBrain} roadPhase={roadPhase} />

      {/* 3 Shared Road Sliders */}
      <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2 flex flex-col gap-1.5">
        <div className="font-mono-tab text-[9.5px] uppercase text-[#7dd3fc] flex items-center gap-1">
          <SlidersHorizontal className="w-3 h-3" /> One Shared Road Observation
        </div>
        <div className="grid grid-cols-1 gap-1.5 text-[11px]">
          <label className="flex items-center gap-2">
            <span className="w-16 text-[#cbd5e1] shrink-0">Speed</span>
            <input
              type="range"
              className="dnf-dial flex-1 min-w-0"
              min={25}
              max={110}
              step={1}
              value={speedKmh}
              onChange={(e) => setSpeedKmh(Number(e.target.value))}
              aria-label="Shared speed"
            />
            <strong className="font-mono-tab text-[#f2f4f8] w-14 text-right shrink-0">{speedKmh} km/h</strong>
          </label>
          <label className="flex items-center gap-2">
            <span className="w-16 text-[#cbd5e1] shrink-0">Gap</span>
            <input
              type="range"
              className="dnf-dial flex-1 min-w-0"
              min={4}
              max={68}
              step={1}
              value={gapM}
              onChange={(e) => setGapM(Number(e.target.value))}
              aria-label="Shared gap ahead"
            />
            <strong className="font-mono-tab text-[#f2f4f8] w-14 text-right shrink-0">{gapM} m</strong>
          </label>
          <label className="flex items-center gap-2">
            <span className="w-16 text-[#cbd5e1] shrink-0">Rain</span>
            <input
              type="range"
              className="dnf-dial flex-1 min-w-0"
              min={0}
              max={100}
              step={5}
              value={rainNoisePct}
              onChange={(e) => setRainNoisePct(Number(e.target.value))}
              aria-label="Shared rain and sensor noise"
            />
            <strong className="font-mono-tab text-[#f2f4f8] w-14 text-right shrink-0">{rainNoisePct}%</strong>
          </label>
        </div>
      </div>

      {/* Explore One Brain vs 4-Way Live Compare Mode Switch */}
      <div className="grid grid-cols-2 gap-1" role="group" aria-label="Brain view mode">
        <button
          type="button"
          onClick={() => setArenaMode('single')}
          className={`py-1.5 min-h-[32px] rounded-[5px] border font-mono-tab text-[10.5px] font-bold cursor-pointer ${
            arenaMode === 'single'
              ? 'border-[#38bdf8] bg-[#0d2236] text-[#f2f4f8]'
              : 'border-white/15 bg-[#070b10] text-[#94a3b8]'
          }`}
        >
          Explore One Brain
        </button>
        <button
          type="button"
          onClick={() => setArenaMode('compare')}
          className={`py-1.5 min-h-[32px] rounded-[5px] border font-mono-tab text-[10.5px] font-bold cursor-pointer ${
            arenaMode === 'compare'
              ? 'border-[#34d399] bg-[#09241a] text-[#f2f4f8]'
              : 'border-white/15 bg-[#070b10] text-[#94a3b8]'
          }`}
        >
          4-Way Live Compare
        </button>
      </div>

      {/* Persona Selector Tabs */}
      <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Select driver brain">
        {AUTONOMOUS_DRIVER_IDS.map((id) => {
          const entry = DRIVER_REGISTRY[id];
          const active = activeBrain === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveBrain(id)}
              className="px-1 py-1.5 min-h-[34px] rounded-[5px] border font-mono-tab text-[10.5px] font-bold cursor-pointer truncate"
              style={{
                borderColor: active ? entry.color : 'rgba(180,194,214,0.18)',
                background: active ? '#151f2d' : '#070b10',
                color: active ? entry.color : '#b6c2d4',
              }}
            >
              {entry.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Dedicated Animated Algorithm Engine View */}
      {arenaMode === 'single' ? (
        <div
          className="rounded-[6px] border bg-[#070b10] p-2.5 flex flex-col gap-2"
          style={{ borderColor: `${DRIVER_REGISTRY[activeBrain].color}77` }}
        >
          <div
            className="font-mono-tab text-[11px] font-bold flex items-center gap-1.5"
            style={{ color: DRIVER_REGISTRY[activeBrain].color }}
          >
            <span aria-hidden="true">{DRIVER_REGISTRY[activeBrain].shapeGlyph}</span>
            {DRIVER_REGISTRY[activeBrain].pairedLabel}
          </div>
          {renderBrainStage(activeBrain)}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-1.5">
          {AUTONOMOUS_DRIVER_IDS.map((id) => {
            const entry = DRIVER_REGISTRY[id];
            const dec = getBrainDecision(evalResult, id);
            const isSelected = activeBrain === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveBrain(id);
                  setArenaMode('single');
                }}
                className="text-left rounded-[6px] border bg-[#070b10] p-2 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                style={{ borderColor: isSelected ? entry.color : `${entry.color}44` }}
              >
                <div className="min-w-0">
                  <div className="font-mono-tab text-[11px] font-bold flex items-center gap-1.5" style={{ color: entry.color }}>
                    <span aria-hidden="true">{entry.shapeGlyph}</span>
                    {entry.pairedLabel}
                  </div>
                  <div className="text-[10px] text-[#94a3b8] truncate">
                    {id === 'math'
                      ? evalResult.atlas.rule.label
                      : id === 'clone'
                        ? evalResult.echo.trained
                          ? `Error ${evalResult.echo.steerErrorDeg.toFixed(1)}° vs expert`
                          : 'Locked — train in Clone Lab'
                        : id === 'neat'
                          ? `${evalResult.darwin.genome.nodes.length} nodes · ${evalResult.darwin.enabledConnections} wires`
                          : `Step reward ${evalResult.nova.rewardTerms.totalReward.toFixed(2)} · Value ${evalResult.nova.valueEstimate !== null ? evalResult.nova.valueEstimate.toFixed(2) : 'N/A'}`}
                  </div>
                </div>
                <div className="text-right font-mono-tab text-[10px] shrink-0">
                  <div className="text-[#f2f4f8] font-bold">{(dec.steer * 57.3).toFixed(1)}°</div>
                  <div className={dec.throttle >= 0 ? 'text-[#34d399]' : 'text-[#fda4af]'}>
                    {formatPedal(dec.throttle)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Compact Real Sparklines for Darwin / Nova when inspecting live car */}
      {showLiveStrip && ego?.policy === 'neat' && hist.length > 1 && (
        <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2 flex flex-col gap-1">
          <div className="flex justify-between text-[10px] font-mono-tab text-[#c4b5fd]">
            <span>{neatChampion ? 'Your fitness' : `Built-in (seed ${SHIPPED_NEAT_ARTIFACT.seed})`}</span>
            <span>Gen {hist[hist.length - 1].gen}</span>
          </div>
          <svg viewBox="0 0 240 34" className="w-full h-[34px]" aria-label="NEAT best fitness per generation">
            <polyline
              fill="none"
              stroke="#a78bfa"
              strokeWidth="2"
              points={hist
                .map((h, i) => {
                  const x = (i / Math.max(1, hist.length - 1)) * 236 + 2;
                  const y = 30 - ((h.bestFitness - minFit) / fitSpan) * 26;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </svg>
        </div>
      )}

      {showLiveStrip && ego?.policy === 'rl' && (
        <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2 flex flex-col gap-1">
          <div className="flex justify-between text-[10px] font-mono-tab text-[#5eead4]">
            <span>Reward {hasPpoModel ? '(your model)' : '(built-in)'}</span>
            <span>{rewCurve.length} rounds</span>
          </div>
          <svg viewBox="0 0 240 34" className="w-full h-[34px]" aria-label="PPO reward curve over training">
            <polyline
              fill="none"
              stroke="#2dd4bf"
              strokeWidth="2"
              points={rewCurve
                .map((r, i) => {
                  const x = (i / Math.max(1, rewCurve.length - 1)) * 236 + 2;
                  const y = 30 - ((r.avgReward - minRew) / rewSpan) * 26;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </svg>
        </div>
      )}

      {/* Quick Comparison Strip & Lab Bridges */}
      <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2 flex flex-col gap-1.5">
        <div className="font-mono-tab text-[9.5px] uppercase text-[#f5b982]">
          Try in Real Lab
        </div>
        <div className="text-[10.5px] text-[#cbd5e1] leading-snug">
          <strong style={{ color: DRIVER_REGISTRY[activeBrain].color }}>
            {DRIVER_REGISTRY[activeBrain].shortLabel}:
          </strong>{' '}
          {DRIVER_REGISTRY[activeBrain].plainEnglishSummary}{' '}
          <span className="text-[#a7f3d0]">Best at:</span> {DRIVER_REGISTRY[activeBrain].strength}{' '}
          <span className="text-[#fecdd3]">Fails when:</span> {DRIVER_REGISTRY[activeBrain].weakness}
        </div>
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          <Link to="/brains" className="dnf-btn dnf-btn-warm !min-h-[30px] !py-1 !px-2 !text-[10.5px]">
            Open Full Studio <ArrowRight className="w-3 h-3" />
          </Link>
          <Link to="/play" className="dnf-btn !min-h-[30px] !py-1 !px-2 !text-[10.5px]">
            Proving Ground <ArrowRight className="w-3 h-3" />
          </Link>
          <Link to="/clone" className="dnf-btn !min-h-[30px] !py-1 !px-2 !text-[10.5px]">
            Clone Lab <ArrowRight className="w-3 h-3" />
          </Link>
          <Link to="/evolve" className="dnf-btn !min-h-[30px] !py-1 !px-2 !text-[10.5px]">
            Evolution Lab <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {!hasCloneModel && (
        <div className="text-[10.5px] text-[#fde68a]">
          Echo · Behaviour Cloning is LOCKED — record a drive in Clone Lab first.
        </div>
      )}
    </section>
  );
}
