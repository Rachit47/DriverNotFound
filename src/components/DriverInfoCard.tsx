import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { describeRuleDecision } from '../ai/classicalController.ts';
import type { SerializedMlp } from '../ai/behavioralCloning.ts';
import type { NeatGenome } from '../ai/neatEngine.ts';
import type { SerializedPpoCheckpoint } from '../ai/ppoTrainer.ts';
import {
  DRIVER_DISPLAY,
  SHIPPED_EVAL_200,
  SHIPPED_NEAT_ARTIFACT,
  SHIPPED_PPO_ARTIFACT,
  type DriverDisplaySpec,
} from '../ai/shippedDrivers.ts';
import { computeStoppingDistance, computeTtc } from '../core/physics.ts';
import type { PolicyId } from '../core/types.ts';

interface DriverInfoCardProps {
  driverId: Exclude<PolicyId, 'manual'>;
  locked?: boolean;
  lockMessage?: string;
  provenanceOverride?: string;
  /** Optional explicit active model provenance — when provided for custom models, shippedDrivers metadata is NEVER shown. */
  activeSource?: 'builtin' | 'custom' | 'rules';
  activeCloneModel?: SerializedMlp | null;
  activeNeatModel?: NeatGenome | null;
  activePpoModel?: SerializedPpoCheckpoint | null;
  /** Optional live rule readout (shown for Atlas · Rule-Based) */
  gapM?: number;
  speedKmh?: number;
  mu?: number;
}

function ShapeBadge({ shape, color }: { shape: DriverDisplaySpec['shape']; color: string }) {
  if (shape === 'square') return <span className="w-3 h-3 rounded-[2px] shrink-0" style={{ background: color }} aria-hidden="true" />;
  if (shape === 'diamond') return <span className="w-2.5 h-2.5 rotate-45 rounded-[1px] shrink-0" style={{ background: color }} aria-hidden="true" />;
  if (shape === 'circle') return <span className="w-3 h-3 rounded-full shrink-0" style={{ background: color }} aria-hidden="true" />;
  return (
    <span
      className="inline-block w-0 h-0 shrink-0"
      style={{
        borderLeft: '6px solid transparent',
        borderRight: '6px solid transparent',
        borderBottom: `11px solid ${color}`,
      }}
      aria-hidden="true"
    />
  );
}

export interface ResolvedDriverProvenance {
  sourceLabel: 'Rule-Based (No Training Needed)' | 'Built-in Sample' | 'Your Trained Model';
  badgeLine: string;
  howMadeText: string;
}

/**
 * Pure helper resolving honest active-model provenance.
 * Guarantees custom-trained models NEVER leak shippedDrivers.ts metadata
 * (shipped seed, generation, iteration count, or shipped eval score).
 */
