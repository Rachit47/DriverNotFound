import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  ArrowRight,
  ArrowLeft,
  Play,
  Sparkles,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  BookOpen,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import {
  Float32Mlp,
  makeClonePolicy,
  type CloneSample,
  type SerializedMlp,
} from '../ai/behavioralCloning.ts';
import { MiniTestTrack } from '../components/MiniTestTrack.tsx';
import { ProfessorDirectorBar } from '../components/ProfessorDirectorBar.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { DriveLimitModal } from '../components/DriveLimitModal.tsx';
import { MAX_RECORDED_SESSIONS, type RecordedDriveSession } from '../storage/localVault.ts';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { getDirectorMessage } from '../core/directorRules.ts';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { Mulberry32 } from '../core/prng.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { audioEngine } from '../audio/audioEngine.ts';

const GUIDE_LS_KEY = 'dnf_clone_guide_v1';

const CLONE_STEPS = [
  { id: 0, short: '1. Goal', title: 'What are we building?' },
  { id: 1, short: '2. Flashcard', title: 'Inspect one driving flashcard' },
  { id: 2, short: '3. Brain', title: 'See inside the neural network' },
  { id: 3, short: '4. Train', title: 'Adjust plain-English dials & train' },
  { id: 4, short: '5. Curve', title: 'Read Train vs. Validation error' },
  { id: 5, short: '6. Track', title: 'Watch Echo · Behaviour Cloning drive live' },
  { id: 6, short: '7. Rescue', title: 'Fix drift with DAgger rescue' },
];

function readGuidePref(): boolean {
  try {
    return localStorage.getItem(GUIDE_LS_KEY) !== 'expert';
  } catch {
    return true;
  }
}

function buildStarterDataset(): CloneSample[] {
  const rng = new Mulberry32(40477);
  const out: CloneSample[] = [];
  for (let i = 0; i < 64; i++) {
    const f0 = rng.range(0.35, 1.0);
    const f1 = rng.range(0.25, 1.0);
    const f2 = rng.range(0.18, 1.0);
    const f3 = rng.range(0.25, 1.0);
    const f4 = rng.range(0.35, 1.0);
    const v = rng.range(0.25, 0.9);
    const lat = rng.range(-0.65, 0.65);
    const head = rng.range(-0.35, 0.35);
    const mu = rng.range(0.45, 0.95);
    const dodge = f2 < 0.65 ? (f3 + f4 - f0 - f1) * 0.45 : 0;
    const steer = Math.max(-1, Math.min(1, dodge - lat * 0.45 - head * 0.7));
    const throttle = Math.max(-1, Math.min(1, f2 < 0.32 ? -0.85 : (0.72 - v) * 1.4));
    out.push({ features: [f0, f1, f2, f3, f4, v, lat, head, mu], steer, throttle });
  }
  return out;
}

/** Mini car-radar SVG diagram turning 9 raw numbers into a crystal-clear visual flashcard. */
function FlashcardRadarSvg({ sample }: { sample: CloneSample }) {
  const rays = [
    { ang: -0.62, dist: sample.features[0], lbl: 'Far L' },
    { ang: -0.25, dist: sample.features[1], lbl: 'Near L' },
    { ang: 0, dist: sample.features[2], lbl: 'Centre' },
    { ang: 0.25, dist: sample.features[3], lbl: 'Near R' },
    { ang: 0.62, dist: sample.features[4], lbl: 'Far R' },
  ];
  const speedKmh = Math.round(sample.features[5] * 115);
  const offsetM = (sample.features[6] * 7).toFixed(1);
  const headDeg = Math.round(sample.features[7] * 45);
  const mu = sample.features[8];
  const steerDeg = Math.round(sample.steer * 25);
  const thr = sample.throttle;

  return (
    <svg viewBox="0 0 460 190" className="w-full h-auto block bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px]" role="img" aria-label="Visual radar flashcard showing 5 distance beams, steering wheel angle, and gas or brake target">
      {/* Road corridor background */}
      <rect x="30" y="12" width="210" height="166" rx="8" fill="#121822" stroke="rgba(180,194,214,0.14)" />
      <line x1="135" y1="16" x2="135" y2="174" stroke="rgba(180,194,214,0.2)" strokeDasharray="6 6" />

      {/* 5 laser beams */}
      {rays.map((r) => {
        const len = 24 + r.dist * 96;
        const ex = 135 + Math.sin(r.ang) * len;
        const ey = 136 - Math.cos(r.ang) * len;
        const col = r.dist < 0.35 ? '#f43f5e' : r.dist < 0.65 ? '#f59e0b' : '#34d399';
        return (
          <g key={r.lbl}>
            <line x1="135" y1="136" x2={ex} y2={ey} stroke={col} strokeWidth="2.4" strokeLinecap="round" opacity="0.88" />
            <circle cx={ex} cy={ey} r="3.2" fill={col} />
          </g>
        );
      })}

      {/* Mini car icon */}
      <g transform={`translate(${135 + sample.features[6] * 50}, 140) rotate(${headDeg * 0.4})`}>
        <rect x="-12" y="-19" width="24" height="38" rx="5" fill="#090d13" stroke="#38bdf8" strokeWidth="2" />
        <rect x="-8" y="-13" width="16" height="9" rx="2" fill="#38bdf8" />
      </g>

      {/* Right side: Plain readout + target action */}
      <text x="260" y="34" fill="#d98a4a" fontSize="11" fontFamily="JetBrains Mono, monospace" fontWeight="700">
        WHAT SENSORS SEE
      </text>
      <text x="260" y="56" fill="#dbe6f5" fontSize="12.5" fontFamily="Inter, sans-serif">
        Speed: {speedKmh} km/h · Grip μ = {mu.toFixed(2)}
      </text>
      <text x="260" y="76" fill="#dbe6f5" fontSize="12.5" fontFamily="Inter, sans-serif">
        Lane offset: {offsetM} m · Heading: {headDeg}°
      </text>

      <line x1="260" y1="92" x2="438" y2="92" stroke="rgba(180,194,214,0.16)" />
      <text x="260" y="114" fill="#4ade80" fontSize="11" fontFamily="JetBrains Mono, monospace" fontWeight="700">
        CORRECT ANSWER TO COPY
      </text>

      {/* Steering wheel dial */}
      <g transform="translate(292, 148)">
        <circle r="21" fill="#121822" stroke="#f2f4f8" strokeWidth="2.5" />
        <g transform={`rotate(${steerDeg * 2.2})`}>
          <line x1="-18" y1="0" x2="18" y2="0" stroke="#38bdf8" strokeWidth="3" />
          <line x1="0" y1="0" x2="0" y2="-19" stroke="#d98a4a" strokeWidth="3" />
        </g>
        <text x="0" y="33" textAnchor="middle" fill="#b6c2d4" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {steerDeg > 2 ? `Right ${steerDeg}°` : steerDeg < -2 ? `Left ${Math.abs(steerDeg)}°` : 'Straight'}
        </text>
      </g>

      {/* Pedal bar */}
      <g transform="translate(342, 128)">
        <text x="0" y="10" fill="#b6c2d4" fontSize="11" fontFamily="Inter, sans-serif">
          {thr >= 0 ? `Gas ${Math.round(thr * 100)}%` : `Brake ${Math.round(Math.abs(thr) * 100)}%`}
        </text>
        <rect x="0" y="18" width="96" height="12" rx="4" fill="#171f2c" />
        <rect
          x="0"
          y="18"
          width={Math.min(96, Math.abs(thr) * 96)}
          height="12"
          rx="4"
          fill={thr >= 0 ? '#34d399' : '#f43f5e'}
        />
      </g>
    </svg>
  );
}

