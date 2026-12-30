import { useState } from 'react';

interface DiagramProps {
  diagramId: string;
  params: Record<string, number>;
}

/** Authoritative list of every bespoke diagram ID implemented in ConceptDiagram. */
export const IMPLEMENTED_DIAGRAM_IDS = [
  'relative-frames',
  'chai-calculus',
  'stopping-carpet',
  'bicycle-icr',
  'friction-circle',
  'occlusion-cone',
  'kalman-merge',
  'quadtree-split',
  'frenet-unroll',
  'neuron-fold',
  'blame-flow',
  'overfit-u',
  'dagger-loop',
  'neat-split',
  'ppo-clip',
  'sotif-board',
  'odd-diamond',
  'pid-osc',
  'lookahead-steer',
  'log-odds-grid',
  'particle-cloud',
  'mahalanobis-gate',
  'idm-wave',
  'mobil-courtesy',
  'fsm-abort',
  'astar-heap',
  'safety-shield',
] as const;

/**
 * Animated publication-grade SVG concept diagrams across Modules 1–5.
 * Gives every lesson clean visual intuition outside the live physics canvas.
 */
export function ConceptDiagram({ diagramId, params }: DiagramProps) {
  switch (diagramId) {
    case 'relative-frames':
      return <RelativeFramesDiagram params={params} />;
    case 'chai-calculus':
      return <ChaiCalculusDiagram params={params} />;
    case 'stopping-carpet':
      return <StoppingCarpetDiagram params={params} />;
    case 'bicycle-icr':
      return <BicycleIcrDiagram params={params} />;
    case 'friction-circle':
      return <FrictionCircleDiagram params={params} />;
    case 'occlusion-cone':
      return <OcclusionConeDiagram params={params} />;
    case 'kalman-merge':
      return <KalmanMergeDiagram params={params} />;
    case 'quadtree-split':
      return <QuadtreeSplitDiagram />;
    case 'frenet-unroll':
      return <FrenetUnrollDiagram params={params} />;
    case 'neuron-fold':
      return <NeuronFoldDiagram />;
    case 'blame-flow':
      return <BlameFlowDiagram />;
    case 'overfit-u':
      return <OverfitUDiagram />;
    case 'dagger-loop':
      return <DaggerLoopDiagram />;
    case 'neat-split':
      return <NeatSplitDiagram />;
    case 'ppo-clip':
      return <PpoClipDiagram />;
    case 'sotif-board':
      return <SotifBoardDiagram />;
    case 'odd-diamond':
      return <OddDiamondDiagram />;
    case 'pid-osc':
      return <PidOscDiagram params={params} />;
    case 'lookahead-steer':
      return <LookaheadSteerDiagram params={params} />;
    case 'log-odds-grid':
      return <LogOddsGridDiagram />;
    case 'particle-cloud':
      return <ParticleCloudDiagram />;
    case 'mahalanobis-gate':
      return <MahalanobisGateDiagram />;
    case 'idm-wave':
      return <IdmWaveDiagram />;
    case 'mobil-courtesy':
      return <MobilCourtesyDiagram params={params} />;
    case 'fsm-abort':
      return <FsmAbortDiagram params={params} />;
    case 'astar-heap':
      return <AstarHeapDiagram />;
    case 'safety-shield':
      return <SafetyShieldDiagram params={params} />;
    default:
      return <GenericConceptStrip diagramId={diagramId} />;
  }
}

function RelativeFramesDiagram({ params }: { params: Record<string, number> }) {
  const [view, setView] = useState<'world' | 'ego'>('world');
  const egoV = params.egoSpeed ?? 80;
  const targetV = params.targetSpeed ?? 60;
  const headingDeg = params.headingDeg ?? 0;
  const rad = (headingDeg * Math.PI) / 180;
  const closingKmh = egoV - targetV * Math.cos(rad);
  const absClose = Math.abs(closingKmh);
  const relColor = absClose < 8 ? '#34d399' : closingKmh > 95 ? '#f43f5e' : '#f59e0b';
  const egoArrowLen = Math.max(18, (egoV / 120) * 66);
  const tgtArrowLen = Math.max(-52, Math.min(66, (targetV / 120) * 66));
  const relArrowLen = Math.max(-68, Math.min(68, (closingKmh / 140) * 68));

  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span className="font-mono-tab text-[10.5px] uppercase tracking-[0.08em] text-[#d98a4a]">
          Interactive Diagram · Switch Perspectives
        </span>
        <div className="dnf-seg">
          <button type="button" onClick={() => setView('world')} className={`dnf-seg-btn ${view === 'world' ? 'active' : ''}`}>Drone Map</button>
          <button type="button" onClick={() => setView('ego')} className={`dnf-seg-btn ${view === 'ego' ? 'active' : ''}`}>Unit 404 View</button>
        </div>
      </div>
      <svg viewBox="0 0 540 155" className="w-full h-auto block" role="img" aria-label="Drone frame versus Unit 404 bumper view">
        <rect x="12" y="20" width="516" height="106" rx="10" fill="#121822" stroke="rgba(180,194,214,0.18)" />
        <line x1="20" y1="73" x2="520" y2="73" stroke="rgba(180,194,214,0.28)" strokeWidth="2" className={view === 'world' ? 'anim-dash-flow' : undefined} />
        <text x="26" y="40" fill="#8e9cb2" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
          {view === 'world' ? 'FIXED CITY MAP (BOTH CARS MOVE)' : 'PINNED TO UNIT 404 (SPEED = 0 HERE)'}
        </text>
        <g transform="translate(120, 73)">
          <rect x="-26" y="-14" width="52" height="28" rx="6" fill="#090d13" stroke="#38bdf8" strokeWidth="2.2" />
          <rect x="6" y="-10" width="14" height="20" rx="2" fill="#38bdf8" opacity="0.85" />
          {view === 'world' ? (
            <line x1="30" y1="0" x2={30 + egoArrowLen} y2="0" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
          ) : (
            <text x="0" y="-22" textAnchor="middle" fill="#7dd3fc" fontSize="10.5" fontFamily="JetBrains Mono, monospace">Anchor (0)</text>
          )}
        </g>
        <g transform={`translate(350, 73) rotate(${headingDeg})`}>
          <rect x="-24" y="-13" width="48" height="26" rx="6" fill="#090d13" stroke={targetV < 0 ? '#f43f5e' : '#f59e0b'} strokeWidth="2.2" />
          <rect x={targetV < 0 ? -18 : 6} y="-9" width="12" height="18" rx="2" fill={targetV < 0 ? '#f43f5e' : '#f59e0b'} opacity="0.85" />
        </g>
        {view === 'world' ? (
          <line x1={350 + (tgtArrowLen >= 0 ? 28 : -28)} y1="73" x2={350 + (tgtArrowLen >= 0 ? 28 + tgtArrowLen : -28 + tgtArrowLen)} y2="73" stroke={targetV < 0 ? '#f43f5e' : '#f59e0b'} strokeWidth="3.5" strokeLinecap="round" />
        ) : (
          <g transform="translate(350, 73)">
            <line x1={relArrowLen >= 0 ? -28 : 28} y1="0" x2={relArrowLen >= 0 ? -28 - Math.abs(relArrowLen) : 28 + Math.abs(relArrowLen)} y2="0" stroke={relColor} strokeWidth="4" strokeLinecap="round" />
            <text x="0" y="-22" textAnchor="middle" fill={relColor} fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {absClose < 3 ? 'Holding steady' : closingKmh > 0 ? `Closing ${closingKmh.toFixed(0)} km/h` : `Pulling away ${Math.abs(closingKmh).toFixed(0)} km/h`}
            </text>
          </g>
        )}
        <text x="270" y="144" textAnchor="middle" fill="#b6c2d4" fontSize="11.5" fontFamily="Inter, sans-serif">
          {view === 'world' ? 'Drone view shows city speed. Switch to "Unit 404 View" to feel real crash risk.' : 'Only the closing speed arrow tells Unit 404 how urgently to brake.'}
        </text>
      </svg>
    </div>
  );
}

