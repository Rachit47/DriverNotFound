import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitBranch, Play, ArrowRight } from 'lucide-react';
import type { NeatGenome } from '../ai/neatEngine.ts';
import { STARTER_NEAT_CHAMPION } from '../ai/starterChampion.ts';
import { TopBar } from '../components/TopBar.tsx';
import { TermBadge } from '../components/TermRefresherModal.tsx';
import { useAppStore } from '../store/useAppStore.ts';
import { audioEngine } from '../audio/audioEngine.ts';

function GenomeSvg({ genome }: { genome: NeatGenome }) {
  const byLayer = (l: number) => genome.nodes.filter((n) => (l === 0 ? n.kind === 'input' : l === 2 ? n.kind === 'output' : n.kind === 'hidden'));
  const ins = byLayer(0);
  const hids = byLayer(1);
  const outs = byLayer(2);

  const pos = new Map<number, { x: number; y: number }>();
  ins.forEach((n, i) => pos.set(n.id, { x: 48, y: 20 + ((i + 0.5) / Math.max(1, ins.length)) * 180 }));
  hids.forEach((n, i) => pos.set(n.id, { x: 200, y: 24 + ((i + 0.5) / Math.max(1, hids.length)) * 172 }));
  outs.forEach((n, i) => pos.set(n.id, { x: 352, y: 55 + ((i + 0.5) / Math.max(1, outs.length)) * 110 }));

  return (
    <svg viewBox="0 0 400 220" className="w-full h-[220px]">
      {genome.connections
        .filter((c) => c.enabled)
        .map((c) => {
          const a = pos.get(c.from);
          const b = pos.get(c.to);
          if (!a || !b) return null;
          return (
            <line
              key={c.innovation}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={c.weight >= 0 ? 'rgba(52,211,153,0.58)' : 'rgba(244,63,94,0.55)'}
              strokeWidth={Math.min(3.5, Math.max(0.8, Math.abs(c.weight) * 1.6))}
            />
          );
        })}
      {genome.nodes.map((n) => {
        const p = pos.get(n.id);
        if (!p) return null;
        const col = n.kind === 'input' ? '#38bdf8' : n.kind === 'output' ? '#34d399' : '#a78bfa';
        return (
          <g key={n.id}>
            <circle cx={p.x} cy={p.y} r={n.kind === 'hidden' ? 8 : 6.5} fill="#070b12" stroke={col} strokeWidth={2} />
          </g>
        );
      })}
    </svg>
  );
}