export function resolveDriverProvenance(args: {
  driverId: Exclude<PolicyId, 'manual'>;
  locked?: boolean;
  activeSource?: 'builtin' | 'custom' | 'rules';
  activeCloneModel?: SerializedMlp | null;
  activeNeatModel?: NeatGenome | null;
  activePpoModel?: SerializedPpoCheckpoint | null;
}): ResolvedDriverProvenance {
  const { driverId, activeSource, activeCloneModel, activeNeatModel, activePpoModel } = args;

  if (driverId === 'math') {
    const ev = SHIPPED_EVAL_200.drivers.math.native;
    const statsNote = ev
      ? ` · ${SHIPPED_EVAL_200.seedCount} unseen roads: ${ev.finishedCount}/${ev.totalSeeds} finished (${ev.completionRatePct}%, ${ev.crashFreePct}% crash-free)`
      : '';
    return {
      sourceLabel: 'Rule-Based (No Training Needed)',
      badgeLine: `Source: Rule-Based (No Training Needed) · Fixed physics equations & safety checks${statsNote}`,
      howMadeText: ev
        ? `Written rules and physics equations (no AI training needed). ${SHIPPED_EVAL_200.seedCount}-road eval: ${ev.completionRatePct}% completed (${ev.completionCi95.lowPct}–${ev.completionCi95.highPct}% 95% CI), ${ev.crashFreePct}% crash-free.`
        : 'Written rules and physics equations (no AI training needed).',
    };
  }

  const isCustom =
    activeSource === 'custom' ||
    (driverId === 'clone' && Boolean(activeCloneModel)) ||
    (driverId === 'neat' && Boolean(activeNeatModel)) ||
    (driverId === 'rl' && Boolean(activePpoModel));

  if (isCustom) {
    if (driverId === 'clone') {
      const samples =
        typeof activeCloneModel?.samplesTrained === 'number' && activeCloneModel.samplesTrained > 0
          ? `${activeCloneModel.samplesTrained} examples`
          : 'Not recorded for this saved model';
      const loss =
        typeof activeCloneModel?.finalLoss === 'number'
          ? `final loss ${activeCloneModel.finalLoss.toFixed(4)}`
          : 'loss not recorded for this saved model';
      return {
        sourceLabel: 'Your Trained Model',
        badgeLine: `Source: Your Trained Model · Samples: ${samples} · ${loss} · Seed: Not recorded for this saved model`,
        howMadeText: `Trained by you in Clone Lab (${samples}, ${loss}). Seed: Not recorded for this saved model.`,
      };
    }

    if (driverId === 'neat') {
      const gen =
        typeof activeNeatModel?.generation === 'number'
          ? `Gen ${activeNeatModel.generation}`
          : 'Not recorded for this saved model';
      const fitness =
        typeof activeNeatModel?.fitness === 'number'
          ? `fitness ${activeNeatModel.fitness.toFixed(1)}`
          : 'fitness not recorded for this saved model';
      return {
        sourceLabel: 'Your Trained Model',
        badgeLine: `Source: Your Trained Model · ${gen} · ${fitness} · Seed: Not recorded for this saved model`,
        howMadeText: `Evolved by you in Evolution Lab (${gen}, ${fitness}). Seed: Not recorded for this saved model.`,
      };
    }

    // rl (custom PPO)
    const rounds =
      typeof activePpoModel?.iterationsTrained === 'number'
        ? `${activePpoModel.iterationsTrained} rounds`
        : 'Not recorded for this saved model';
    const reward =
      typeof activePpoModel?.lastAvgReward === 'number'
        ? `avg reward ${activePpoModel.lastAvgReward.toFixed(1)}`
        : 'reward not recorded for this saved model';
    return {
      sourceLabel: 'Your Trained Model',
      badgeLine: `Source: Your Trained Model · Training rounds: ${rounds} · ${reward} · Seed: Not recorded for this saved model`,
      howMadeText: `Trained by you in Evolution Lab (${rounds}, ${reward}). Seed: Not recorded for this saved model.`,
    };
  }

  // Built-in Sample (only when NO custom model is active) — reads strictly from shippedEval200.json
  if (driverId === 'neat') {
    const ev = SHIPPED_EVAL_200.drivers.neat.native;
    return {
      sourceLabel: 'Built-in Sample',
      badgeLine: ev
        ? `Source: Built-in Sample · Seed ${SHIPPED_NEAT_ARTIFACT.seed} · ${SHIPPED_NEAT_ARTIFACT.generations} gens · ${SHIPPED_EVAL_200.seedCount} unseen roads: ${ev.finishedCount}/${ev.totalSeeds} finished (${ev.completionRatePct}%, CI ${ev.completionCi95.lowPct}–${ev.completionCi95.highPct}%)`
        : `Source: Built-in Sample · Seed ${SHIPPED_NEAT_ARTIFACT.seed} · ${SHIPPED_NEAT_ARTIFACT.generations} gens`,
      howMadeText: DRIVER_DISPLAY.neat.howMade,
    };
  }

  if (driverId === 'rl') {
    const ev = SHIPPED_EVAL_200.drivers.rl.native;
    if (SHIPPED_PPO_ARTIFACT.shipped && ev) {
      return {
        sourceLabel: 'Built-in Sample',
        badgeLine: `Source: Built-in Sample · Seed ${SHIPPED_PPO_ARTIFACT.seed} · ${SHIPPED_PPO_ARTIFACT.rewardCurve.length} rounds · No shield · ${SHIPPED_EVAL_200.seedCount} unseen roads: ${ev.finishedCount}/${ev.totalSeeds} finished (${ev.completionRatePct}%, CI ${ev.completionCi95.lowPct}–${ev.completionCi95.highPct}%)`,
        howMadeText: DRIVER_DISPLAY.rl.howMade,
      };
    }
    return {
      sourceLabel: 'Built-in Sample',
      badgeLine: `Source: Built-in Sample · Locked (train in Evolution Lab)`,
      howMadeText: DRIVER_DISPLAY.rl.howMade,
    };
  }

  // clone (locked / no custom model)
  return {
    sourceLabel: 'Your Trained Model',
    badgeLine: 'Source: Your Trained Model · Not trained yet — train in Clone Lab',
    howMadeText: DRIVER_DISPLAY.clone.howMade,
  };
}

/**
 * Unified Driver Info Card answering all 6 questions honestly:
 * What is it? Why does it exist? How does it decide? Good at? Fails at? How was it made?
 * For custom-trained models, NEVER shows built-in sample metadata.
 */