function ChaiCalculusDiagram({ params }: { params: Record<string, number> }) {
  const ramp = params.pedalRamp ?? 2;
  const force = params.brakeForce ?? 85;
  const peakJerk = ((force / 100) * 9.0) / (0.08 + (ramp - 1) * 0.14);
  const spilled = peakJerk > 14;
  const cupColor = spilled ? '#f43f5e' : peakJerk > 5.5 ? '#f59e0b' : '#34d399';
  const tiltDeg = Math.min(26, Math.max(-2, (peakJerk / 25) * 24));
  const accelPath = ramp <= 2 ? 'M 10 56 L 34 56 L 36 16 L 116 16' : 'M 10 56 C 36 56, 56 24, 116 24';
  const jerkPath = ramp <= 2 ? 'M 10 56 L 32 56 L 35 10 L 39 56 L 116 56' : 'M 10 56 C 32 56, 48 44, 66 44 C 84 44, 96 56, 116 56';

  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-mono-tab text-[10.5px] uppercase tracking-[0.08em] text-[#d98a4a]">Chain of Motion</span>
        <span className="font-mono-tab text-[10.5px] font-bold" style={{ color: cupColor }}>{spilled ? 'CHAI SPILLED' : peakJerk > 5.5 ? 'SLOSHING' : 'CHAI SAFE'}</span>
      </div>
      <svg viewBox="0 0 540 132" className="w-full h-auto block" role="img" aria-label="Speed, acceleration, and jerk curves beside tilting chai cup">
        {[
          { x: 10, title: 'Speed', path: ramp <= 2 ? 'M 10 18 L 36 18 L 96 56 L 116 56' : 'M 10 18 C 52 18, 72 56, 116 56', color: '#38bdf8' },
          { x: 146, title: 'Brake Push', path: accelPath, color: '#d98a4a' },
          { x: 282, title: 'Jerk (Snap)', path: jerkPath, color: cupColor },
        ].map((g) => (
          <g key={g.title} transform={`translate(${g.x}, 14)`}>
            <rect width="126" height="94" rx="8" fill="#121822" stroke="rgba(180,194,214,0.16)" />
            <text x="12" y="18" fill={g.color} fontSize="11.5" fontWeight="700" fontFamily="Space Grotesk, sans-serif">{g.title}</text>
            <g transform="translate(0, 18)"><path d={g.path} fill="none" stroke={g.color} strokeWidth="2.6" strokeLinecap="round" /></g>
          </g>
        ))}
        <g transform="translate(476, 62)">
          <rect x="-54" y="-48" width="108" height="94" rx="8" fill="#121822" stroke={`${cupColor}55`} />
          <text x="0" y="-30" textAnchor="middle" fill="#b6c2d4" fontSize="10.5" fontFamily="JetBrains Mono, monospace">{peakJerk.toFixed(1)} m/s³</text>
          <path d="M -20 -14 L 20 -14 L 15 18 L -15 18 Z" fill="#090d13" stroke="#b6c2d4" strokeWidth="2" />
          <g transform={`rotate(${-tiltDeg})`}><rect x="-16" y="-2" width="32" height="16" rx="2" fill="#d98a4a" opacity="0.9" /></g>
        </g>
      </svg>
    </div>
  );
}

function StoppingCarpetDiagram({ params }: { params: Record<string, number> }) {
  const vKmh = params.speedKmh ?? 80;
  const latMs = params.latencyMs ?? 125;
  const v = vKmh / 3.6;
  const react = v * (latMs / 1000);
  const brake = (v * v) / (2 * 0.85 * 9.81);
  const scale = 3.2;
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.08em] text-[#d98a4a] mb-2">
        Quadratic Stopping Carpet ({vKmh} km/h)
      </div>
      <svg viewBox="0 0 500 106" className="w-full h-auto block" role="img" aria-label="Reaction plus quadratic braking distance comparison">
        <text x="12" y="24" fill="#b6c2d4" fontSize="11.5" fontFamily="Inter, sans-serif">50 km/h dry baseline (11.6 m)</text>
        <rect x="12" y="32" width={11.6 * scale} height="16" rx="3" fill="#34d399" opacity="0.7" />
        <text x="12" y="70" fill="#f2f4f8" fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif">Current {vKmh} km/h: Reaction ({react.toFixed(1)} m) + Braking ({brake.toFixed(1)} m) = {(react + brake).toFixed(1)} m</text>
        <rect x="12" y="78" width={Math.min(460, react * scale)} height="18" rx="3" fill="#d98a4a" />
        <rect x={12 + Math.min(460, react * scale)} y="78" width={Math.min(460 - react * scale, brake * scale)} height="18" rx="3" fill="#38bdf8" />
      </svg>
    </div>
  );
}