/** Interactive SVG showing the 9 -> N -> 2 neural architecture. */
function BrainArchitectureSvg({ hiddenSize }: { hiddenSize: number }) {
  const [hovered, setHovered] = useState<'in' | 'hid' | 'out' | 'w' | null>(null);
  const shownHidden = Math.min(8, hiddenSize);
  const inLabels = ['Far L', 'Near L', 'Centre', 'Near R', 'Far R', 'Speed', 'Offset', 'Yaw', 'Grip μ'];

  const notes: Record<string, string> = {
    in: 'Inputs: 9 live numbers describing what Unit 404 sees right now.',
    hid: `Hidden Layer (${hiddenSize} neurons): combines inputs using tanh() curves to spot patterns like "centre blocked, right open."`,
    out: 'Outputs: 2 numbers between −1 and +1 for Steering Wheel and Gas/Brake Pedal.',
    w: 'Weights & Biases: adjustable knobs that training nudges slightly after every mistake so predictions improve.',
  };

  return (
    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5">
      <svg viewBox="0 0 480 210" className="w-full h-auto block" role="img" aria-label={`Neural network diagram with 9 inputs, ${hiddenSize} hidden neurons, and 2 outputs`}>
        {/* Sample connecting wires */}
        {Array.from({ length: 9 }).map((_, ii) => {
          const y1 = 18 + ii * 21;
          return Array.from({ length: shownHidden }).map((__, hi) => {
            const y2 = 24 + (hi / Math.max(1, shownHidden - 1)) * 160;
            return (
              <line
                key={`ih-${ii}-${hi}`}
                x1="96"
                y1={y1}
                x2="236"
                y2={y2}
                stroke="rgba(167, 139, 250, 0.22)"
                strokeWidth="1"
                onMouseEnter={() => setHovered('w')}
                onClick={() => setHovered('w')}
              />
            );
          });
        })}
        {Array.from({ length: shownHidden }).map((_, hi) => {
          const y1 = 24 + (hi / Math.max(1, shownHidden - 1)) * 160;
          return [72, 138].map((y2, oi) => (
            <line
              key={`ho-${hi}-${oi}`}
              x1="244"
              y1={y1}
              x2="386"
              y2={y2}
              stroke="rgba(52, 211, 153, 0.3)"
              strokeWidth="1.2"
              onMouseEnter={() => setHovered('w')}
              onClick={() => setHovered('w')}
            />
          ));
        })}

        {/* Input column */}
        {inLabels.map((lbl, i) => {
          const y = 18 + i * 21;
          return (
            <g key={lbl} onMouseEnter={() => setHovered('in')} onClick={() => setHovered('in')} className="cursor-pointer">
              <text x="80" y={y + 4} textAnchor="end" fill="#b6c2d4" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {lbl}
              </text>
              <circle cx="92" cy={y} r="5.5" fill="#090d13" stroke="#38bdf8" strokeWidth="2" />
            </g>
          );
        })}

        {/* Hidden column */}
        {Array.from({ length: shownHidden }).map((_, hi) => {
          const y = 24 + (hi / Math.max(1, shownHidden - 1)) * 160;
          return (
            <circle
              key={`h-${hi}`}
              cx="240"
              cy={y}
              r="7.5"
              fill="#090d13"
              stroke="#a78bfa"
              strokeWidth="2.2"
              onMouseEnter={() => setHovered('hid')}
              onClick={() => setHovered('hid')}
              className="cursor-pointer"
            />
          );
        })}
        <text x="240" y="203" textAnchor="middle" fill="#c4b5fd" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
          {hiddenSize} hidden {hiddenSize > 8 ? `(showing ${shownHidden})` : 'neurons'} · tanh
        </text>

        {/* Output column */}
        {[
          { y: 72, lbl: 'Steer' },
          { y: 138, lbl: 'Pedal' },
        ].map((o) => (
          <g key={o.lbl} onMouseEnter={() => setHovered('out')} onClick={() => setHovered('out')} className="cursor-pointer">
            <circle cx="390" cy={o.y} r="8" fill="#090d13" stroke="#34d399" strokeWidth="2.2" />
            <text x="406" y={o.y + 4} fill="#f2f4f8" fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif">
              {o.lbl}
            </text>
          </g>
        ))}
      </svg>

      <div className="mt-2 px-3 py-2 bg-[#121822] border border-[rgba(180,194,214,0.14)] rounded-[5px] text-[12.5px] text-[#b6c2d4]">
        {hovered ? notes[hovered] : 'Tap or hover any column (Inputs, Hidden, Outputs, or Wires) for a plain-English explanation.'}
      </div>
    </div>
  );
}

