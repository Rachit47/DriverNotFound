import { Pause, Play, SkipForward, Gauge } from 'lucide-react';
import { DRIVER_DISPLAY, SHIPPED_NEAT_ARTIFACT, SHIPPED_PPO_ARTIFACT } from '../ai/shippedDrivers.ts';
import type { VehicleState } from '../core/types.ts';

interface ThinkingViewProps {
  ego: VehicleState | null;
  playing: boolean;
  slowMo: boolean;
  onTogglePlay: () => void;
  onStepOne: () => void;
  onToggleSlowMo: () => void;
  hasCloneModel: boolean;
  hasPpoModel: boolean;
  neatGenHistory?: Array<{ gen: number; bestFitness: number }>;
  ppoRewardCurve?: Array<{ iteration: number; avgReward: number }>;
}

const INPUT_NAMES = ['Far L ray', 'Near L ray', 'Center ray', 'Near R ray', 'Far R ray', 'Speed', 'Lane offset', 'Heading', 'Road grip'];

/**
 * §15 Watching Algorithms Think — synced frame-by-frame See → Decide → Act panel.
 * Draws ONLY real internal values (never invented reasons).
 * Hidden in manual mode.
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
  neatGenHistory,
  ppoRewardCurve,
}: ThinkingViewProps) {
  if (!ego || ego.policy === 'manual') return null;

  const spec = DRIVER_DISPLAY[ego.policy];
  const saliency = ego.saliency ?? [];
  const topInputs = saliency
    .map((weight, i) => ({ name: INPUT_NAMES[i] ?? `In ${i}`, weight }))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 3);

  const hist = neatGenHistory ?? SHIPPED_NEAT_ARTIFACT.generationHistory;
  const maxFit = Math.max(1, ...hist.map((h) => h.bestFitness));
  const minFit = Math.min(0, ...hist.map((h) => h.bestFitness));
  const fitSpan = Math.max(1, maxFit - minFit);

  const rewCurve = ppoRewardCurve ?? SHIPPED_PPO_ARTIFACT.rewardCurve;
  const maxRew = Math.max(0, ...rewCurve.map((r) => r.avgReward));
  const minRew = Math.min(-1, ...rewCurve.map((r) => r.avgReward));
  const rewSpan = Math.max(1, maxRew - minRew);

  const activeRule =
    ego.shieldActive || ego.frontTtc < 1.4
      ? 'brake'
      : ego.stateLabel?.includes('DODGE') || ego.stateLabel?.includes('SHIFT')
        ? 'dodge'
        : ego.mu < 0.48
          ? 'wet'
          : 'cruise';

  return (
    <section
      className="rounded-[8px] border border-[rgba(180,194,214,0.22)] bg-[#0b1118] text-[#f2f4f8] p-3 flex flex-col gap-2.5"
      aria-label="Thinking view"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-[2px] shrink-0" style={{ background: spec.color }} aria-hidden="true" />
          <span className="font-mono-tab text-[12px] font-bold uppercase truncate">
            Thinking View · {spec.name}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="px-2 py-1 min-h-[36px] rounded-[5px] border border-[rgba(180,194,214,0.28)] bg-[#121822] text-[12px] text-[#f2f4f8] inline-flex items-center gap-1 cursor-pointer"
            aria-label={playing ? 'Pause simulation' : 'Resume simulation'}
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={onStepOne}
            className="px-2 py-1 min-h-[36px] rounded-[5px] border border-[rgba(180,194,214,0.28)] bg-[#121822] text-[12px] text-[#f2f4f8] inline-flex items-center gap-1 cursor-pointer"
            aria-label="Step one frame"
          >
            <SkipForward className="w-3.5 h-3.5" /> +1
          </button>
          <button
            type="button"
            onClick={onToggleSlowMo}
            className={`px-2 py-1 min-h-[36px] rounded-[5px] border text-[12px] inline-flex items-center gap-1 cursor-pointer ${
              slowMo
                ? 'bg-[#0c6b45] border-[#f4f7f5] text-[#ffffff]'
                : 'border-[rgba(180,194,214,0.28)] bg-[#121822] text-[#f2f4f8]'
            }`}
            aria-label="Toggle quarter speed"
          >
            <Gauge className="w-3.5 h-3.5" /> 0.25x
          </button>
        </div>
      </div>

      {/* See -> Decide -> Act 3-column strip */}
      <div className="grid sm:grid-cols-3 gap-2 text-[12.5px]">
        <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2.5">
          <div className="font-mono-tab text-[12px] font-bold text-[#7dd3fc] uppercase mb-1">1. See</div>
          <div className="font-mono-tab text-[12px] text-[#dbe6f5]">
            Speed {(ego.v * 3.6).toFixed(0)} km/h · TTC {Number.isFinite(ego.frontTtc) && ego.frontTtc < 90 ? `${ego.frontTtc.toFixed(1)} s` : 'clear'} · Grip {ego.mu.toFixed(2)}
          </div>
        </div>

        <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2.5">
          <div className="font-mono-tab text-[12px] font-bold text-[#c4b5fd] uppercase mb-1">2. Decide</div>
          {ego.policy === 'math' ? (
            <ul className="m-0 p-0 list-none flex flex-col gap-0.5 text-[12px]">
              <li className={activeRule === 'brake' ? 'text-[#fda4af] font-bold' : 'text-[#8e9cb2]'}>
                {activeRule === 'brake' ? '▸ ' : '· '}TTC &lt; 1.4 s → Brake
              </li>
              <li className={activeRule === 'dodge' ? 'text-[#fcd34d] font-bold' : 'text-[#8e9cb2]'}>
                {activeRule === 'dodge' ? '▸ ' : '· '}Gap tight → Shift lane
              </li>
              <li className={activeRule === 'wet' ? 'text-[#7dd3fc] font-bold' : 'text-[#8e9cb2]'}>
                {activeRule === 'wet' ? '▸ ' : '· '}Wet grip → Slow down
              </li>
              <li className={activeRule === 'cruise' ? 'text-[#6ee7b7] font-bold' : 'text-[#8e9cb2]'}>
                {activeRule === 'cruise' ? '▸ ' : '· '}Road clear → Cruise
              </li>
            </ul>
          ) : (
            <div className="text-[12px] text-[#dbe6f5]">
              <div className="text-[#b6c2d4] mb-1">These inputs changed its output most:</div>
              {topInputs.length > 0 ? (
                <div className="flex flex-col gap-0.5 font-mono-tab">
                  {topInputs.map((inp) => (
                    <span key={inp.name}>
                      {inp.name}: {(inp.weight * 100).toFixed(0)}%
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-[#8e9cb2]">Waiting for live step…</span>
              )}
            </div>
          )}
        </div>

        <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2.5">
          <div className="font-mono-tab text-[12px] font-bold text-[#6ee7b7] uppercase mb-1">3. Act</div>
          <div className="font-mono-tab text-[12px] text-[#dbe6f5]">
            Steer {(ego.delta * 57.3).toFixed(1)}° · Pedal {ego.throttle >= 0 ? `+${(ego.throttle * 100).toFixed(0)}%` : `${(ego.throttle * 100).toFixed(0)}%`}
          </div>
          <div className="text-[12px] text-[#b6c2d4] mt-0.5 truncate">{ego.stateLabel}</div>
        </div>
      </div>

      {/* Real provenance sparkline per neural driver */}
      {ego.policy === 'neat' && hist.length > 1 && (
        <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2.5 flex flex-col gap-1">
          <div className="flex justify-between text-[12px] font-mono-tab text-[#c4b5fd]">
            <span>Evolved fitness per generation</span>
            <span>Gen {hist[hist.length - 1].gen} · seed {SHIPPED_NEAT_ARTIFACT.seed}</span>
          </div>
          <svg viewBox="0 0 240 42" className="w-full h-[42px]" aria-label="NEAT best fitness per generation">
            <polyline
              fill="none"
              stroke="#a78bfa"
              strokeWidth="2"
              points={hist
                .map((h, i) => {
                  const x = (i / Math.max(1, hist.length - 1)) * 236 + 2;
                  const y = 38 - ((h.bestFitness - minFit) / fitSpan) * 34;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </svg>
        </div>
      )}

      {ego.policy === 'rl' && (
        <div className="rounded-[6px] border border-white/10 bg-[#070b10] p-2.5 flex flex-col gap-1">
          <div className="flex justify-between text-[12px] font-mono-tab text-[#5eead4]">
            <span>Reward curve {hasPpoModel ? '(your PPO)' : '(offline check — LOCKED)'}</span>
            <span>{rewCurve.length} rounds</span>
          </div>
          <svg viewBox="0 0 240 42" className="w-full h-[42px]" aria-label="PPO reward curve over training">
            <polyline
              fill="none"
              stroke="#2dd4bf"
              strokeWidth="2"
              points={rewCurve
                .map((r, i) => {
                  const x = (i / Math.max(1, rewCurve.length - 1)) * 236 + 2;
                  const y = 38 - ((r.avgReward - minRew) / rewSpan) * 34;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </svg>
        </div>
      )}

      {ego.policy === 'clone' && !hasCloneModel && (
        <div className="text-[12px] text-[#fde68a]">Copy Driver is LOCKED — record a drive in Clone Lab first.</div>
      )}
    </section>
  );
}