function BicycleIcrDiagram({ params }: { params: Record<string, number> }) {
  const L = params.wheelbase ?? 2.7;
  const deg = Math.abs(params.steerDeg ?? 18);
  const rad = Math.max(0.08, (deg * Math.PI) / 180);
  const r = L / Math.tan(rad);
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <div className="flex justify-between font-mono-tab text-[10.5px] uppercase text-[#d98a4a] mb-2">
        <span>Instantaneous Centre of Rotation</span>
        <span className="text-[#7dd3fc]">R = {r.toFixed(1)} m</span>
      </div>
      <svg viewBox="0 0 460 130" className="w-full h-auto block" role="img" aria-label="Axle perpendicular lines meeting at turning center ICR">
        <line x1="120" y1="88" x2="260" y2="88" stroke="#38bdf8" strokeWidth="3" />
        <line x1="120" y1="88" x2="240" y2="20" stroke="rgba(217,138,74,0.6)" strokeDasharray="5 4" strokeWidth="1.5" />
        <line x1="260" y1="88" x2="240" y2="20" stroke="rgba(217,138,74,0.6)" strokeDasharray="5 4" strokeWidth="1.5" />
        <circle cx="240" cy="20" r="6" fill="#d98a4a" />
        <text x="252" y="24" fill="#f5b982" fontSize="11" fontFamily="JetBrains Mono, monospace">ICR (pivot point)</text>
        <text x="190" y="108" textAnchor="middle" fill="#b6c2d4" fontSize="11" fontFamily="JetBrains Mono, monospace">Wheelbase L = {L.toFixed(1)} m</text>
        <rect x="104" y="82" width="32" height="12" rx="3" fill="#34d399" />
        <g transform={`translate(260, 88) rotate(${-deg * 0.8})`}><rect x="-16" y="-6" width="32" height="12" rx="3" fill="#f59e0b" /></g>
      </svg>
    </div>
  );
}

function FrictionCircleDiagram({ params }: { params: Record<string, number> }) {
  const mu = params.mu ?? 0.55;
  const brake = (params.brakePct ?? 30) / 100;
  const radPx = Math.max(24, mu * 56);
  const bx = 54;
  const by = brake * 42;
  const out = Math.hypot(bx, by) > radPx;
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 420 140" className="w-full h-auto block" role="img" aria-label="Friction circle showing combined turning and braking grip budget">
        <g transform="translate(110, 70)">
          <circle r={radPx} fill={out ? 'rgba(244,63,94,0.12)' : 'rgba(52,211,153,0.1)'} stroke={out ? '#f43f5e' : '#34d399'} strokeWidth="2.2" />
          <line x1="0" y1="0" x2={bx * 0.7} y2={by * 0.8} stroke={out ? '#f43f5e' : '#38bdf8'} strokeWidth="3" />
          <circle cx={bx * 0.7} cy={by * 0.8} r="5" fill={out ? '#f43f5e' : '#38bdf8'} />
        </g>
        <text x="200" y="54" fill="#f2f4f8" fontSize="13" fontWeight="600" fontFamily="Space Grotesk, sans-serif">
          {out ? 'Over the grip ring — skid!' : 'Inside the ring — tyres hold!'}
        </text>
        <text x="200" y="76" fill="#b6c2d4" fontSize="12" fontFamily="Inter, sans-serif">
          Surface grip μ = {mu.toFixed(2)} shrinks the safe circle in rain.
        </text>
        <text x="200" y="96" fill="#8e9cb2" fontSize="11.5" fontFamily="Inter, sans-serif">
          Braking steals sideways force needed for turning.
        </text>
      </svg>
    </div>
  );
}

function OcclusionConeDiagram({ params }: { params: Record<string, number> }) {
  const busX = 210 + (params.busX ?? 2) * 3;
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 480 124" className="w-full h-auto block" role="img" aria-label="Tall bus casting a blind-spot occlusion cone against LiDAR rays">
        <polygon points={`${busX + 36},36 460,12 460,110 ${busX + 36},86`} fill="rgba(244,63,94,0.18)" stroke="rgba(244,63,94,0.45)" strokeDasharray="5 4" />
        <line x1="60" y1="62" x2={busX - 36} y2="38" stroke="#34d399" strokeWidth="1.6" />
        <line x1="60" y1="62" x2={busX - 36} y2="62" stroke="#34d399" strokeWidth="1.6" />
        <line x1="60" y1="62" x2={busX - 36} y2="86" stroke="#34d399" strokeWidth="1.6" />
        <rect x="34" y="48" width="46" height="28" rx="5" fill="#121822" stroke="#38bdf8" strokeWidth="2" />
        <rect x={busX - 38} y="34" width="76" height="54" rx="5" fill="#171f2c" stroke="#f59e0b" strokeWidth="2" />
        <text x={busX} y="65" textAnchor="middle" fill="#fcd34d" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">BUS</text>
        <text x="366" y="66" textAnchor="middle" fill="#fda4af" fontSize="11" fontFamily="JetBrains Mono, monospace">BLIND SHADOW</text>
      </svg>
    </div>
  );
}

