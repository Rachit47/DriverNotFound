import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cpu, ArrowRight, Play, Sparkles } from 'lucide-react';
import type { CloneSample, SerializedMlp } from '../ai/behavioralCloning.ts';
import { TopBar } from '../components/TopBar.tsx';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { Mulberry32 } from '../core/prng.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { audioEngine } from '../audio/audioEngine.ts';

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

export function CloneLabPage() {
  const cloneModel = useAppStore((s) => s.cloneModel);
  const setCloneModel = useAppStore((s) => s.setCloneModel);

  const [samples, setSamples] = useState<CloneSample[]>(() => buildStarterDataset());
  const [hiddenSize, setHiddenSize] = useState(12);
  const [epochs, setEpochs] = useState(40);
  const [lr, setLr] = useState(0.02);
  const [mirrorAugment, setMirrorAugment] = useState(true);
  const [training, setTraining] = useState(false);
  const [curve, setCurve] = useState<{ epoch: number; loss: number }[]>([]);
  const [status, setStatus] = useState('Ready — Float32Array Backprop + Adam runs inside a Web Worker.');
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  const injectDaggerRescue = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    // Add off-center recovery demonstrations (DAgger!)
    const rescue: CloneSample[] = [
      { features: [0.9, 0.9, 0.85, 0.9, 0.9, 0.5, 0.85, 0.25, 0.85], steer: -0.78, throttle: 0.2 },
      { features: [0.9, 0.9, 0.85, 0.9, 0.9, 0.5, -0.85, -0.25, 0.85], steer: 0.78, throttle: 0.2 },
      { features: [0.8, 0.75, 0.2, 0.9, 0.9, 0.65, 0.1, 0, 0.45], steer: 0.55, throttle: -0.9 },
      { features: [0.9, 0.9, 0.2, 0.75, 0.8, 0.65, -0.1, 0, 0.45], steer: -0.55, throttle: -0.9 },
    ];
    setSamples((s) => [...s, ...rescue]);
    setStatus('Added 4 DAgger shoulder-recovery & emergency-brake demonstrations!');
  };

  const startTraining = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    workerRef.current?.terminate();
    const w = new Worker(new URL('../workers/training.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    setTraining(true);
    setCurve([]);
    setStatus('Training Float32Array MLP with Adam + L2 decay...');

    w.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as {
        type: string;
        loss?: number;
        curve?: { epoch: number; loss: number }[];
        model?: SerializedMlp;
        sampleCount?: number;
      };
      if (msg.type === 'progress' && msg.curve) {
        setCurve(msg.curve);
        setStatus(`Epoch loss: ${(msg.loss ?? 0).toFixed(4)}`);
      } else if (msg.type === 'done' && msg.model) {
        setCurve(msg.curve ?? []);
        setCloneModel(msg.model);
        setTraining(false);
        audioEngine.playGoalChime();
        setStatus(`Saved AI Twin (${msg.sampleCount} frames · final MSE ${msg.model.finalLoss.toFixed(4)}) to IndexedDB!`);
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

  const maxLoss = Math.max(0.25, ...curve.map((c) => c.loss));

  return (
    <div className="min-h-screen bg-[#05080d] grid-bg text-[#eef3fa]">
      <TopBar subtitle="Clone Lab · Float32Array MLP + Adam + DAgger" />

      <main className="max-w-[1100px] mx-auto px-4 py-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono-tab text-[10px] text-[#f4f7fb] uppercase tracking-[0.1em] flex items-center gap-1.5 mb-2">
              <Cpu className="w-3.5 h-3.5 text-[#a78bfa]" /> Zero-Dependency Neural Training <TermBadge termId="dagger" />
            </div>
            <h1 className="font-display text-[30px] font-bold tracking-[-0.02em] m-0">
              Your AI Twin (Behavioral Cloning &amp; DAgger)
            </h1>
            <p className="text-[#9fb0c7] text-[14px] max-w-[60ch] mt-1.5 mb-0">
              Train a real Float32Array neural network from scratch inside a browser Web Worker using exact backpropagation, Adam momentum, L2 decay, and left↔right mirror augmentation.
            </p>
          </div>
          <Link to="/play?mode=battle" className="dnf-btn dnf-btn-cyan">
            Race Your AI Twin <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid md:grid-cols-[1fr_1.3fr] gap-4">
          <div className="reticle p-4 flex flex-col gap-4">
            <div className="font-mono-tab text-[10.5px] text-[#a78bfa] uppercase font-bold">
              Training Controls · {samples.length} Base Frames ({mirrorAugment ? samples.length * 2 : samples.length} Effective)
            </div>

            <label className="block">
              <div className="flex justify-between font-mono-tab text-[10.5px] text-[#9fb0c7]">
                <span>Hidden Neurons</span>
                <strong className="text-[#eef3fa]">{hiddenSize}</strong>
              </div>
              <input type="range" className="dnf-dial" min={6} max={24} step={2} value={hiddenSize} onChange={(e) => setHiddenSize(Number(e.target.value))} />
            </label>

            <label className="block">
              <div className="flex justify-between font-mono-tab text-[10.5px] text-[#9fb0c7]">
                <span>Adam Epochs</span>
                <strong className="text-[#eef3fa]">{epochs}</strong>
              </div>
              <input type="range" className="dnf-dial" min={15} max={120} step={5} value={epochs} onChange={(e) => setEpochs(Number(e.target.value))} />
            </label>

            <label className="block">
              <div className="flex justify-between font-mono-tab text-[10.5px] text-[#9fb0c7]">
                <span>Learning Rate η</span>
                <strong className="text-[#eef3fa]">{lr.toFixed(3)}</strong>
              </div>
              <input type="range" className="dnf-dial" min={0.005} max={0.06} step={0.005} value={lr} onChange={(e) => setLr(Number(e.target.value))} />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMirrorAugment((m) => !m)}
                className={`dnf-btn flex-1 ${mirrorAugment ? 'dnf-btn-emerald' : ''}`}
              >
                L↔R Mirroring: {mirrorAugment ? 'ON' : 'OFF'}
              </button>
              <button type="button" onClick={injectDaggerRescue} className="dnf-btn dnf-btn-amber flex-1">
                <Sparkles className="w-3.5 h-3.5" /> + DAgger Rescue
              </button>
            </div>

            <button
              type="button"
              onClick={startTraining}
              disabled={training}
              className="dnf-btn dnf-btn-primary"
            >
              <Play className="w-4 h-4 fill-current" />
              {training ? 'Training in Web Worker...' : 'Train & Save AI Twin'}
            </button>

            <div className="font-mono-tab text-[11px] text-[#34d399] bg-[#070b12] border border-[rgba(148,163,184,0.16)] p-2.5 rounded-[2px]">
              {status}
            </div>
          </div>

          <div className="reticle p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between font-mono-tab text-[10.5px] uppercase">
              <span className="text-[#38bdf8] font-bold">Live MSE Loss Curve</span>
              {cloneModel && (
                <span className="text-[#34d399]">
                  Saved Twin: {cloneModel.hiddenSize} hid · loss {cloneModel.finalLoss.toFixed(4)}
                </span>
              )}
            </div>

            <div className="bg-[#070b12] border border-[rgba(148,163,184,0.16)] rounded-[2px] p-3 h-[240px]">
              <svg viewBox="0 0 400 180" className="w-full h-full">
                <line x1="28" y1="158" x2="390" y2="158" stroke="rgba(148,163,184,0.3)" strokeWidth="1" />
                <line x1="28" y1="12" x2="28" y2="158" stroke="rgba(148,163,184,0.3)" strokeWidth="1" />
                {curve.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#a78bfa"
                    strokeWidth="2.5"
                    points={curve
                      .map((pt, i) => {
                        const x = 28 + (i / Math.max(1, curve.length - 1)) * 362;
                        const y = 156 - (pt.loss / maxLoss) * 140;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                )}
                {curve.length === 0 && (
                  <text x="200" y="92" fill="#64748b" fontSize="11" fontFamily="monospace" textAnchor="middle">
                    Press &quot;Train &amp; Save AI Twin&quot; to watch live Backprop + Adam convergence
                  </text>
                )}
              </svg>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#070b12] border border-[rgba(148,163,184,0.14)] p-2.5 rounded-[2px]">
                <div className="font-mono-tab text-[9px] text-[#64748b] uppercase">Architecture</div>
                <div className="font-mono-tab text-[13px] font-bold">9 → {hiddenSize} → 2</div>
              </div>
              <div className="bg-[#070b12] border border-[rgba(148,163,184,0.14)] p-2.5 rounded-[2px]">
                <div className="font-mono-tab text-[9px] text-[#64748b] uppercase">Optimizer</div>
                <div className="font-mono-tab text-[13px] font-bold text-[#a78bfa]">Adam + L2</div>
              </div>
              <div className="bg-[#070b12] border border-[rgba(148,163,184,0.14)] p-2.5 rounded-[2px]">
                <div className="font-mono-tab text-[9px] text-[#64748b] uppercase">Persisted</div>
                <div className="font-mono-tab text-[13px] font-bold text-[#34d399]">
                  {cloneModel ? 'IndexedDB' : 'Pending'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
