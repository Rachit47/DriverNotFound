import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  diffDecisionRecords,
  findKeyEventIndices,
  type DecisionPipelineRecord,
} from '../core/decisionRecorder.ts';

interface Props {
  record: DecisionPipelineRecord | null;
  records?: DecisionPipelineRecord[];
}

/**
 * Interactive 8-Stage Visual Autonomy Debugger Timeline.
 * Reuses real DecisionRecorder frames — never invents missing fields.
 */
export function DecisionRecorderPanel({ record, records }: Props) {
  const timeline = useMemo(() => {
    if (records && records.length > 0) return records;
    return record ? [record] : [];
  }, [record, records]);

  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [techOpen, setTechOpen] = useState(false);

  const activeIdx =
    pinnedIdx !== null ? Math.min(Math.max(0, pinnedIdx), Math.max(0, timeline.length - 1)) : Math.max(0, timeline.length - 1);
  const current = timeline[activeIdx] ?? null;
  const previous = activeIdx > 0 ? timeline[activeIdx - 1] ?? null : null;
  const keyEvents = useMemo(() => findKeyEventIndices(timeline), [timeline]);
  const diff = useMemo(() => diffDecisionRecords(previous, current), [previous, current]);

  useEffect(() => {
    if (!replaying || timeline.length <= 1) return;
    const ms = slowMo ? 320 : 90;
    const id = window.setInterval(() => {
      setPinnedIdx((prev) => {
        const cur = prev ?? 0;
        if (cur >= timeline.length - 1) {
          setReplaying(false);
          return timeline.length - 1;
        }
        return cur + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [replaying, slowMo, timeline.length]);

  if (!current) {
    return (
      <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-3 text-[12px] text-[#8e9cb2]">
        Run the simulation to step through the recorded 8-stage decision timeline.
      </div>
    );
  }

  const minRay = current.rawRaysM.length > 0 ? Math.min(...current.rawRaysM) : null;
  const notRecorded = 'Not recorded for this step';

  const stages = [
    {
      key: 'sensor',
      title: '1. Sensor Readings',
      value: minRay !== null ? `Nearest beam ${minRay.toFixed(1)} m (${current.perceptionMode})` : notRecorded,
      changed: false,
      color: '#38bdf8',
    },
    {
      key: 'detect',
      title: '2. Object Detections',
      value: `Camera ${current.cameraCount} · Laser ${current.lidarCount} · Radar ${current.radarCount}`,
      changed: false,
      color: '#34d399',
    },
    {
      key: 'tracks',
      title: '3. Fused World Model',
      value: `${current.fusedTracks} tracked objects (±${current.meanUncertaintyM.toFixed(2)} m)${current.occludedTracks > 0 ? ` · ${current.occludedTracks} hidden` : ''}`,
      changed: diff.changedKeys.includes('tracks'),
      color: '#34d399',
    },
    {
      key: 'ttc',
      title: '4. Decision Inputs',
      value: `Safe gap ${current.frontTtc > 30 ? '∞' : `${current.frontTtc.toFixed(2)} s`} · Grip ${current.mu.toFixed(2)}${current.slipping ? ' (slipping)' : ''}`,
      changed: diff.changedKeys.includes('ttc'),
      color: current.frontTtc < 1.2 ? '#f43f5e' : current.frontTtc < 2.4 ? '#f59e0b' : '#34d399',
    },
    {
      key: 'state',
      title: '5. Planner Output',
      value: current.plannerChoice ? `${current.plannerChoice} → ${current.stateLabel}` : `${current.policy.toUpperCase()} → ${current.stateLabel}`,
      changed: diff.changedKeys.includes('state'),
      color: '#a78bfa',
    },
    {
      key: 'steer',
      title: '6. Controller Output',
      value: current.controllerCommand ?? `Steer ${current.steerDeg.toFixed(1)}° (full command not recorded for this step)`,
      changed: diff.changedKeys.includes('steer'),
      color: '#7dd3fc',
    },
    {
      key: 'shield',
      title: '7. Safety Shield Check',
      value: current.shieldOverridden ? 'OVERRIDDEN — Emergency Brake Active!' : 'Passed (no override)',
      changed: diff.changedKeys.includes('shield'),
      color: current.shieldOverridden ? '#f59e0b' : '#34d399',
    },
    {
      key: 'speed',
      title: '8. Final Vehicle Action',
      value: `${current.speedKmh.toFixed(0)} km/h · Wheel ${current.steerDeg.toFixed(1)}° · Dist ${current.distanceM.toFixed(1)} m`,
      changed: diff.changedKeys.includes('speed'),
      color: '#d98a4a',
    },
  ];

  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px] p-3 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-mono-tab text-[10px] uppercase text-[#d98a4a] font-bold flex items-center gap-1.5">
          {current.shieldOverridden ? (
            <ShieldAlert className="w-3.5 h-3.5 text-[#f59e0b]" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-[#34d399]" />
          )}
          Visual Debugger · t={current.timeSec.toFixed(2)}s ({activeIdx + 1}/{timeline.length})
        </span>
        {pinnedIdx !== null && (
          <button
            type="button"
            onClick={() => {
              setReplaying(false);
              setPinnedIdx(null);
            }}
            className="px-2 py-0.5 rounded-[4px] bg-[#34d399]/18 border border-[#34d399]/45 text-[#6ee7b7] font-mono-tab text-[9.5px] cursor-pointer"
          >
            Jump Live
          </button>
        )}
      </div>

      {/* Interactive Scrubber & Step Controls */}
      {timeline.length > 1 && (
        <div className="flex flex-col gap-1.5">
          <input
            type="range"
            className="dnf-dial"
            aria-label="Decision timeline scrubber"
            min={0}
            max={timeline.length - 1}
            value={activeIdx}
            onChange={(e) => {
              setReplaying(false);
              setPinnedIdx(Number(e.target.value));
            }}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setReplaying(false);
                setPinnedIdx(Math.max(0, activeIdx - 1));
              }}
              disabled={activeIdx <= 0}
              className="dnf-btn !min-h-[32px] !py-1 !px-2 !text-[11px]"
              aria-label="Step backward"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!replaying && activeIdx >= timeline.length - 1) setPinnedIdx(0);
                setReplaying((r) => !r);
              }}
              className="dnf-btn dnf-btn-cyan !min-h-[32px] !py-1 !px-2.5 !text-[11px]"
              aria-label={replaying ? 'Pause timeline replay' : 'Play timeline replay'}
            >
              {replaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{replaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReplaying(false);
                setPinnedIdx(Math.min(timeline.length - 1, activeIdx + 1));
              }}
              disabled={activeIdx >= timeline.length - 1}
              className="dnf-btn !min-h-[32px] !py-1 !px-2 !text-[11px]"
              aria-label="Step forward"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSlowMo((s) => !s)}
              className={`dnf-btn !min-h-[32px] !py-1 !px-2 !text-[10.5px] ${slowMo ? 'dnf-btn-amber' : ''}`}
            >
              {slowMo ? '0.25× Slow' : '1× Speed'}
            </button>
          </div>
          {keyEvents.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {keyEvents.slice(0, 6).map((ev) => (
                <button
                  key={`${ev.kind}-${ev.index}`}
                  type="button"
                  onClick={() => {
                    setReplaying(false);
                    setPinnedIdx(ev.index);
                  }}
                  className={`px-2 py-0.5 rounded-[4px] border font-mono-tab text-[9.5px] cursor-pointer ${
                    ev.kind === 'crash'
                      ? 'bg-[#f43f5e]/15 border-[#f43f5e]/45 text-[#fda4af]'
                      : ev.kind === 'shield'
                        ? 'bg-[#f59e0b]/15 border-[#f59e0b]/45 text-[#fcd34d]'
                        : ev.kind === 'near-miss'
                          ? 'bg-[#d98a4a]/15 border-[#d98a4a]/45 text-[#f5b982]'
                          : 'bg-[#38bdf8]/15 border-[#38bdf8]/45 text-[#7dd3fc]'
                  }`}
                >
                  {ev.label} ({ev.timeSec.toFixed(1)}s)
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 1-Line Plain-English Change Summary */}
      <div className="text-[11.5px] text-[#e6edf7] bg-[#121822] border-l-2 border-[#38bdf8] rounded-r-[4px] px-2.5 py-1.5 leading-snug">
        <strong className="text-[#7dd3fc]">What changed:</strong> {diff.summary}
      </div>

      {/* 8-Stage Decision Pipeline */}
      <div className="flex flex-col gap-1">
        {stages.map((st) => (
          <div
            key={st.title}
            className={`px-2.5 py-1.5 rounded-[4px] border text-[11px] leading-snug ${
              st.key === 'shield' && current.shieldOverridden
                ? 'bg-[#f59e0b]/14 border-[#f59e0b]/55'
                : st.changed
                  ? 'bg-[#172133] border-[#38bdf8]/45'
                  : 'bg-[#121822]/75 border-[rgba(180,194,214,0.1)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold" style={{ color: st.color }}>{st.title}</span>
              {st.changed && (
                <span className="font-mono-tab text-[9px] uppercase text-[#7dd3fc]">Changed</span>
              )}
            </div>
            <div className="text-[#dbe6f5] mt-0.5 break-words">{st.value}</div>
          </div>
        ))}
      </div>

      {/* Expandable Technical Values */}
      <div className="border border-[rgba(180,194,214,0.12)] rounded-[4px] overflow-hidden">
        <button
          type="button"
          onClick={() => setTechOpen((v) => !v)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 bg-[#121822]/60 border-0 font-mono-tab text-[10px] text-[#b6c2d4] cursor-pointer"
          aria-expanded={techOpen}
        >
          <span>Technical Values</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${techOpen ? 'rotate-180' : ''}`} />
        </button>
        {techOpen && (
          <div className="px-2.5 py-2 font-mono-tab text-[10px] text-[#b6c2d4] flex flex-col gap-1 border-t border-[rgba(180,194,214,0.08)]">
            <div>Tick: {current.tick} · Policy: {current.policy}</div>
            <div>a_long: {current.aLong.toFixed(2)} m/s² · a_lat: {current.aLat.toFixed(2)} m/s² · jerk: {current.jerk.toFixed(2)} m/s³</div>
            <div>Beams (m): [{current.rawRaysM.map((r) => r.toFixed(0)).join(', ')}]</div>
            <div>Camera Blinded: {current.cameraBlinded ? 'YES' : 'NO'} · Reason: {current.reason}</div>
          </div>
        )}
      </div>
    </div>
  );
}