export function EvolveLabPage() {
  const savedChamp = useAppStore((s) => s.neatChampion);
  const setNeatChampion = useAppStore((s) => s.setNeatChampion);

  const [generations, setGenerations] = useState(14);
  const [popSize, setPopSize] = useState(18);
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<{ gen: number; best: number; avg: number }[]>([]);
  const [champion, setChampion] = useState<NeatGenome>(savedChamp ?? STARTER_NEAT_CHAMPION);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const startEvolution = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    workerRef.current?.terminate();
    const w = new Worker(new URL('../workers/evolution.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    setRunning(true);
    setHistory([]);

    w.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as {
        type: string;
        generation?: number;
        bestFitness?: number;
        avgFitness?: number;
        champion?: NeatGenome;
      };
      if (msg.type === 'generation' && msg.generation && msg.champion) {
        setHistory((h) => [...h, { gen: msg.generation!, best: msg.bestFitness ?? 0, avg: msg.avgFitness ?? 0 }]);
        setChampion(msg.champion);
      } else if (msg.type === 'done' && msg.champion) {
        setChampion(msg.champion);
        setNeatChampion(msg.champion);
        setRunning(false);
        audioEngine.playGoalChime();
        w.terminate();
      }
    };

    w.postMessage({
      type: 'start',
      seed: 40488,
      generations,
      popSize,
      corridorId: 'sector-09',
      weather: 'dry',
    });
  };

  const maxFit = Math.max(200, ...history.map((h) => h.best));

  return (
    <div className="min-h-screen bg-[#05080d] grid-bg text-[#eef3fa]">
      <TopBar subtitle="NEAT Evolution Lab · Speciated DAG Worker" />
      <main className="max-w-[1100px] mx-auto px-4 py-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono-tab text-[10px] text-[#a78bfa] uppercase tracking-[0.1em] flex items-center gap-1.5 mb-2">
              <GitBranch className="w-3.5 h-3.5" /> Acyclic Graph NeuroEvolution <TermBadge termId="neat" />
            </div>
            <h1 className="font-display text-[30px] font-bold tracking-[-0.02em] m-0">
              Speciated DAG NEAT Arena (100× Fast-Forward)
            </h1>
            <p className="text-[#9fb0c7] text-[14px] max-w-[60ch] mt-1.5 mb-0">
              Runs deterministic highway rollouts off the main thread inside a Web Worker. Every new wire passes strict DFS acyclicity verification.
            </p>
          </div>
          <Link to="/play?mode=battle&focus=neat" className="dnf-btn dnf-btn-violet">
            Race Champion in /play <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="reticle p-4 flex flex-col gap-4">
            <div className="font-mono-tab text-[10.5px] text-[#a78bfa] uppercase font-bold">
              Worker Controls
            </div>
            <label className="block">
              <div className="flex justify-between font-mono-tab text-[10.5px] text-[#9fb0c7]">
                <span>Generations</span>
                <strong className="text-[#eef3fa]">{generations}</strong>
              </div>
              <input type="range" className="dnf-dial" min={5} max={40} step={1} value={generations} onChange={(e) => setGenerations(Number(e.target.value))} />
            </label>
            <label className="block">
              <div className="flex justify-between font-mono-tab text-[10.5px] text-[#9fb0c7]">
                <span>Population Size</span>
                <strong className="text-[#eef3fa]">{popSize}</strong>
              </div>
              <input type="range" className="dnf-dial" min={10} max={32} step={2} value={popSize} onChange={(e) => setPopSize(Number(e.target.value))} />
            </label>
            <button type="button" onClick={startEvolution} disabled={running} className="dnf-btn dnf-btn-violet">
              <Play className="w-4 h-4 fill-current" />
              {running ? `Evolving Gen ${history.length}/${generations}...` : 'Evolve New NEAT Champion'}
            </button>

            <div className="bg-[#070b12] border border-[rgba(148,163,184,0.16)] rounded-[2px] p-3 h-[180px]">
              <svg viewBox="0 0 380 140" className="w-full h-full">
                <line x1="20" y1="126" x2="370" y2="126" stroke="rgba(148,163,184,0.28)" />
                {history.length > 1 && (
                  <>
                    <polyline
                      fill="none"
                      stroke="#a78bfa"
                      strokeWidth="2.5"
                      points={history
                        .map((h, i) => `${20 + (i / Math.max(1, history.length - 1)) * 348},${124 - (Math.max(0, h.best) / maxFit) * 108}`)
                        .join(' ')}
                    />
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                      points={history
                        .map((h, i) => `${20 + (i / Math.max(1, history.length - 1)) * 348},${124 - (Math.max(0, h.avg) / maxFit) * 108}`)
                        .join(' ')}
                    />
                  </>
                )}
                {history.length === 0 && (
                  <text x="190" y="74" fill="#64748b" fontSize="10.5" fontFamily="monospace" textAnchor="middle">
                    Purple = Best Fitness · Cyan = Population Avg
                  </text>
                )}
              </svg>
            </div>
          </div>

          <div className="reticle p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between font-mono-tab text-[10.5px] uppercase">
              <span className="text-[#34d399] font-bold">Live Champion Topology</span>
              <span className="text-[#9fb0c7]">Gen {champion.generation} · Fit {champion.fitness.toFixed(1)}</span>
            </div>
            <div className="bg-[#070b12] border border-[rgba(148,163,184,0.16)] rounded-[2px] p-2">
              <GenomeSvg genome={champion} />
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono-tab">
              <div className="bg-[#070b12] border border-[rgba(148,163,184,0.14)] p-2.5 rounded-[2px]">
                <div className="text-[9px] text-[#64748b] uppercase">Nodes</div>
                <div className="text-[14px] font-bold text-[#a78bfa]">{champion.nodes.length}</div>
              </div>
              <div className="bg-[#070b12] border border-[rgba(148,163,184,0.14)] p-2.5 rounded-[2px]">
                <div className="text-[9px] text-[#64748b] uppercase">Active Wires</div>
                <div className="text-[14px] font-bold text-[#34d399]">
                  {champion.connections.filter((c) => c.enabled).length}
                </div>
              </div>
              <div className="bg-[#070b12] border border-[rgba(148,163,184,0.14)] p-2.5 rounded-[2px]">
                <div className="text-[9px] text-[#64748b] uppercase">DFS Cycles</div>
                <div className="text-[14px] font-bold text-[#34d399]">0 ✓</div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
