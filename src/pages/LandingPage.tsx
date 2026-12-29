import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Play, AlertTriangle } from 'lucide-react';
import { TopBar } from '../components/TopBar.tsx';
import { ALL_MODULES } from '../academy/curriculum.ts';
import { CORRIDOR_LIST } from '../core/roadSpline.ts';
import { POLICY_META } from '../core/types.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { useAppStore } from '../store/useAppStore.ts';

function HyderabadTeaserCanvas({ coneNonce }: { coneNonce: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coneRef = useRef<{ active: boolean; y: number; lane: number }>({ active: false, y: 0, lane: 1 });

  useEffect(() => {
    if (coneNonce > 0) {
      coneRef.current = { active: true, y: 65, lane: coneNonce % 2 === 0 ? 1 : 0 };
      audioEngine.unlock();
      audioEngine.playSonar(coneRef.current.lane === 0 ? -0.5 : 0.4, 1.3);
    }
  }, [coneNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = 480;
    let h = 420;
    let t = 0;
    let egoLaneX = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(260, r.width);
      h = Math.max(300, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      t += 1 / 60;

      ctx.fillStyle = '#070b12';
      ctx.fillRect(0, 0, w, h);

      // Gentle sweeping curve offset simulating Hyderabad ORR
      const roadW = Math.min(240, w * 0.62);
      const curveAt = (py: number) => Math.sin((py / h) * 2.2 - t * 0.55) * 26;

      // Draw curved road asphalt ribbons
      for (let py = 0; py < h; py += 6) {
        const cx = w * 0.5 + curveAt(py);
        ctx.fillStyle = '#0f1724';
        ctx.fillRect(cx - roadW / 2, py, roadW, 7);
      }

      // Lane edges & dashes
      ctx.strokeStyle = 'rgba(148,163,184,0.34)';
      ctx.lineWidth = 2;
      [-roadW / 2, roadW / 2].forEach((off) => {
        ctx.beginPath();
        for (let py = 0; py <= h; py += 8) {
          const x = w * 0.5 + curveAt(py) + off;
          if (py === 0) ctx.moveTo(x, py);
          else ctx.lineTo(x, py);
        }
        ctx.stroke();
      });

      const scroll = (t * 165) % 44;
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1.5;
      [-roadW / 6, roadW / 6].forEach((off) => {
        for (let py = -44 + scroll; py < h; py += 44) {
          const x1 = w * 0.5 + curveAt(py) + off;
          const x2 = w * 0.5 + curveAt(py + 22) + off;
          ctx.beginPath();
          ctx.moveTo(x1, py);
          ctx.lineTo(x2, py + 22);
          ctx.stroke();
        }
      });

      // Cone surprise hazard
      const cone = coneRef.current;
      let targetOffset = 0;
      if (cone.active) {
        cone.y += 2.75;
        const coneOff = cone.lane === 0 ? -roadW / 3 : 0;
        const cx = w * 0.5 + curveAt(cone.y) + coneOff;
        if (cone.y < h * 0.72) {
          targetOffset = cone.lane === 0 ? roadW / 3 : -roadW / 3;
        }
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(cx, cone.y - 11);
        ctx.lineTo(cx + 10, cone.y + 8);
        ctx.lineTo(cx - 10, cone.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(245,158,11,0.45)';
        ctx.beginPath();
        ctx.arc(cx, cone.y, 17, 0, Math.PI * 2);
        ctx.stroke();
        if (cone.y > h + 24) cone.active = false;
      }

      egoLaneX += (targetOffset - egoLaneX) * 0.08;
      const egoY = h * 0.68;
      const egoX = w * 0.5 + curveAt(egoY) + egoLaneX;

      // Clean LiDAR rays ahead of Unit 404
      for (let i = -3; i <= 3; i++) {
        const ang = -Math.PI / 2 + i * 0.16;
        const dist = cone.active && i === 0 && cone.y < egoY ? Math.max(24, egoY - cone.y) : 118;
        ctx.strokeStyle =
          dist < 70
            ? 'rgba(245,158,11,0.65)'
            : 'rgba(56,189,248,0.34)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(egoX, egoY - 12);
        ctx.lineTo(egoX + Math.cos(ang) * dist, egoY - 12 + Math.sin(ang) * dist);
        ctx.stroke();
      }

      // Unit 404 vehicle body
      ctx.save();
      ctx.translate(egoX, egoY);
      ctx.fillStyle = '#0c131f';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-13, -24, 26, 48, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-9, -18, 18, 11);
      ctx.restore();
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="w-full h-[380px] sm:h-[430px] block" />;
}

export function LandingPage() {
  const [coneNonce, setConeNonce] = useState(0);
  const completedCount = useAppStore((s) => s.completedUnits.length);

  return (
    <div className="min-h-screen bg-[#05080d] grid-bg text-[#eef3fa]">
      <TopBar />

      <main className="max-w-[1220px] mx-auto px-4 sm:px-5 pb-20">
        {/* Hero */}
        <section className="grid lg:grid-cols-[1.12fr_0.88fr] gap-8 lg:gap-10 items-center py-10 sm:py-14">
          <div>
            <div className="inline-flex items-center gap-2 font-mono-tab text-[10.5px] tracking-[0.12em] text-[#f59e0b] uppercase px-2.5 py-1 border border-[#f59e0b]/40 bg-[#f59e0b]/10 rounded-[2px] mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
              Error 404 · Human Driver Missing
            </div>

            <h1 className="font-display text-[36px] sm:text-[52px] font-bold tracking-[-0.035em] leading-[1.03] mb-4">
              Teach <span className="text-[#38bdf8]">Unit 404</span> to survive real Indian roads.
            </h1>

            <p className="text-[15px] sm:text-[15.5px] text-[#9fb0c7] max-w-[56ch] leading-relaxed mb-6">
              <strong className="text-[#eef3fa]">DriverNotFound</strong> (Driver Not Found) is a 100% browser-native interactive Academy and Multi-Paradigm AI Proving Ground. No login, no backend, zero textbook walls—master physics, perception, A* planning, NEAT evolution, and SOTIF safety live.
            </p>

            {/* Professor Easimov Welcome Strip */}
            <div className="flex gap-3 items-start p-3.5 bg-[#0c131f] border border-[rgba(148,163,184,0.16)] border-l-[3px] border-l-[#38bdf8] rounded-[2px] mb-6 max-w-[540px]">
              <div className="w-9 h-9 shrink-0 rounded-[2px] bg-[#38bdf8]/12 border border-[#38bdf8]/45 flex items-center justify-center text-[#38bdf8] font-mono-tab text-[11px] font-bold">
                PE
              </div>
              <div className="text-[12.5px] text-[#9fb0c7] leading-snug">
                <strong className="text-[#eef3fa]">Professor Easimov:</strong> Start at Class 10 arithmetic and finish tuning Kalman filters, Frenet planners, Float32 neural clones, and 100-seed safety audits. Your progress saves locally.
              </div>
            </div>

            {/* Clean 2-Door Entry */}
            <div className="flex flex-col gap-3 max-w-[540px]">
              <Link
                to="/academy/module-1"
                className="flex items-center justify-between gap-4 px-5 py-4 bg-[#eef3fa] hover:bg-white text-[#05080d] rounded-[4px] no-underline transition-transform hover:-translate-y-0.5"
              >
                <div>
                  <div className="font-display text-[15.5px] font-bold tracking-[-0.01em] flex items-center gap-2">
                    <Play className="w-4 h-4 fill-current" />
                    Begin Module 1 · Motion, Geometry &amp; Control
                  </div>
                  <div className="text-[11.5px] text-[#334155] mt-0.5">
                    35 interactive studio benches · 5 modules · Progress: {completedCount}/35
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </Link>

              <div className="flex flex-wrap gap-2.5">
                <Link to="/play" className="dnf-btn dnf-btn-cyan flex-1 sm:flex-none">
                  Skip to Proving Ground Game <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link to="/exam" className="dnf-btn flex-1 sm:flex-none">
                  100-Road Live Exam
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 mt-6 pt-4 border-t border-[rgba(148,163,184,0.16)] font-mono-tab text-[10.5px] text-[#64748b]">
              <span className="inline-flex items-center gap-1.5">
                <span className="live-led" /> 100% Frontend Only
              </span>
              <span>Deterministic Mulberry32</span>
              <span>0 KB Web Audio DSP</span>
              <span>IndexedDB + Passport Sync</span>
            </div>
          </div>

          {/* Quiet Curved Hyderabad ORR Preview */}
          <div className="reticle p-2.5 bg-[#0c131f] border-[rgba(148,163,184,0.3)]">
            <div className="flex items-center justify-between px-1 pb-2 font-mono-tab text-[9.5px] text-[#64748b]">
              <span>HYDERABAD ORR · LIVE 60 FPS PREVIEW</span>
              <span className="text-[#34d399]">● UNIT 404 ONLINE</span>
            </div>
            <div className="relative border border-[rgba(148,163,184,0.16)] rounded-[2px] overflow-hidden">
              <HyderabadTeaserCanvas coneNonce={coneNonce} />
              <div className="absolute bottom-3 left-3 right-3 bg-[#070b12]/92 border border-[rgba(148,163,184,0.3)] rounded-[2px] px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-mono-tab text-[10px] text-[#9fb0c7]">
                  Tap to test Unit 404’s reflex:
                </span>
                <button
                  type="button"
                  onClick={() => setConeNonce((n) => n + 1)}
                  className="dnf-btn dnf-btn-amber !min-h-[34px] !py-1.5 !px-3 !text-[11.5px]"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Drop Surprise Cone
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 5-Module Autonomy Roadmap */}
        <section className="pt-10 border-t border-[rgba(148,163,184,0.14)]">
          <div className="font-mono-tab text-[10px] tracking-[0.12em] uppercase text-[#64748b] mb-2">
            5-Module Interactive Academy · 35 Live Benches
          </div>
          <h2 className="font-display text-[26px] font-bold tracking-[-0.02em] mb-6">
            One complete autonomy stack, zero prerequisites.
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {ALL_MODULES.map((m) => (
              <Link
                key={m.slug}
                to={`/academy/${m.slug}`}
                className="reticle p-4 no-underline text-[#eef3fa] hover:border-[rgba(148,163,184,0.48)] transition-colors flex flex-col gap-2"
              >
                <div className="flex items-center justify-between font-mono-tab text-[10px]">
                  <span style={{ color: m.accent }} className="font-bold">
                    MODULE {m.num}
                  </span>
                  <span className="text-[#64748b]">{m.targetHours}</span>
                </div>
                <div className="font-display font-bold text-[15px] leading-snug">{m.title}</div>
                <div className="text-[12px] text-[#9fb0c7]">{m.subtitle}</div>
                <div className="mt-auto pt-2 font-mono-tab text-[10px]" style={{ color: m.accent }}>
                  7 Live Units →
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 4-Color Driver Cast */}
        <section className="pt-12">
          <div className="font-mono-tab text-[10px] tracking-[0.12em] uppercase text-[#64748b] mb-2">
            Two-Channel Colour Grammar · Policy Identity
          </div>
          <h2 className="font-display text-[24px] font-bold tracking-[-0.02em] mb-5">
            Four competing driving minds on identical seeded traffic.
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(['math', 'neat', 'clone', 'rl'] as const).map((pid) => {
              const pm = POLICY_META[pid];
              return (
                <div key={pid} className="bg-[#0c131f] border border-[rgba(148,163,184,0.18)] rounded-[4px] p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-3 h-3 rounded-[2px]" style={{ background: pm.color }} />
                    <span className="font-mono-tab text-[11px] font-bold text-[#eef3fa]">
                      {pm.shortLabel}
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[#9fb0c7] leading-relaxed">{pm.description}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Multi-City Indian Corridors */}
        <section className="pt-12">
          <div className="font-mono-tab text-[10px] tracking-[0.12em] uppercase text-[#64748b] mb-2">
            Multi-City Test Corridors
          </div>
          <h2 className="font-display text-[24px] font-bold tracking-[-0.02em] mb-5">
            Seven real-inspired Indian highways &amp; proving loops.
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {CORRIDOR_LIST.map((c) => (
              <Link
                key={c.id}
                to={`/play?preset=${c.id}&mode=battle`}
                className="bg-[#0c131f] border border-[rgba(148,163,184,0.16)] hover:border-[rgba(148,163,184,0.44)] rounded-[4px] p-3.5 no-underline text-[#eef3fa] transition-colors"
              >
                <div className="flex items-center justify-between font-mono-tab text-[10px] mb-1">
                  <span style={{ color: c.accent }} className="font-bold">{c.city}</span>
                  <span className="text-[#64748b]">μ={c.baseMu.toFixed(2)}</span>
                </div>
                <div className="font-display font-semibold text-[14px]">{c.name}</div>
                <div className="text-[11.5px] text-[#9fb0c7] mt-1">{c.tagline}</div>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