function KalmanMergeDiagram({ params }: { params: Record<string, number> }) {
  const noise = params.measNoise ?? 1.6;
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 480 124" className="w-full h-auto block" role="img" aria-label="Prediction bell curve merging with noisy measurement bell curve into tighter estimate">
        <line x1="20" y1="104" x2="460" y2="104" stroke="rgba(180,194,214,0.28)" />
        <path d="M 60 104 Q 170 28 280 104" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2" />
        <path d={`M ${210 - noise * 35} 104 Q 290 ${66 - Math.min(20, 30 / noise)} ${370 + noise * 25} 104`} fill="rgba(245,158,11,0.12)" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" />
        <path d="M 185 104 Q 230 14 275 104" fill="rgba(52,211,153,0.2)" stroke="#34d399" strokeWidth="2.6" />
        <text x="122" y="42" fill="#7dd3fc" fontSize="10.5" fontFamily="Inter, sans-serif">Physics Guess</text>
        <text x="336" y="48" fill="#fcd34d" fontSize="10.5" fontFamily="Inter, sans-serif">Noisy Sensor</text>
        <text x="230" y="16" textAnchor="middle" fill="#6ee7b7" fontSize="11" fontWeight="700" fontFamily="Inter, sans-serif">Fused Kalman</text>
      </svg>
    </div>
  );
}

function QuadtreeSplitDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 420 120" className="w-full h-auto block" role="img" aria-label="Quadtree subdividing crowded areas into 4 while skipping empty space">
        <rect x="110" y="10" width="200" height="100" fill="#121822" stroke="rgba(180,194,214,0.3)" />
        <line x1="210" y1="10" x2="210" y2="110" stroke="#38bdf8" strokeWidth="1.4" />
        <line x1="110" y1="60" x2="310" y2="60" stroke="#38bdf8" strokeWidth="1.4" />
        <line x1="260" y1="10" x2="260" y2="60" stroke="#d98a4a" strokeWidth="1.4" />
        <line x1="210" y1="35" x2="310" y2="35" stroke="#d98a4a" strokeWidth="1.4" />
        {[[226, 22], [242, 46], [278, 20], [286, 48], [295, 24], [148, 84]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4" fill="#34d399" />
        ))}
        <text x="160" y="38" textAnchor="middle" fill="#8e9cb2" fontSize="10" fontFamily="JetBrains Mono, monospace">SKIP (0)</text>
      </svg>
    </div>
  );
}

function FrenetUnrollDiagram({ params }: { params: Record<string, number> }) {
  const amp = Math.max(4, ((params.curveAmp ?? 60) / 100) * 26);
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 480 120" className="w-full h-auto block" role="img" aria-label="Curved highway unrolled into flat Frenet s and d coordinates">
        <text x="108" y="20" textAnchor="middle" fill="#8e9cb2" fontSize="10.5" fontFamily="JetBrains Mono, monospace">CURVED WORLD (x, y)</text>
        <path d={`M 20 72 Q 108 ${72 - amp * 2} 196 72`} fill="none" stroke="#b6c2d4" strokeWidth="26" strokeOpacity="0.16" />
        <path d={`M 20 72 Q 108 ${72 - amp * 2} 196 72`} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="6 5" />
        <text x="240" y="68" textAnchor="middle" fill="#d98a4a" fontSize="18">⇄</text>
        <text x="372" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="10.5" fontFamily="JetBrains Mono, monospace">FLAT FRENET (s, d)</text>
        <rect x="284" y="46" width="176" height="44" rx="4" fill="#121822" stroke="rgba(180,194,214,0.22)" />
        <line x1="284" y1="68" x2="460" y2="68" stroke="#34d399" strokeWidth="2.5" className="anim-dash-flow" />
        <text x="372" y="106" textAnchor="middle" fill="#b6c2d4" fontSize="10.5" fontFamily="Inter, sans-serif">Along road (s) → · Across lane (d) ↑</text>
      </svg>
    </div>
  );
}

function NeuronFoldDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 112" className="w-full h-auto block" role="img" aria-label="Single straight line vs folded hidden layer decision boundary">
        <rect x="16" y="14" width="180" height="84" rx="6" fill="#121822" stroke="rgba(180,194,214,0.16)" />
        <line x1="36" y1="86" x2="176" y2="26" stroke="#a78bfa" strokeWidth="2" />
        <circle cx="72" cy="36" r="6" fill="#34d399" /><circle cx="140" cy="76" r="6" fill="#34d399" />
        <circle cx="72" cy="76" r="6" fill="#f43f5e" /><circle cx="140" cy="36" r="6" fill="#f43f5e" />
        <text x="106" y="108" textAnchor="middle" fill="#8e9cb2" fontSize="10" fontFamily="Inter, sans-serif">1 Line (Fails XOR)</text>

        <text x="230" y="60" textAnchor="middle" fill="#d98a4a" fontSize="18">→</text>

        <rect x="264" y="14" width="180" height="84" rx="6" fill="#121822" stroke="rgba(167,139,250,0.4)" />
        <ellipse cx="354" cy="56" rx="66" ry="24" transform="rotate(-24 354 56)" fill="rgba(167,139,250,0.22)" stroke="#a78bfa" strokeWidth="2" />
        <circle cx="320" cy="36" r="6" fill="#f43f5e" /><circle cx="388" cy="76" r="6" fill="#f43f5e" />
        <circle cx="320" cy="76" r="6" fill="#34d399" /><circle cx="388" cy="36" r="6" fill="#34d399" />
        <text x="354" y="108" textAnchor="middle" fill="#c4b5fd" fontSize="10" fontFamily="Inter, sans-serif">Hidden Fold (Separates Cleanly)</text>
      </svg>
    </div>
  );
}

function BlameFlowDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 100" className="w-full h-auto block" role="img" aria-label="Forward prediction pass and backward gradient blame flow">
        <path d="M 80 34 L 380 34" stroke="#38bdf8" strokeWidth="2.5" className="anim-dash-flow" />
        <path d="M 380 68 L 80 68" stroke="#f5b982" strokeWidth="2.5" className="anim-dash-flow" />
        <text x="230" y="24" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontFamily="Inter, sans-serif">Forward Pass → Guess Action → Measure Loss</text>
        <text x="230" y="88" textAnchor="middle" fill="#f5b982" fontSize="11" fontFamily="Inter, sans-serif">← Backprop Sends Blame Slopes Back to Weights</text>
      </svg>
    </div>
  );
}

function OverfitUDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 110" className="w-full h-auto block" role="img" aria-label="Training loss falling while unseen validation loss bends upward">
        <line x1="36" y1="90" x2="430" y2="90" stroke="rgba(180,194,214,0.28)" />
        <path d="M 40 20 Q 160 66 420 82" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M 40 24 Q 180 76 260 54 T 420 26" fill="none" stroke="#f43f5e" strokeWidth="2.5" strokeDasharray="5 4" />
        <text x="330" y="76" fill="#7dd3fc" fontSize="10.5" fontFamily="Inter, sans-serif">Train Error ↓</text>
        <text x="315" y="26" fill="#fda4af" fontSize="10.5" fontFamily="Inter, sans-serif">Unseen Val U-Curve ↑</text>
      </svg>
    </div>
  );
}

function DaggerLoopDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 480 96" className="w-full h-auto block" role="img" aria-label="DAgger iterative rescue loop">
        {[
          { x: 14, t: '1. Train Twin', c: '#a78bfa' },
          { x: 132, t: '2. Drive Live', c: '#38bdf8' },
          { x: 250, t: '3. Label Drift', c: '#f59e0b' },
          { x: 368, t: '4. Retrain', c: '#34d399' },
        ].map((b) => (
          <g key={b.t} transform={`translate(${b.x}, 22)`}>
            <rect width="100" height="44" rx="6" fill="#121822" stroke={b.c} strokeWidth="1.6" />
            <text x="50" y="26" textAnchor="middle" fill="#f2f4f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif">{b.t}</text>
          </g>
        ))}
        <path d="M 418 68 C 418 88, 64 88, 64 68" fill="none" stroke="#d98a4a" strokeWidth="1.6" className="anim-dash-flow" />
      </svg>
    </div>
  );
}

function NeatSplitDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 96" className="w-full h-auto block" role="img" aria-label="NEAT splitting one wire of weight w into 1.0 and w">
        <line x1="44" y1="48" x2="156" y2="48" stroke="#34d399" strokeWidth="2.8" />
        <text x="100" y="38" textAnchor="middle" fill="#6ee7b7" fontSize="11" fontFamily="JetBrains Mono, monospace">w = 0.8</text>
        <circle cx="44" cy="48" r="8" fill="#090d13" stroke="#38bdf8" strokeWidth="2" />
        <circle cx="156" cy="48" r="8" fill="#090d13" stroke="#34d399" strokeWidth="2" />
        <text x="206" y="53" textAnchor="middle" fill="#d98a4a" fontSize="18">→</text>
        <line x1="256" y1="48" x2="334" y2="48" stroke="#34d399" strokeWidth="2.4" />
        <line x1="334" y1="48" x2="412" y2="48" stroke="#34d399" strokeWidth="2.4" />
        <text x="295" y="38" textAnchor="middle" fill="#6ee7b7" fontSize="10.5" fontFamily="JetBrains Mono, monospace">1.0</text>
        <text x="373" y="38" textAnchor="middle" fill="#6ee7b7" fontSize="10.5" fontFamily="JetBrains Mono, monospace">w = 0.8</text>
        <circle cx="256" cy="48" r="8" fill="#090d13" stroke="#38bdf8" strokeWidth="2" />
        <circle cx="334" cy="48" r="9" fill="#090d13" stroke="#a78bfa" strokeWidth="2.2" />
        <circle cx="412" cy="48" r="8" fill="#090d13" stroke="#34d399" strokeWidth="2" />
      </svg>
    </div>
  );
}

function PpoClipDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 100" className="w-full h-auto block" role="img" aria-label="PPO clipped trust region band from 0.8 to 1.2">
        <rect x="175" y="18" width="110" height="60" fill="rgba(45,212,191,0.14)" stroke="#2dd4bf" strokeDasharray="4 4" />
        <polyline points="40,76 175,62 285,34 420,34" fill="none" stroke="#2dd4bf" strokeWidth="3" />
        <text x="230" y="92" textAnchor="middle" fill="#99f6e4" fontSize="10.5" fontFamily="JetBrains Mono, monospace">Safe Trust Band [1−ε, 1+ε]</text>
      </svg>
    </div>
  );
}

function SotifBoardDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 108" className="w-full h-auto block" role="img" aria-label="Four-quadrant SOTIF board migrating unknown unsafe cases into known safe">
        {[
          { x: 24, y: 10, t: 'Known Safe', c: '#34d399' },
          { x: 236, y: 10, t: 'Known Unsafe', c: '#f59e0b' },
          { x: 24, y: 58, t: 'Unknown Safe', c: '#38bdf8' },
          { x: 236, y: 58, t: 'Unknown Unsafe', c: '#f43f5e' },
        ].map((q) => (
          <g key={q.t}>
            <rect x={q.x} y={q.y} width="200" height="40" rx="6" fill={`${q.c}16`} stroke={`${q.c}66`} />
            <text x={q.x + 100} y={q.y + 24} textAnchor="middle" fill={q.c} fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">{q.t}</text>
          </g>
        ))}
        <path d="M 280 58 L 160 44" stroke="#d98a4a" strokeWidth="2" className="anim-dash-flow" />
      </svg>
    </div>
  );
}

function OddDiamondDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 106" className="w-full h-auto block" role="img" aria-label="ODD visibility and friction envelope">
        <polygon points="230,14 330,53 230,92 130,53" fill="rgba(52,211,153,0.14)" stroke="#34d399" strokeWidth="2" />
        <circle cx="230" cy="53" r="6" fill="#f2f4f8" />
        <text x="230" y="10" textAnchor="middle" fill="#b6c2d4" fontSize="9.5" fontFamily="JetBrains Mono, monospace">Grip μ ≥ 0.45</text>
        <text x="342" y="56" fill="#b6c2d4" fontSize="9.5" fontFamily="JetBrains Mono, monospace">Vis ≥ 25 m</text>
        <text x="118" y="56" textAnchor="end" fill="#b6c2d4" fontSize="9.5" fontFamily="JetBrains Mono, monospace">v ≤ 110 km/h</text>
      </svg>
    </div>
  );
}