export function DriverInfoCard({
  driverId,
  locked = false,
  lockMessage,
  provenanceOverride,
  activeSource,
  activeCloneModel,
  activeNeatModel,
  activePpoModel,
  gapM = 18,
  speedKmh = 54,
  mu = 0.85,
}: DriverInfoCardProps) {
  const spec = DRIVER_DISPLAY[driverId];
  const isRule = driverId === 'math';
  const vMs = speedKmh / 3.6;
  const stopDist = computeStoppingDistance(vMs, mu, 0.14);
  const ttc = computeTtc(gapM, vMs);
  const rule = isRule
    ? describeRuleDecision({
        gapM,
        stopDistM: stopDist.total,
        ttcSec: ttc,
        closingMs: vMs,
        laneShift: false,
        chosenLane: 0,
        hasOcclusion: false,
        lowGrip: mu <= 0.45,
      })
    : null;
  const isBrake = rule?.action === 'BRAKE';
  const isCaution = rule?.action === 'YIELD' || rule?.action === 'SLOW';

  const provenance = resolveDriverProvenance({
    driverId,
    locked,
    activeSource,
    activeCloneModel,
    activeNeatModel,
    activePpoModel,
  });

  const isCustomActive = provenance.sourceLabel === 'Your Trained Model' && !locked;

  return (
    <div
      className="dnf-rule-card rounded-[10px] border-2 bg-[#101822] text-[#f2f4f8] p-4 flex flex-col gap-3"
      style={{ borderColor: locked ? 'rgba(245,158,11,0.65)' : `${spec.color}99` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShapeBadge shape={spec.shape} color={spec.color} />
          <span className="font-display font-bold text-[17px]">
            {isRule ? `${spec.pairedLabel} Unlocked` : spec.pairedLabel}
          </span>
        </div>
        <span
          className={`font-mono-tab text-[12px] px-2 py-0.5 rounded-[4px] border inline-flex items-center gap-1 ${
            locked
              ? 'bg-[#2b1f08] border-[#f59e0b] text-[#fef3c7]'
              : 'bg-[#0c6b45] border-[#f4f7f5] text-[#ffffff]'
          }`}
        >
          {locked ? <Lock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
          {locked ? 'LOCKED · Train me' : provenance.sourceLabel}
        </span>
      </div>

      {/* Live rule readout for Atlas; honest lock banner when locked; real active-model provenance strip */}
      {locked ? (
        <div className="rounded-[6px] border border-[#f59e0b] bg-[#2b1f08] text-[#fef3c7] p-3 text-[13.5px] flex items-start gap-2">
          <Lock className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" />
          <div>
            <div className="font-mono-tab text-[12px] font-bold uppercase mb-0.5">LOCKED — Not trained yet</div>
            <div>{lockMessage ?? provenance.howMadeText}</div>
          </div>
        </div>
      ) : isRule && rule ? (
        <div
          className={`rounded-[6px] border p-3 text-[14px] flex items-start gap-2 ${
            isBrake
              ? 'bg-[#2a0c14] border-[#f43f5e] text-[#ffe4e6]'
              : isCaution
                ? 'bg-[#2b1f08] border-[#f59e0b] text-[#fef3c7]'
                : 'bg-[#09241a] border-[#34d399] text-[#d1fae5]'
          }`}
        >
          {isBrake || isCaution ? (
            <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${isBrake ? 'text-[#f43f5e]' : 'text-[#f59e0b]'}`} />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-mono-tab text-[12px] font-bold uppercase mb-0.5">
              {isBrake ? 'DANGER · BRAKE RULE FIRED' : isCaution ? 'CAUTION · SLOW RULE FIRED' : 'SAFE · CRUISE RULE FIRED'}
            </div>
            <div>{rule.label}</div>
          </div>
        </div>
      ) : driverId === 'neat' || driverId === 'rl' || driverId === 'clone' ? (
        <div
          className="rounded-[6px] border p-2.5 text-[12px] font-mono-tab"
          style={{
            borderColor: isCustomActive ? 'rgba(52,211,153,0.55)' : `${spec.color}88`,
            background: isCustomActive ? '#09241a' : '#121822',
            color: isCustomActive ? '#d1fae5' : '#dbe6f5',
          }}
        >
          {provenance.badgeLine}
        </div>
      ) : null}

      <div className="grid sm:grid-cols-2 gap-2.5 text-[13.5px] leading-snug text-[#dbe6f5]">
        <div><strong className="text-[#f2f4f8]">What is it?</strong> {spec.whatIsIt}</div>
        <div><strong className="text-[#f2f4f8]">Why does it exist?</strong> {spec.whyItExists}</div>
        <div><strong className="text-[#f2f4f8]">How does it decide?</strong> {spec.howItDecides}</div>
        <div><strong className="text-[#f2f4f8]">Good at?</strong> {spec.goodAt}</div>
        <div><strong className="text-[#f2f4f8]">Fails at?</strong> {spec.failsAt}</div>
        <div className="flex items-start gap-1.5">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: spec.color }} />
          <span><strong className="text-[#f2f4f8]">How was it made?</strong> {provenanceOverride ?? provenance.howMadeText}</span>
        </div>
      </div>

      {driverId === 'rl' && !isCustomActive && !SHIPPED_PPO_ARTIFACT.shipped && locked && (
        <div className="text-[12px] text-[#cbd5e1] border-t border-white/10 pt-2">
          Built-in check: {SHIPPED_PPO_ARTIFACT.rewardCurve.length} PPO rounds improved reward from{' '}
          {SHIPPED_PPO_ARTIFACT.rewardCurve[0]?.avgReward} to{' '}
          {SHIPPED_PPO_ARTIFACT.rewardCurve[SHIPPED_PPO_ARTIFACT.rewardCurve.length - 1]?.avgReward},
          but it did not clear the unseen-road bar ({SHIPPED_PPO_ARTIFACT.passBar.minCompletionRatePct}%).
        </div>
      )}
    </div>
  );
}
