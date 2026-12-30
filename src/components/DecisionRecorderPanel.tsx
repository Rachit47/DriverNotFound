import { useState } from 'react';
import { ChevronDown, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { DecisionPipelineRecord } from '../core/decisionRecorder.ts';

interface Props {
  record: DecisionPipelineRecord | null;
}

/**
 * Expandable 7-stage Autonomy Decision Recorder chain showing real live
 * pipeline values from raw sensors through TTC shield override and motion.
 */
export function DecisionRecorderPanel({ record }: Props) {
  const [engView, setEngView] = useState(false);
  const [openStep, setOpenStep] = useState<number | null>(3);

  if (!record) {
    return (
      <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-3 text-[12px] text-[#8e9cb2]">
        Run the simulation to inspect the live 7-stage decision pipeline.
      </div>
    );
  }

  const minRay = Math.min(...record.rawRaysM);
  const steps = [
    {
      title: '1. Raw Sensor Inputs',
      summary: `Nearest ray ${minRay.toFixed(1)} m · Mode: ${record.perceptionMode}`,
      detail: engView
        ? `Rays (m): [${record.rawRaysM.map((r) => r.toFixed(0)).join(', ')}] · Camera blinded: ${record.cameraBlinded ? 'YES' : 'NO'}`
        : record.cameraBlinded
          ? 'Camera is degraded by fog/glare; LiDAR and Radar are carrying perception.'
          : `9 forward sensor rays scanned cleanly with closest echo at ${minRay.toFixed(1)} m.`,
      color: '#38bdf8',
    },
    {
      title: '2. Object Detections',
      summary: `Cam ${record.cameraCount} · LiDAR ${record.lidarCount} · Radar ${record.radarCount}`,
      detail: engView
        ? `Multi-modal detections passed to Kalman2D association gate.`
        : `Spotted traffic using ${record.cameraCount} camera, ${record.lidarCount} laser, and ${record.radarCount} radar hits.`,
      color: '#34d399',
    },
    {
      title: '3. Kalman World Model',
      summary: `${record.fusedTracks} tracks (±${record.meanUncertaintyM.toFixed(2)} m)`,
      detail: engView
        ? `Occluded/coasting tracks: ${record.occludedTracks} · Mean std: ${record.meanUncertaintyM.toFixed(2)} m.`
        : `Tracking ${record.fusedTracks} vehicles smoothly${record.occludedTracks > 0 ? ` (${record.occludedTracks} temporarily hidden behind tall vehicles)` : ''}.`,
      color: '#34d399',
    },
    {
      title: '4. Risk / Min TTC',
      summary: `TTC ${record.frontTtc > 30 ? '∞' : `${record.frontTtc.toFixed(2)} s`} · μ = ${record.mu.toFixed(2)}`,
      detail: engView
        ? `Slipping: ${record.slipping ? 'TRUE' : 'FALSE'} · Grip μ = ${record.mu.toFixed(2)}.`
        : record.frontTtc < 1.2
          ? 'Critical closing margin! Braking urgency is high.'
          : record.slipping
            ? 'Tyres briefly exceeded the wet grip circle.'
            : 'Comfortable stopping margin ahead.',
      color: record.frontTtc < 1.2 ? '#f43f5e' : record.frontTtc < 2.4 ? '#f59e0b' : '#34d399',
    },
    {
      title: '5. Policy Command',
      summary: `${record.policy.toUpperCase()} · ${record.stateLabel}`,
      detail: record.reason,
      color: '#a78bfa',
    },
    {
      title: '6. TTC Safety Shield',
      summary: record.shieldOverridden ? 'OVERRIDDEN!' : 'Passed',
      detail: record.shieldOverridden
        ? 'Deterministic TTC guardrail stepped in to force protective braking.'
        : 'Policy command cleared deterministic TTC safety limits.',
      color: record.shieldOverridden ? '#f59e0b' : '#34d399',
    },
    {
      title: '7. Motion Output',
      summary: `${record.speedKmh.toFixed(0)} km/h · ${record.steerDeg.toFixed(1)}°`,
      detail: engView
        ? `a_long=${record.aLong.toFixed(2)} m/s² · a_lat=${record.aLat.toFixed(2)} m/s² · jerk=${record.jerk.toFixed(2)} m/s³ · s=${record.distanceM.toFixed(1)} m`
        : `Rolling at ${record.speedKmh.toFixed(0)} km/h with wheel angle ${record.steerDeg.toFixed(1)}° and smoothness ${Math.abs(record.jerk).toFixed(1)} m/s³.`,
      color: '#d98a4a',
    },
  ];

  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px] p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tab text-[10px] uppercase text-[#d98a4a] font-bold flex items-center gap-1.5">
          {record.shieldOverridden ? (
            <ShieldAlert className="w-3.5 h-3.5 text-[#f59e0b]" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-[#34d399]" />
          )}
          Decision Chain · t={record.timeSec.toFixed(1)}s
        </span>
        <button
          type="button"
          onClick={() => setEngView((v) => !v)}
          className="px-2 py-0.5 rounded-[4px] bg-[#121822] border border-[rgba(180,194,214,0.22)] font-mono-tab text-[9.5px] text-[#b6c2d4] cursor-pointer"
        >
          {engView ? 'Eng Math' : 'Plain'}
        </button>
      </div>

      <div className="flex flex-col gap-1">
        {steps.map((st, idx) => {
          const isOpen = openStep === idx;
          return (
            <div key={st.title} className="border border-[rgba(180,194,214,0.12)] rounded-[4px] bg-[#121822]/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenStep(isOpen ? null : idx)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 bg-transparent border-0 text-left cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold block truncate" style={{ color: st.color }}>
                    {st.title}
                  </span>
                  <span className="font-mono-tab text-[10px] text-[#dbe6f5] block truncate">
                    {st.summary}
                  </span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-[#8e9cb2] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="px-2.5 pb-2 text-[11px] text-[#b6c2d4] leading-snug border-t border-[rgba(180,194,214,0.08)] pt-1.5">
                  {st.detail}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