function PidOscDiagram({ params }: { params: Record<string, number> }) {
  const kp = params.kp ?? 1.6;
  const ki = params.ki ?? 0.2;
  const kd = params.kd ?? 0.35;
  const pBar = Math.min(82, Math.max(12, kp * 18));
  const iBar = Math.min(82, Math.max(4, ki * 60));
  const dBar = Math.min(82, Math.max(6, kd * 48));
  const wobble = Math.max(2, (kp - kd * 2.2) * 8);
  const pts = Array.from({ length: 28 }, (_, i) => {
    const x = 18 + (i / 27) * 308;
    const u = i / 27;
    const env = Math.exp(-u * (1.2 + kd * 2.5));
    const y = 46 + Math.cos(u * 12) * wobble * env - (1 - env) * (ki < 0.08 ? -8 : 0);
    return `${x.toFixed(1)},${Math.max(14, Math.min(96, y)).toFixed(1)}`;
  }).join(' ');
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 480 120" className="w-full h-auto block" role="img" aria-label="PID target line, oscillating actual trace, error bracket, and P I D contribution bars">
        <title>PID Cruise Control Response</title>
        <line x1="18" y1="46" x2="326" y2="46" stroke="#34d399" strokeDasharray="5 4" strokeWidth="1.8" />
        <text x="20" y="39" fill="#6ee7b7" fontSize="9.5" fontFamily="JetBrains Mono, monospace">TARGET 70 km/h</text>
        <polyline points={pts} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="94" y1="46" x2="94" y2="70" stroke="#f59e0b" strokeWidth="2" />
        <text x="100" y="64" fill="#fcd34d" fontSize="9.5" fontFamily="JetBrains Mono, monospace">e(t)</text>
        <g transform="translate(346, 16)">
          <rect width="120" height="90" rx="6" fill="#121822" stroke="rgba(180,194,214,0.16)" />
          {[
            { y: 16, lbl: 'P', w: pBar, c: '#38bdf8' },
            { y: 42, lbl: 'I', w: iBar, c: '#34d399' },
            { y: 68, lbl: 'D', w: dBar, c: '#a78bfa' },
          ].map((b) => (
            <g key={b.lbl}>
              <text x="10" y={b.y + 8} fill={b.c} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">{b.lbl}</text>
              <rect x="26" y={b.y} width={b.w} height="10" rx="3" fill={b.c} opacity="0.88" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

function LookaheadSteerDiagram({ params }: { params: Record<string, number> }) {
  const ld = params.lookahead ?? 13;
  const r = Math.min(92, Math.max(40, ld * 3.4));
  const carrotX = 110 + r * 0.86;
  const carrotY = 78 - Math.sin((r / 92) * 0.9) * 34;
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 480 128" className="w-full h-auto block" role="img" aria-label="Curved road path with lookahead circle Ld, carrot target point, and steering arc delta">
        <title>Pure Pursuit Lookahead Steering</title>
        <path d="M 24 88 Q 210 14 452 72" fill="none" stroke="rgba(180,194,214,0.2)" strokeWidth="26" />
        <path d="M 24 88 Q 210 14 452 72" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="6 5" />
        <circle cx="110" cy="78" r={r} fill="rgba(245,158,11,0.08)" stroke="#f59e0b" strokeDasharray="4 4" strokeWidth="1.6" />
        <path d={`M 110 78 Q ${(110 + carrotX) / 2} 84 ${carrotX} ${carrotY}`} fill="none" stroke="#34d399" strokeWidth="2.6" />
        <circle cx={carrotX} cy={carrotY} r="5.5" fill="#f59e0b" />
        <rect x="92" y="69" width="34" height="18" rx="4" fill="#090d13" stroke="#38bdf8" strokeWidth="2" />
        <text x={carrotX + 10} y={carrotY + 4} fill="#fcd34d" fontSize="10" fontFamily="JetBrains Mono, monospace">Carrot (Ld={ld}m)</text>
        <text x="110" y="114" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontFamily="JetBrains Mono, monospace">Steering Arc δ</text>
      </svg>
    </div>
  );
}

function LogOddsGridDiagram() {
  const cells = [
    [0, 0, 0, 0, 0, 1, 2, 0],
    [0, 0, 0, 0, 0, 2, 3, 1],
    [0, 0, 0, 0, 0, 3, 3, 1],
    [0, 0, 0, 0, 0, 1, 2, 0],
  ];
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 116" className="w-full h-auto block" role="img" aria-label="Occupancy grid cells brightening red on repeated laser hits and clearing green on pass-through rays">
        <title>Bayesian Log-Odds Occupancy Grid</title>
        <g transform="translate(26, 12)">
          {cells.map((row, r) =>
            row.map((val, c) => {
              const fill =
                val >= 3 ? 'rgba(244,63,94,0.78)'
                : val === 2 ? 'rgba(245,158,11,0.52)'
                : val === 1 ? 'rgba(245,158,11,0.22)'
                : c < 5 ? 'rgba(52,211,153,0.16)' : 'rgba(180,194,214,0.06)';
              return <rect key={`${r}-${c}`} x={c * 46} y={r * 22} width="43" height="19" rx="2" fill={fill} stroke="rgba(180,194,214,0.18)" />;
            })
          )}
          <line x1="12" y1="42" x2="232" y2="28" stroke="#34d399" strokeWidth="1.8" className="anim-dash-flow" />
          <line x1="12" y1="42" x2="232" y2="54" stroke="#f43f5e" strokeWidth="1.8" className="anim-dash-flow" />
          <circle cx="12" cy="42" r="5" fill="#38bdf8" />
        </g>
        <text x="230" y="110" textAnchor="middle" fill="#b6c2d4" fontSize="10" fontFamily="JetBrains Mono, monospace">Green: Free-Space Rays (−Δl) · Amber/Red: Repeated Hits (+Δl)</text>
      </svg>
    </div>
  );
}

function ParticleCloudDiagram() {
  const spreadDots = [[88, 38], [104, 62], [116, 48], [126, 72], [138, 36], [148, 56], [158, 66], [96, 74], [122, 32], [164, 44]];
  const tightDots = [[348, 50], [356, 56], [352, 46], [362, 52], [344, 58], [358, 48]];
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 116" className="w-full h-auto block" role="img" aria-label="Tunnel pillars with spreading particle hypotheses collapsing tightly around true position on resampling">
        <title>Particle Filter Spread and Resampling Collapse</title>
        <rect x="16" y="16" width="194" height="74" rx="6" fill="#121822" stroke="rgba(180,194,214,0.16)" />
        {spreadDots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 4.5 : 2.8} fill="#a78bfa" opacity="0.78" />)}
        <text x="113" y="106" textAnchor="middle" fill="#c4b5fd" fontSize="10" fontFamily="JetBrains Mono, monospace">Slip Drift (Spread Cloud)</text>
        <text x="230" y="58" textAnchor="middle" fill="#d98a4a" fontSize="18">→</text>
        <rect x="250" y="16" width="194" height="74" rx="6" fill="#121822" stroke="#34d399" strokeWidth="1.4" />
        <rect x="350" y="16" width="10" height="16" fill="#f59e0b" />
        {tightDots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3.5} fill="#34d399" />)}
        <text x="347" y="106" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontFamily="JetBrains Mono, monospace">Pillar Fix (Resampled!)</text>
      </svg>
    </div>
  );
}

function MahalanobisGateDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 116" className="w-full h-auto block" role="img" aria-label="Uncertainty ellipse showing an accepted detection inside versus a rejected outlier outside">
        <title>Mahalanobis Gating Ellipse</title>
        <g transform="translate(180, 58)">
          <ellipse rx="96" ry="38" transform="rotate(-10)" fill="rgba(52,211,153,0.1)" stroke="#34d399" strokeWidth="2.2" />
          <circle cx="0" cy="0" r="5" fill="#38bdf8" />
          <circle cx="38" cy="-12" r="5.5" fill="#34d399" />
          <circle cx="144" cy="-26" r="5.5" fill="#f43f5e" />
          <text x="48" y="-12" fill="#6ee7b7" fontSize="10" fontFamily="JetBrains Mono, monospace">Accept (≤ χ)</text>
          <text x="154" y="-22" fill="#fda4af" fontSize="10" fontFamily="JetBrains Mono, monospace">Reject (&gt; χ)</text>
          <text x="0" y="16" textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontFamily="JetBrains Mono, monospace">Track x̂</text>
        </g>
        <text x="230" y="109" textAnchor="middle" fill="#b6c2d4" fontSize="10" fontFamily="Inter, sans-serif">Distance scaled by track uncertainty ellipse S prevents false ID swaps.</text>
      </svg>
    </div>
  );
}

function IdmWaveDiagram() {
  const cars = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const x = 140 + Math.cos(a) * 44;
    const y = 58 + Math.sin(a) * 40;
    const hot = i >= 6 && i <= 8;
    const warm = i === 5 || i === 9;
    return { x, y, a, c: hot ? '#f43f5e' : warm ? '#f59e0b' : '#34d399' };
  });
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 118" className="w-full h-auto block" role="img" aria-label="Ring of vehicles showing a single brake tap propagating backward as a crimson shockwave">
        <title>IDM Phantom Traffic Wave</title>
        <ellipse cx="140" cy="58" rx="44" ry="40" fill="none" stroke="rgba(180,194,214,0.2)" strokeWidth="14" />
        {cars.map((car, idx) => (
          <circle key={idx} cx={car.x} cy={car.y} r="5.5" fill={car.c} />
        ))}
        <text x="232" y="42" fill="#f2f4f8" fontSize="12.5" fontWeight="600" fontFamily="Space Grotesk, sans-serif">Cars drive clockwise →</text>
        <text x="232" y="64" fill="#fda4af" fontSize="12" fontWeight="600" fontFamily="Inter, sans-serif">← Crimson jam ripples backward</text>
        <text x="232" y="84" fill="#8e9cb2" fontSize="11" fontFamily="Inter, sans-serif">Raise headway T to absorb waves cleanly.</text>
      </svg>
    </div>
  );
}

function MobilCourtesyDiagram({ params }: { params: Record<string, number> }) {
  const pol = params.politeness ?? 0.3;
  const allow = (params.selfGain ?? 1.5) + pol * -2.4 > 0.25;
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 114" className="w-full h-auto block" role="img" aria-label="MOBIL lane change safety gap check weighing ego gain and rear follower braking impact">
        <title>MOBIL Lane-Change Courtesy Check</title>
        <rect x="24" y="16" width="412" height="72" rx="6" fill="#121822" stroke="rgba(180,194,214,0.18)" />
        <line x1="24" y1="52" x2="436" y2="52" stroke="rgba(180,194,214,0.28)" strokeDasharray="8 6" />
        <rect x="148" y="24" width="44" height="20" rx="4" fill="#090d13" stroke="#38bdf8" strokeWidth="2" />
        <rect x="280" y="24" width="42" height="20" rx="4" fill="#090d13" stroke="#8e9cb2" strokeWidth="1.6" />
        <rect x="92" y="60" width="52" height="22" rx="4" fill="#090d13" stroke="#f59e0b" strokeWidth="2" />
        <path d="M 192 34 Q 222 46 250 70" fill="none" stroke={allow ? '#34d399' : '#f43f5e'} strokeWidth="2.5" strokeDasharray="5 4" />
        <text x="230" y="106" textAnchor="middle" fill={allow ? '#6ee7b7' : '#fda4af'} fontSize="10.5" fontFamily="JetBrains Mono, monospace">
          Politeness p={pol.toFixed(1)} → {allow ? 'Change Approved (Safe & Fair)' : 'Hold Lane (Protects Rear Follower)'}
        </text>
      </svg>
    </div>
  );
}