interface LossPoint {
  epoch: number;
  trainLoss: number;
  valLoss: number;
}

export function CloneLabPage() {
  useDocumentTitle('Clone Lab — DriverNotFound');
  const cloneModel = useAppStore((s) => s.cloneModel);
  const setCloneModel = useAppStore((s) => s.setCloneModel);
  const recordedSessions = useAppStore((s) => s.recordedSessions);
  const addRecordedSession = useAppStore((s) => s.addRecordedSession);
  const deleteRecordedSession = useAppStore((s) => s.deleteRecordedSession);
  const [pendingImportDrive, setPendingImportDrive] = useState<RecordedDriveSession | null>(null);

  const [guidedMode, setGuidedMode] = useState<boolean>(readGuidePref);
  const [step, setStep] = useState(0);
  const [sampleIdx, setSampleIdx] = useState(0);

  const [includeSynthetic, setIncludeSynthetic] = useState(true);
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [daggerSamples, setDaggerSamples] = useState<CloneSample[]>([]);
  const [daggerStats, setDaggerStats] = useState<{
    beforeVal: number | null;
    beforeSurvived: number;
    seedsTested: number;
    avgDistanceM: number;
    addedCount: number;
  } | null>(null);
  const [daggerRunning, setDaggerRunning] = useState(false);

  const [starterSamples, setStarterSamples] = useState<CloneSample[]>(() =>
    buildStarterDataset().map((s) => ({ ...s, source: 'synthetic' as const }))
  );
  const [rescueAdded, setRescueAdded] = useState(0);
  const [hiddenSize, setHiddenSize] = useState(12);
  const [epochs, setEpochs] = useState(40);
  const [lr, setLr] = useState(0.02);
  const [mirrorAugment, setMirrorAugment] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [training, setTraining] = useState(false);
  const [workerError, setWorkerError] = useState('');
  const [curve, setCurve] = useState<LossPoint[]>([]);
  const [splitInfo, setSplitInfo] = useState<{ train: number; val: number; effective: number } | null>(null);
  const [prevValLoss, setPrevValLoss] = useState<number | null>(null);
  const [lastValLoss, setLastValLoss] = useState<number | null>(null);
  const [status, setStatus] = useState('Ready — uses a real 80/20 Train/Validation split running in the background so the page stays smooth.');
  const workerRef = useRef<Worker | null>(null);
  const dsFileRef = useRef<HTMLInputElement | null>(null);

  // Combined active training dataset honoring user selections
  const samples = useMemo<CloneSample[]>(() => {
    const out: CloneSample[] = [];
    if (includeSynthetic) out.push(...starterSamples);
    for (const sess of recordedSessions) {
      if (selectedSessionIds.includes(sess.id)) {
        for (const f of sess.frames) {
          out.push({
            features: [...f.features],
            steer: f.steer,
            throttle: f.throttle,
            source: 'human',
          });
        }
      }
    }
    out.push(...daggerSamples);
    return out;
  }, [includeSynthetic, starterSamples, recordedSessions, selectedSessionIds, daggerSamples]);

  // Action distribution histogram for Dataset Manager honesty
  const actionHist = useMemo(() => {
    let left = 0, straight = 0, right = 0, brake = 0, gas = 0;
    for (const s of samples) {
      if (s.steer < -0.15) left++;
      else if (s.steer > 0.15) right++;
      else straight++;
      if (s.throttle < -0.15) brake++;
      else gas++;
    }
    return { left, straight, right, brake, gas, total: Math.max(1, samples.length) };
  }, [samples]);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  const toggleGuide = () => {
    const next = !guidedMode;
    setGuidedMode(next);
    try {
      localStorage.setItem(GUIDE_LS_KEY, next ? 'guided' : 'expert');
    } catch {
      // Ignore storage errors
    }
  };

  const activeClonePolicy = useMemo(() => {
    const net = cloneModel ? Float32Mlp.deserialize(cloneModel) : null;
    return makeClonePolicy(net);
  }, [cloneModel]);

  const injectDaggerRescue = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    // Clearly labelled Intro Synthetic Rescue Demo (4 targeted edge flashcards)
    const rescue: CloneSample[] = [
      { features: [0.9, 0.9, 0.85, 0.9, 0.9, 0.5, 0.85, 0.25, 0.85], steer: -0.78, throttle: 0.2, source: 'synthetic' },
      { features: [0.9, 0.9, 0.85, 0.9, 0.9, 0.5, -0.85, -0.25, 0.85], steer: 0.78, throttle: 0.2, source: 'synthetic' },
      { features: [0.8, 0.75, 0.2, 0.9, 0.9, 0.65, 0.1, 0, 0.45], steer: 0.55, throttle: -0.9, source: 'synthetic' },
      { features: [0.9, 0.9, 0.2, 0.75, 0.8, 0.65, -0.1, 0, 0.45], steer: -0.55, throttle: -0.9, source: 'synthetic' },
    ];
    setStarterSamples((s) => [...s, ...rescue]);
    setRescueAdded((c) => c + rescue.length);
    setStatus(`Added ${rescue.length} Intro Synthetic Rescue flashcards — retrain to compare validation error!`);
  };

  /** True rollout-based DAgger loop: runs trained student MLP on real highway seeds, labels visited drift states with classicalMathPolicy! */
  const runRealDaggerRollout = () => {
    const activeModel = cloneModel;
    if (!activeModel) {
      setStatus('Train Echo · Behaviour Cloning first (Step 4) before running a real DAgger rollout!');
      return;
    }
    audioEngine.unlock();
    audioEngine.playClick();
    setWorkerError('');
    setDaggerRunning(true);
    setStatus('Rolling out your trained MLP to collect & expert-label real drifted states…');
    workerRef.current?.terminate();
    const w = new Worker(new URL('../workers/training.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    w.onerror = (err) => {
      setDaggerRunning(false);
      setWorkerError(err.message || 'DAgger rollout worker failed.');
      w.terminate();
    };
    w.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as {
        type: string;
        samples?: CloneSample[];
        seedsTested?: number;
        survivedCount?: number;
        avgDistanceM?: number;
      };
      if (msg.type === 'dagger-done' && msg.samples) {
        setDaggerSamples((prev) => [...prev, ...msg.samples!]);
        setDaggerStats({
          beforeVal: lastValLoss,
          beforeSurvived: msg.survivedCount ?? 0,
          seedsTested: msg.seedsTested ?? 3,
          avgDistanceM: msg.avgDistanceM ?? 0,
          addedCount: msg.samples.length,
        });
        setDaggerRunning(false);
        setStatus(
          `DAgger collected ${msg.samples.length} expert-labelled visited states (survived ${msg.survivedCount}/${msg.seedsTested}, avg ${msg.avgDistanceM}m). Retrain now!`
        );
        audioEngine.playGoalChime();
        w.terminate();
      }
    };
    w.postMessage({
      type: 'dagger-rollout',
      model: activeModel,
      seeds: [404101, 404202, 404303],
      maxSamples: 36,
    });
  };

  const handleExportDatasetJson = () => {
    const payload = JSON.stringify({ format: 'dnf-clone-dataset-v1', samples }, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dnf-clone-dataset-${samples.length}f.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${samples.length} training frames as JSON.`);
  };

  const handleImportDatasetJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || file.size > 4 * 1024 * 1024) return;
    try {
      const parsed = JSON.parse(await file.text()) as { samples?: unknown[] };
      if (!Array.isArray(parsed.samples)) {
        setStatus('Invalid dataset JSON (missing samples array).');
        return;
      }
      const frames = parsed.samples
        .filter((item): item is CloneSample => {
          if (!item || typeof item !== 'object') return false;
          const obj = item as CloneSample;
          return (
            Array.isArray(obj.features) &&
            obj.features.length === 9 &&
            obj.features.every((v) => typeof v === 'number' && Number.isFinite(v)) &&
            typeof obj.steer === 'number' &&
            Number.isFinite(obj.steer) &&
            typeof obj.throttle === 'number' &&
            Number.isFinite(obj.throttle)
          );
        })
        .slice(0, 1200)
        .map((s) => ({
          features: s.features.map((v) => Math.max(-2, Math.min(2, v))),
          steer: Math.max(-1, Math.min(1, s.steer)),
          throttle: Math.max(-1, Math.min(1, s.throttle)),
          speedKmh: 0,
          mu: s.features[8] ?? 0.85,
          weather: 'dry' as const,
          seed: 0,
          timestampMs: 0,
        }));
      if (frames.length === 0) {
        setStatus('No valid 9-feature samples found in JSON.');
        return;
      }
      const id = `imp-${Date.now()}`;
      const newSession: RecordedDriveSession = {
        id,
        label: `Imported · ${frames.length}f`,
        corridorId: 'hyderabad-orr',
        weather: 'dry',
        seed: 0,
        createdAt: new Date().toISOString(),
        frames,
      };
      if (recordedSessions.length >= MAX_RECORDED_SESSIONS) {
        setPendingImportDrive(newSession);
        setStatus('All 20 drive slots are full. Choose which drive to replace or cancel.');
      } else {
        addRecordedSession(newSession);
        setSelectedSessionIds((prev) => [...prev, id]);
        setStatus(`Imported ${frames.length} validated frames into Dataset Manager!`);
      }
    } catch {
      setStatus('Failed to parse dataset JSON.');
    }
  };

  const startTraining = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    setWorkerError('');
    if (lastValLoss !== null) setPrevValLoss(lastValLoss);

    workerRef.current?.terminate();
    const w = new Worker(new URL('../workers/training.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    setTraining(true);
    setCurve([]);
    setStatus('Splitting 80% Train / 20% Locked Validation and running Adam...');

    w.onerror = (err) => {
      setTraining(false);
      setWorkerError(err.message || 'Training worker stopped unexpectedly. Try resetting parameters and running again.');
      w.terminate();
    };

    w.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as {
        type: string;
        trainLoss?: number;
        valLoss?: number;
        curve?: LossPoint[];
        model?: SerializedMlp;
        sampleCount?: number;
        trainCount?: number;
        valCount?: number;
        finalTrainLoss?: number;
        finalValLoss?: number;
      };
      if (msg.type === 'progress' && msg.curve) {
        setCurve(msg.curve);
        setStatus(
          `Train MSE ${(msg.trainLoss ?? 0).toFixed(4)} · Unseen Val MSE ${(msg.valLoss ?? 0).toFixed(4)}`
        );
      } else if (msg.type === 'done' && msg.model) {
        setCurve(msg.curve ?? []);
        setCloneModel(msg.model);
        setSplitInfo({
          train: msg.trainCount ?? 0,
          val: msg.valCount ?? 0,
          effective: msg.sampleCount ?? 0,
        });
        setLastValLoss(msg.finalValLoss ?? 0);
        setTraining(false);
        audioEngine.playGoalChime();
        setStatus(
          `Saved Echo! Train error ${(msg.finalTrainLoss ?? 0).toFixed(4)} · Unseen error ${(msg.finalValLoss ?? 0).toFixed(4)}`
        );
        w.terminate();
      }
    };

    w.postMessage({
      type: 'train',
      samples,
      epochs,
      hiddenSize,
      lr,
      l2Decay: 1e-4,
      mirrorAugment,
      seed: 404123,
    });
  };

  const maxLoss = Math.max(0.22, ...curve.flatMap((c) => [c.trainLoss, c.valLoss]));
  const startLoss = curve[0]?.valLoss ?? 0;
  const endLoss = curve[curve.length - 1]?.valLoss ?? 0;
  const endTrain = curve[curve.length - 1]?.trainLoss ?? 0;
  const dropPct = startLoss > 1e-5 ? Math.round(((startLoss - endLoss) / startLoss) * 100) : 0;

  let diagnosis = 'Press "Train & Save Echo" to watch training and unseen road error drop.';
  if (curve.length > 2) {
    if (endLoss > endTrain * 1.45 && endLoss > 0.03) {
      diagnosis = `Validation error (${endLoss.toFixed(4)}) is noticeably higher than training error (${endTrain.toFixed(4)}) — the brain is memorizing flashcards instead of generalizing. More diverse rescue data beats more epochs!`;
    } else if (dropPct >= 50) {
      diagnosis = `Unseen validation error dropped ${dropPct}% cleanly (${startLoss.toFixed(4)} → ${endLoss.toFixed(4)}). Test it live on the track next — low MSE alone never guarantees zero crashes!`;
    } else {
      diagnosis = `Error shifted ${dropPct}% (${startLoss.toFixed(4)} → ${endLoss.toFixed(4)}). Try nudging epochs or step size slightly, then test on the live road.`;
    }
  }

  const currentSample = samples[Math.min(samples.length - 1, Math.max(0, sampleIdx))];
  const isRescueSample = sampleIdx >= 64;

  const controlsPanel = (
    <div className="reticle p-4 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-mono-tab text-[10.5px] text-[#a78bfa] uppercase font-bold">
          Step 1 · Train Echo ({samples.length} Flashcards)
        </span>
        <span className="font-mono-tab text-[10px] text-[#8e9cb2]">
          {splitInfo ? `${splitInfo.train} train / ${splitInfo.val} locked val` : '80% train / 20% locked val'}
        </span>
      </div>

      <button type="button" onClick={startTraining} disabled={training} className="dnf-btn dnf-signal-go w-full !min-h-[48px] !text-[14px]">
        <Play className="w-4 h-4 fill-current" />
        {training ? 'Training in background...' : 'Train & Save Echo →'}
      </button>

      <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] overflow-hidden">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-2.5 min-h-[40px] bg-transparent border-0 text-[12.5px] text-[#dbe6f5] font-medium cursor-pointer"
          aria-expanded={advancedOpen}
        >
          <span>Advanced Tuning (Brain size, rounds, speed)</span>
          <ChevronDown className={`w-4 h-4 text-[#8e9cb2] transition-transform duration-200 ${advancedOpen ? 'rotate-180' : ''}`} />
        </button>
        <div className="dnf-accordion" data-open={advancedOpen ? 'true' : 'false'}>
          <div>
            <div className="px-3 pb-3.5 pt-1 flex flex-col gap-3.5 border-t border-[rgba(180,194,214,0.1)]">
              <label className="block">
                <div className="flex justify-between text-[13px] text-[#f2f4f8]">
                  <span>Hidden Neurons (Brain Size)</span>
                  <strong className="font-mono-tab">{hiddenSize}</strong>
                </div>
                <span className="block text-[12px] text-[#8e9cb2] mb-0.5">
                  More neurons learn trickier situations, but too many can memorize noise.
                </span>
                <input type="range" className="dnf-dial" min={6} max={24} step={2} value={hiddenSize} onChange={(e) => setHiddenSize(Number(e.target.value))} />
              </label>

              <label className="block">
                <div className="flex justify-between text-[13px] text-[#f2f4f8]">
                  <span>Training Rounds (Epochs)</span>
                  <strong className="font-mono-tab">{epochs}</strong>
                </div>
                <span className="block text-[12px] text-[#8e9cb2] mb-0.5">
                  How many full passes the network makes through the training flashcards.
                </span>
                <input type="range" className="dnf-dial" min={15} max={120} step={5} value={epochs} onChange={(e) => setEpochs(Number(e.target.value))} />
              </label>

              <label className="block">
                <div className="flex justify-between text-[13px] text-[#f2f4f8]">
                  <span>Step Size (Learning Rate η)</span>
                  <strong className="font-mono-tab">{lr.toFixed(3)}</strong>
                </div>
                <span className="block text-[12px] text-[#8e9cb2] mb-0.5">
                  Too small learns slowly; too large overshoots and bounces around.
                </span>
                <input type="range" className="dnf-dial" min={0.005} max={0.06} step={0.005} value={lr} onChange={(e) => setLr(Number(e.target.value))} />
              </label>

              <div>
                <button
                  type="button"
                  onClick={() => setMirrorAugment((m) => !m)}
                  className={`dnf-btn w-full ${mirrorAugment ? 'dnf-btn-emerald' : ''}`}
                >
                  Left↔Right Mirroring (Training Split Only): {mirrorAugment ? 'ON' : 'OFF'}
                </button>
                <span className="block text-[11.5px] text-[#8e9cb2] mt-1">
                  Flips training examples horizontally so the AI handles left and right dodges fairly — never leaks validation copies into training!
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {workerError && (
        <div className="bg-[#f43f5e]/12 border border-[#f43f5e]/45 text-[#fecdd3] text-[12.5px] p-3 rounded-[6px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>{workerError}</div>
        </div>
      )}

      <div className="font-mono-tab text-[11.5px] text-[#4ade80] bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2.5 rounded-[5px]">
        {status}
      </div>
    </div>
  );

  const lossChartPanel = (
    <div className="reticle p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-tab text-[10.5px] uppercase text-[#7dd3fc] font-bold">
          Real Train vs. Unseen Validation Error (MSE)
        </span>
        <div className="flex items-center gap-3 text-[11.5px]">
          <span className="flex items-center gap-1.5 text-[#c4b5fd]">
            <span className="w-3 h-[3px] bg-[#a78bfa] rounded-full" /> Train Split
          </span>
          <span className="flex items-center gap-1.5 text-[#f5b982]">
            <span className="w-3 h-[3px] bg-[#d98a4a] rounded-full" /> Locked Val
          </span>
        </div>
      </div>

      <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[6px] p-2.5">
        <svg viewBox="0 0 420 200" className="w-full h-auto block" role="img" aria-label="Training and Validation MSE loss curves over epochs">
          <line x1="40" y1="166" x2="404" y2="166" stroke="rgba(180,194,214,0.28)" strokeWidth="1" />
          <line x1="40" y1="14" x2="40" y2="166" stroke="rgba(180,194,214,0.28)" strokeWidth="1" />
          <text x="35" y="20" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            {maxLoss.toFixed(2)}
          </text>
          <text x="35" y="168" textAnchor="end" fill="#8e9cb2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            0.00
          </text>
          <text x="222" y="190" textAnchor="middle" fill="#8e9cb2" fontSize="10" fontFamily="Inter, sans-serif">
            Training Rounds (1 → {epochs}) · Lower MSE = Closer Predictions
          </text>
          {curve.length > 1 ? (
            <>
              <polyline
                fill="none"
                stroke="#a78bfa"
                strokeWidth="2.4"
                points={curve
                  .map((pt, i) => `${40 + (i / Math.max(1, curve.length - 1)) * 362},${164 - (pt.trainLoss / maxLoss) * 144}`)
                  .join(' ')}
              />
              <polyline
                fill="none"
                stroke="#d98a4a"
                strokeWidth="2.4"
                strokeDasharray="5 4"
                points={curve
                  .map((pt, i) => `${40 + (i / Math.max(1, curve.length - 1)) * 362},${164 - (pt.valLoss / maxLoss) * 144}`)
                  .join(' ')}
              />
            </>
          ) : (
            <text x="222" y="96" fill="#8e9cb2" fontSize="11.5" fontFamily="Inter, sans-serif" textAnchor="middle">
              Train the network to see real Train &amp; Validation curves
            </text>
          )}
        </svg>
      </div>

      <p className="prose-workshop text-[13.5px] m-0 bg-[#090d13] border-l-2 border-[#d98a4a] px-3 py-2 rounded-r-[4px]">
        {diagnosis}
      </p>

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2.5 rounded-[5px]">
          <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">Architecture</div>
          <div className="font-mono-tab text-[13.5px] font-bold">9 → {hiddenSize} → 2</div>
        </div>
        <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2.5 rounded-[5px]">
          <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">Val MSE</div>
          <div className="font-mono-tab text-[13.5px] font-bold text-[#f5b982]">
            {lastValLoss !== null ? lastValLoss.toFixed(4) : '—'}
          </div>
        </div>
        <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-2.5 rounded-[5px]">
          <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">Saved</div>
          <div className="font-mono-tab text-[13.5px] font-bold text-[#4ade80]">
            {cloneModel ? 'Saved on device' : 'Pending'}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen grid-bg text-[#f2f4f8]">
      <TopBar subtitle="Clone Lab · Guided Neural Training & DAgger" />

      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 py-7 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono-tab text-[10.5px] text-[#c4b5fd] uppercase tracking-[0.09em] flex items-center gap-1.5 mb-2">
              <Cpu className="w-3.5 h-3.5" /> Real Float32Array Neural Network <TermBadge termId="dagger" />
            </div>
            <h1 className="font-display text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] m-0">
              Train Echo · Behaviour Cloning (Clone Lab)
            </h1>
            <p className="prose-workshop max-w-[60ch] mt-1.5 mb-0">
              <strong>What you&apos;re building:</strong> a small brain that copies human driving examples. <strong>Try first:</strong> press <em>Train &amp; Save Echo</em> — lower error means it copies steering more accurately.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={toggleGuide} className="dnf-btn">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {guidedMode ? 'Skip Guide / Expert View' : 'Open 7-Step Guide'}
            </button>
            <Link to="/play?mode=battle" className="dnf-btn dnf-btn-cyan">
              Race Echo <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {recordedSessions.length > 0 && (
          <ProfessorDirectorBar
            compact
            message={getDirectorMessage({
              route: '/clone',
              currentStep: getCurrentJourneyStep({
                completedUnits: [],
                missionStars: {},
                hasCloneModel: Boolean(cloneModel),
                hasNeatChampion: false,
                hasPpoModel: false,
              }),
              recordedSamplesCount: recordedSessions.reduce((a, s) => a + s.frames.length, 0),
            })}
            onAction={(msg) => {
              if (msg.actionKind === 'train-clone') startTraining();
            }}
          />
        )}

        {/* Guided 7-Step Flow */}
        {guidedMode ? (
          <div className="flex flex-col gap-4">
            <div className="bg-[#0c1017] border border-[rgba(180,194,214,0.14)] rounded-[8px] p-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex gap-1 min-w-max">
                {CLONE_STEPS.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStep(idx)}
                    className={`px-3 py-2 min-h-[38px] rounded-[6px] border text-[12px] cursor-pointer whitespace-nowrap transition-colors ${
                      step === idx
                        ? 'bg-[#171f2c] border-[#d98a4a] text-[#f2f4f8] font-semibold'
                        : 'bg-transparent border-transparent text-[#8e9cb2] hover:text-[#f2f4f8]'
                    }`}
                  >
                    {st.short}
                  </button>
                ))}
              </div>
              <div className="h-[2px] bg-white/[0.06] rounded-full mt-2 overflow-hidden">
                <div className="h-full progress-fill bg-[#d98a4a]" style={{ width: `${((step + 1) / CLONE_STEPS.length) * 100}%` }} />
              </div>
            </div>

            <div key={step} className="anim-enter workshop-card p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-[21px] font-bold m-0">{CLONE_STEPS[step].title}</h2>
                <span className="font-mono-tab text-[11px] text-[#8e9cb2]">Step {step + 1} / 7</span>
              </div>

              {step === 0 && (
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-3 prose-workshop">
                    <p className="m-0">
                      Imagine teaching a new driver using <strong className="text-[#f2f4f8]">flashcards</strong>. The front shows what the car&apos;s sensors see right now. The back shows the steering turn and gas/brake pedal a careful driver picked.
                    </p>
                    <p className="m-0">
                      That is <strong className="text-[#f2f4f8]">Behavioral Cloning</strong>: no hand-written highway rules—just a tiny math brain nudging its weights after every wrong guess.
                    </p>
                    <div className="bg-[#090d13] border border-[#f59e0b]/35 rounded-[6px] p-3 text-[13.5px] text-[#fcd34d]">
                      <strong>Honest note:</strong> Our 64 starter flashcards are synthetic teaching examples — not real human drives yet. In Step 7 you can record real manual drives from the Proving Ground!
                    </div>
                  </div>
                  <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[8px] p-4 flex flex-col justify-center gap-2.5 text-[14px]">
                    <div className="flex items-center gap-2.5 text-[#7dd3fc]"><span className="font-mono-tab font-bold">1.</span> Look at a driving flashcard</div>
                    <div className="flex items-center gap-2.5 text-[#c4b5fd]"><span className="font-mono-tab font-bold">2.</span> Adjust the 9 → N → 2 neural brain</div>
                    <div className="flex items-center gap-2.5 text-[#f5b982]"><span className="font-mono-tab font-bold">3.</span> Check unseen validation error</div>
                    <div className="flex items-center gap-2.5 text-[#4ade80]"><span className="font-mono-tab font-bold">4.</span> Test live on real traffic &amp; rescue mistakes</div>
                  </div>
                </div>
              )}

              {step === 1 && currentSample && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tab text-[10.5px] px-2.5 py-1 rounded-[4px] border border-[#f59e0b]/45 bg-[#f59e0b]/12 text-[#fcd34d]">
                      {isRescueSample ? 'Synthetic Targeted Rescue Example' : 'Synthetic Teaching Examples (Not Real Human Driving Yet)'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSampleIdx((i) => Math.max(0, i - 1))}
                        disabled={sampleIdx === 0}
                        className="dnf-btn !min-h-[34px] !py-1 !px-2.5"
                        aria-label="Previous flashcard"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="font-mono-tab text-[12px] text-[#f2f4f8]">
                        Sample #{sampleIdx + 1} / {samples.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSampleIdx((i) => Math.min(samples.length - 1, i + 1))}
                        disabled={sampleIdx >= samples.length - 1}
                        className="dnf-btn !min-h-[34px] !py-1 !px-2.5"
                        aria-label="Next flashcard"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <FlashcardRadarSvg sample={currentSample} />
                </div>
              )}

              {step === 2 && (
                <div className="flex flex-col gap-3">
                  <label className="max-w-xs block">
                    <div className="flex justify-between text-[13px] text-[#f2f4f8]">
                      <span>Adjust Hidden Neurons</span>
                      <strong className="font-mono-tab">{hiddenSize}</strong>
                    </div>
                    <input type="range" className="dnf-dial" min={6} max={24} step={2} value={hiddenSize} onChange={(e) => setHiddenSize(Number(e.target.value))} />
                  </label>
                  <BrainArchitectureSvg hiddenSize={hiddenSize} />
                </div>
              )}

              {step === 3 && (
                <div className="grid md:grid-cols-2 gap-4">
                  {controlsPanel}
                  {lossChartPanel}
                </div>
              )}

              {step === 4 && (
                <div className="flex flex-col gap-4">
                  {lossChartPanel}
                  {curve.length === 0 && (
                    <button type="button" onClick={startTraining} disabled={training} className="dnf-btn dnf-btn-primary self-start">
                      <Play className="w-4 h-4 fill-current" /> Run Training Now
                    </button>
                  )}
                </div>
              )}

              {step === 5 && (
                <div className="flex flex-col gap-3">
                  <p className="prose-workshop m-0">
                    Low MSE error on flashcards does not guarantee safe driving. Watch your saved Echo drive real traffic below — if it crashes, open the debrief or jump to Step 7 to teach recovery!
                  </p>
                  <MiniTestTrack
                    policyId="clone"
                    policyFn={activeClonePolicy}
                    corridorId="hyderabad-orr"
                    weather="dry"
                    label={cloneModel ? `Your Trained Echo (${cloneModel.hiddenSize} hidden)` : 'Echo (Train in Step 4 First)'}
                    accentColor="#f4f7fb"
                    resetKey={cloneModel?.samplesTrained ?? 0}
                  />
                </div>
              )}

              {step === 6 && (
                <div className="flex flex-col gap-4">
                  <div className="bg-[#090d13] border border-[#d98a4a]/35 rounded-[8px] p-4">
                    <div className="font-mono-tab text-[10.5px] uppercase text-[#f5b982] mb-1">
                      Why Trained Cars Drift (Compounding Drift)
                    </div>
                    <p className="prose-workshop m-0">
                      A tiny steering mistake puts the car slightly off-center — a situation rarely seen in clean flashcards. One small error makes the next error bigger until the car leaves the lane. <strong className="text-[#f2f4f8]">DAgger</strong> fixes this by adding recovery examples from exactly those awkward spots!
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={runRealDaggerRollout}
                      disabled={daggerRunning || !cloneModel}
                      className="dnf-btn dnf-btn-cyan !py-3"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {daggerRunning ? 'Rolling out MLP…' : 'Run Real DAgger Rollout'}
                    </button>
                    <button type="button" onClick={injectDaggerRescue} className="dnf-btn dnf-btn-amber !py-3">
                      <Sparkles className="w-4 h-4" /> Intro Synthetic Rescue Demo (+{rescueAdded})
                    </button>
                  </div>

                  {daggerStats && (
                    <div className="bg-[#090d13] border border-[#38bdf8]/40 rounded-[6px] p-3 text-[12.5px] text-[#dbe6f5]">
                      <strong className="text-[#7dd3fc]">Real DAgger Rollout Result:</strong> Collected{' '}
                      <strong>{daggerStats.addedCount}</strong> expert-labelled visited states across{' '}
                      {daggerStats.seedsTested} wet-road seeds (survived{' '}
                      <strong>{daggerStats.beforeSurvived}/{daggerStats.seedsTested}</strong>, avg{' '}
                      <strong>{daggerStats.avgDistanceM}m</strong>). Press <em>Retrain &amp; Compare</em> below!
                    </div>
                  )}

                  {/* Recorded Drives & Dataset Manager */}
                  <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] rounded-[8px] p-3.5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tab text-[10.5px] uppercase text-[#4ade80] font-bold">
                        Recorded Drives &amp; Dataset Manager ({samples.length} Active Frames)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={handleExportDatasetJson} className="dnf-btn !min-h-[30px] !py-0.5 !px-2 !text-[11px]">
                          Export JSON
                        </button>
                        <button type="button" onClick={() => dsFileRef.current?.click()} className="dnf-btn !min-h-[30px] !py-0.5 !px-2 !text-[11px]">
                          Import JSON
                        </button>
                        <input ref={dsFileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportDatasetJson} />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[12px]">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#fcd34d] cursor-pointer">
                        <input type="checkbox" checked={includeSynthetic} onChange={(e) => setIncludeSynthetic(e.target.checked)} />
                        Synthetic Teaching Starter ({starterSamples.length}f)
                      </label>
                      {recordedSessions.map((sess) => {
                        const checked = selectedSessionIds.includes(sess.id);
                        return (
                          <span key={sess.id} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] border border-[#34d399]/40 bg-[#34d399]/10 text-[#a7f3d0]">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedSessionIds((prev) =>
                                  checked ? prev.filter((id) => id !== sess.id) : [...prev, sess.id]
                                )
                              }
                            />
                            <span>Human: {sess.label}</span>
                            <button
                              type="button"
                              onClick={() => {
                                deleteRecordedSession(sess.id);
                                setSelectedSessionIds((prev) => prev.filter((id) => id !== sess.id));
                              }}
                              className="bg-transparent border-0 text-[#fda4af] cursor-pointer px-1 text-[11px]"
                              aria-label={`Delete session ${sess.label}`}
                            >
                              ✕
                            </button>
                          </span>
                        );
                      })}
                      {recordedSessions.length === 0 && (
                        <Link to="/play?mode=manual" className="inline-flex items-center gap-1 text-[#7dd3fc] text-[12px] no-underline py-1.5">
                          <Gamepad2 className="w-3.5 h-3.5" /> Record real drives in Proving Ground Manual Mode →
                        </Link>
                      )}
                    </div>

                    {/* Steering / Pedal Action Distribution Histogram */}
                    <div className="grid grid-cols-5 gap-1.5 font-mono-tab text-[10px]">
                      {[
                        { lbl: 'Left', v: actionHist.left, c: '#38bdf8' },
                        { lbl: 'Straight', v: actionHist.straight, c: '#b6c2d4' },
                        { lbl: 'Right', v: actionHist.right, c: '#a78bfa' },
                        { lbl: 'Brake', v: actionHist.brake, c: '#f43f5e' },
                        { lbl: 'Gas', v: actionHist.gas, c: '#34d399' },
                      ].map((bar) => (
                        <div key={bar.lbl} className="bg-[#121822] rounded-[4px] p-1.5">
                          <div className="text-[#8e9cb2] flex justify-between">
                            <span>{bar.lbl}</span>
                            <span style={{ color: bar.c }}>{Math.round((bar.v / actionHist.total) * 100)}%</span>
                          </div>
                          <div className="h-1.5 bg-[#07090d] rounded-full mt-1 overflow-hidden">
                            <div className="h-full" style={{ width: `${Math.round((bar.v / actionHist.total) * 100)}%`, background: bar.c }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-3 rounded-[6px]">
                      <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">Previous Val MSE</div>
                      <div className="font-mono-tab text-[16px] font-bold text-[#b6c2d4]">
                        {prevValLoss !== null ? prevValLoss.toFixed(4) : '—'}
                      </div>
                    </div>
                    <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] p-3 rounded-[6px]">
                      <div className="font-mono-tab text-[10px] text-[#8e9cb2] uppercase">Latest Val MSE</div>
                      <div className="font-mono-tab text-[16px] font-bold text-[#f5b982]">
                        {lastValLoss !== null ? lastValLoss.toFixed(4) : '—'}
                      </div>
                    </div>
                    <button type="button" onClick={startTraining} disabled={training} className="dnf-btn dnf-btn-primary h-full">
                      <Play className="w-4 h-4 fill-current" /> Retrain &amp; Compare
                    </button>
                  </div>

                  <div className="text-[12.5px] text-[#8e9cb2] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#d98a4a]" />
                    Want to understand every equation? Jump to <Link to="/academy/module-4?unit=4.4" className="text-[#f5b982]">Unit 4.4 · Mini-Clone &amp; DAgger</Link>.
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-[rgba(180,194,214,0.12)]">
                <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="dnf-btn">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(CLONE_STEPS.length - 1, s + 1))}
                  disabled={step === CLONE_STEPS.length - 1}
                  className="dnf-btn dnf-btn-warm"
                >
                  Next Step <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Expert View: compact side-by-side controls + loss + live track */
          <div className="flex flex-col gap-4">
            <div className="grid md:grid-cols-[1fr_1.3fr] gap-4">
              {controlsPanel}
              {lossChartPanel}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={runRealDaggerRollout}
                disabled={daggerRunning || !cloneModel}
                className="dnf-btn dnf-btn-cyan"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {daggerRunning ? 'Rolling out…' : 'Run Real DAgger Rollout'}
              </button>
              <button type="button" onClick={injectDaggerRescue} className="dnf-btn dnf-btn-amber">
                <Sparkles className="w-3.5 h-3.5" /> Intro Synthetic Rescue Demo
              </button>
              <Link to="/play?mode=manual" className="dnf-btn">
                <Gamepad2 className="w-3.5 h-3.5" /> Record Human Drives
              </Link>
            </div>
            <MiniTestTrack
              policyId="clone"
              policyFn={activeClonePolicy}
              corridorId="hyderabad-orr"
              weather="dry"
              label="Live Echo Test Track"
              accentColor="#f4f7fb"
              resetKey={cloneModel?.samplesTrained ?? 0}
            />
          </div>
        )}
      </main>

      <DriveLimitModal
        open={pendingImportDrive !== null}
        sessions={recordedSessions}
        pendingLabel={pendingImportDrive?.label ?? 'Imported Drive'}
        onReplaceOldest={(oldestId) => {
          if (pendingImportDrive) {
            addRecordedSession(pendingImportDrive, oldestId);
            setSelectedSessionIds((prev) => [...prev.filter((x) => x !== oldestId), pendingImportDrive.id]);
            setStatus(`Replaced oldest drive and imported ${pendingImportDrive.frames.length} validated frames!`);
          }
          setPendingImportDrive(null);
        }}
        onDeleteSession={(id) => {
          deleteRecordedSession(id);
          setSelectedSessionIds((prev) => prev.filter((x) => x !== id));
        }}
        onSaveNow={() => {
          if (pendingImportDrive) {
            addRecordedSession(pendingImportDrive);
            setSelectedSessionIds((prev) => [...prev, pendingImportDrive.id]);
            setStatus(`Imported ${pendingImportDrive.frames.length} validated frames into Dataset Manager!`);
          }
          setPendingImportDrive(null);
        }}
        onCancel={() => {
          setPendingImportDrive(null);
          setStatus('Import canceled. All existing drives were kept.');
        }}
      />
    </div>
  );
}
