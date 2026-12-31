import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { describeRuleDecision } from '../ai/classicalController.ts';
import {
  DRIVER_DISPLAY,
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
  /** Optional live rule readout (shown for Rule Driver) */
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

/**
 * Unified §5 Driver Info Card answering all 6 questions:
 * What is it? Why does it exist? How does it decide? Good at? Fails at? How was it made?
 * For neural drivers, never claims reasons — only which inputs changed output most.
 */
export function DriverInfoCard({
  driverId,
  locked = false,
  lockMessage,
  provenanceOverride,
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

  return (
    <div
      className="dnf-rule-card rounded-[10px] border-2 bg-[#101822] text-[#f2f4f8] p-4 flex flex-col gap-3"
      style={{ borderColor: locked ? 'rgba(245,158,11,0.65)' : `${spec.color}99` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShapeBadge shape={spec.shape} color={spec.color} />
          <span className="font-display font-bold text-[17px]">
            {isRule ? 'Rule Driver Unlocked' : spec.name}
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
          {locked ? 'LOCKED · Train me' : `${spec.order} of 4 drivers · ${spec.isNeural ? 'Neural net' : 'Written rules'}`}
        </span>
      </div>

      {/* Live rule readout for Rule Driver; honest lock banner when locked */}
      {locked ? (
        <div className="rounded-[6px] border border-[#f59e0b] bg-[#2b1f08] text-[#fef3c7] p-3 text-[13.5px] flex items-start gap-2">
          <Lock className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" />
          <div>
            <div className="font-mono-tab text-[12px] font-bold uppercase mb-0.5">LOCKED — Not trained yet</div>
            <div>{lockMessage ?? spec.howMade}</div>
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
      ) : driverId === 'neat' ? (
        <div className="rounded-[6px] border border-[#a78bfa]/55 bg-[#17122b] text-[#ede9fe] p-2.5 text-[12.5px] font-mono-tab">
          Seed {SHIPPED_NEAT_ARTIFACT.seed} · {SHIPPED_NEAT_ARTIFACT.generations} gens · Unseen roads:{' '}
          {SHIPPED_NEAT_ARTIFACT.evalSummary.finished}/{SHIPPED_NEAT_ARTIFACT.evalSummary.episodes} finished (
          {SHIPPED_NEAT_ARTIFACT.evalSummary.completionRatePct}%)
        </div>
      ) : driverId === 'rl' && SHIPPED_PPO_ARTIFACT.shipped ? (
        <div className="rounded-[6px] border border-[#2dd4bf]/55 bg-[#0a2324] text-[#ccfbf1] p-2.5 text-[12.5px] font-mono-tab">
          Seed {SHIPPED_PPO_ARTIFACT.seed} · 160 iters · No shield · Unseen roads:{' '}
          {Math.round((SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct / 100) * SHIPPED_PPO_ARTIFACT.evalSummary.episodes)}/
          {SHIPPED_PPO_ARTIFACT.evalSummary.episodes} finished ({SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct}%)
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
          <span><strong className="text-[#f2f4f8]">How was it made?</strong> {provenanceOverride ?? spec.howMade}</span>
        </div>
      </div>

      {driverId === 'rl' && !SHIPPED_PPO_ARTIFACT.shipped && locked && (
        <div className="text-[12px] text-[#cbd5e1] border-t border-white/10 pt-2">
          Offline check: {SHIPPED_PPO_ARTIFACT.rewardCurve.length} PPO rounds improved reward from{' '}
          {SHIPPED_PPO_ARTIFACT.rewardCurve[0]?.avgReward} to{' '}
          {SHIPPED_PPO_ARTIFACT.rewardCurve[SHIPPED_PPO_ARTIFACT.rewardCurve.length - 1]?.avgReward},
          but raw unseen completion was {SHIPPED_PPO_ARTIFACT.evalSummary.completionRatePct}% (bar:{' '}
          {SHIPPED_PPO_ARTIFACT.passBar.minCompletionRatePct}%).
        </div>
      )}
    </div>
  );
}