function FsmAbortDiagram({ params }: { params: Record<string, number> }) {
  const gap = params.sideGap ?? 10;
  const active = gap < 6 ? 'Abort' : gap >= 14 ? 'Overtake' : 'Prepare';
  const nodes = [
    { x: 14, t: 'Cruise', c: '#38bdf8' },
    { x: 104, t: 'Follow', c: '#38bdf8' },
    { x: 194, t: 'Prepare', c: '#f59e0b' },
    { x: 284, t: 'Overtake', c: '#34d399' },
    { x: 374, t: 'Abort', c: '#f43f5e' },
  ];
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 470 104" className="w-full h-auto block" role="img" aria-label="Finite state machine nodes Cruise, Follow, Prepare, Overtake, and Abort with guard arrows">
        <title>Lane-Change FSM with Abort Guard</title>
        {nodes.map((n, i) => {
          const isAct = n.t === active;
          return (
            <g key={n.t}>
              <rect x={n.x} y="24" width="76" height="40" rx="6" fill={isAct ? `${n.c}24` : '#121822'} stroke={isAct ? n.c : 'rgba(180,194,214,0.22)'} strokeWidth={isAct ? 2.4 : 1.2} />
              <text x={n.x + 38} y="48" textAnchor="middle" fill={isAct ? '#f2f4f8' : '#b6c2d4'} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">{n.t}</text>
              {i < 4 && <line x1={n.x + 76} y1="44" x2={n.x + 90} y2="44" stroke="#8e9cb2" strokeWidth="1.6" />}
            </g>
          );
        })}
        <path d="M 412 64 C 412 88, 52 88, 52 64" fill="none" stroke="#f43f5e" strokeWidth="1.6" className="anim-dash-flow" />
        <text x="232" y="96" textAnchor="middle" fill="#fda4af" fontSize="9.5" fontFamily="JetBrains Mono, monospace">Abort Guard Returns Safely if Gap Pinches</text>
      </svg>
    </div>
  );
}

function AstarHeapDiagram() {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 112" className="w-full h-auto block" role="img" aria-label="A star explored grid frontier with f equals g plus h scores, min heap root pop, and winning route">
        <title>A* Heuristic Search and Binary Min-Heap</title>
        <g transform="translate(22, 16)">
          {Array.from({ length: 4 }, (_, r) =>
            Array.from({ length: 7 }, (_, c) => {
              const wall = c === 3 && r < 3;
              const path = (r === 2 && c < 2) || (r === 3 && c >= 2 && c <= 5) || (r === 2 && c === 6);
              const exp = !wall && c <= 4 && r >= 1;
              return <rect key={`${r}-${c}`} x={c * 34} y={r * 20} width="31" height="18" rx="2" fill={wall ? '#475569' : path ? '#38bdf8' : exp ? 'rgba(56,189,248,0.22)' : '#121822'} />;
            })
          )}
        </g>
        <g transform="translate(284, 16)">
          <rect width="154" height="80" rx="6" fill="#121822" stroke="rgba(180,194,214,0.18)" />
          <text x="77" y="18" textAnchor="middle" fill="#d98a4a" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">MIN-HEAP POP</text>
          <circle cx="77" cy="36" r="11" fill="#34d399" opacity="0.24" stroke="#34d399" strokeWidth="1.8" />
          <text x="77" y="40" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">f=7</text>
          <line x1="68" y1="44" x2="46" y2="60" stroke="#8e9cb2" strokeWidth="1.2" />
          <line x1="86" y1="44" x2="108" y2="60" stroke="#8e9cb2" strokeWidth="1.2" />
          <circle cx="42" cy="64" r="9" fill="#090d13" stroke="#38bdf8" />
          <circle cx="112" cy="64" r="9" fill="#090d13" stroke="#38bdf8" />
          <text x="42" y="67" textAnchor="middle" fill="#7dd3fc" fontSize="8.5" fontFamily="JetBrains Mono, monospace">9</text>
          <text x="112" y="67" textAnchor="middle" fill="#7dd3fc" fontSize="8.5" fontFamily="JetBrains Mono, monospace">10</text>
        </g>
        <text x="230" y="108" textAnchor="middle" fill="#b6c2d4" fontSize="9.5" fontFamily="JetBrains Mono, monospace">f(n) = g(n) + h(n) · Smallest Score Always Pops First</text>
      </svg>
    </div>
  );
}

function SafetyShieldDiagram({ params }: { params: Record<string, number> }) {
  const on = (params.shieldOn ?? params.shield ?? 1) >= 0.5;
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 460 104" className="w-full h-auto block" role="img" aria-label="AI steering and throttle command passing through deterministic TTC safety shield gate">
        <title>Deterministic TTC Safety Shield Gate</title>
        <rect x="18" y="28" width="110" height="44" rx="6" fill="#121822" stroke="#a78bfa" strokeWidth="1.8" />
        <text x="73" y="54" textAnchor="middle" fill="#e9d5ff" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">AI Command</text>
        <line x1="128" y1="50" x2="174" y2="50" stroke="#a78bfa" strokeWidth="2.4" className="anim-dash-flow" />
        <rect x="174" y="18" width="122" height="64" rx="8" fill={on ? 'rgba(52,211,153,0.14)' : 'rgba(244,63,94,0.14)'} stroke={on ? '#34d399' : '#f43f5e'} strokeWidth="2.2" />
        <text x="235" y="45" textAnchor="middle" fill={on ? '#6ee7b7' : '#fda4af'} fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">TTC SHIELD</text>
        <text x="235" y="64" textAnchor="middle" fill="#b6c2d4" fontSize="9.5" fontFamily="JetBrains Mono, monospace">{on ? 'ACTIVE GATE' : 'BYPASSED'}</text>
        <line x1="296" y1="50" x2="342" y2="50" stroke={on ? '#34d399' : '#f43f5e'} strokeWidth="2.4" className="anim-dash-flow" />
        <rect x="342" y="28" width="100" height="44" rx="6" fill="#121822" stroke="#38bdf8" strokeWidth="1.8" />
        <text x="392" y="54" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">Actuators</text>
      </svg>
    </div>
  );
}

function GenericConceptStrip({ diagramId }: { diagramId: string }) {
  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5 text-[13px] text-[#b6c2d4] flex items-center justify-between gap-2">
      <span>Use the live bench canvas on the left to experiment directly with this concept.</span>
      <span className="font-mono-tab text-[10.5px] text-[#d98a4a] uppercase shrink-0">{diagramId.replace('-', ' ')}</span>
    </div>
  );
}
