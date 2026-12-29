import { Link, useLocation } from 'react-router-dom';
import { Volume2, VolumeX, Compass, ArrowLeft } from 'lucide-react';
import { useAppStore } from '../store/useAppStore.ts';

const NAV_ITEMS = [
  { to: '/academy/module-1', label: 'M1', full: 'M1 Physics' },
  { to: '/academy/module-2', label: 'M2', full: 'M2 Sensors' },
  { to: '/academy/module-3', label: 'M3', full: 'M3 Planning' },
  { to: '/academy/module-4', label: 'M4', full: 'M4 AI' },
  { to: '/academy/module-5', label: 'M5', full: 'M5 Trust' },
  { to: '/play', label: 'Play', full: 'Proving Ground' },
  { to: '/clone', label: 'Clone', full: 'Clone Lab' },
  { to: '/evolve', label: 'Evolve', full: 'NEAT Lab' },
  { to: '/exam', label: 'Exam', full: '100-Road Exam' },
];

export function TopBar({ subtitle }: { subtitle?: string }) {
  const location = useLocation();
  const lens = useAppStore((s) => s.lens);
  const toggleLens = useAppStore((s) => s.toggleLens);
  const muted = useAppStore((s) => s.muted);
  const toggleMute = useAppStore((s) => s.toggleMute);
  const completedCount = useAppStore((s) => s.completedUnits.length);
  const breadcrumb = useAppStore((s) => s.returnBreadcrumb);
  const setReturnBreadcrumb = useAppStore((s) => s.setReturnBreadcrumb);

  return (
    <header className="sticky top-0 z-[90] h-[52px] bg-[#05080d]/95 border-b border-[rgba(148,163,184,0.16)] backdrop-blur-md flex items-center justify-between gap-2 px-3 sm:px-4 pt-safe">
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          to="/"
          className="inline-flex items-center gap-2 no-underline text-[#eef3fa] shrink-0"
          aria-label="DriverNotFound Home"
        >
          <span className="w-7 h-7 rounded-[2px] bg-[#38bdf8]/12 border border-[#38bdf8]/50 flex items-center justify-center text-[#38bdf8] font-mono-tab text-[10px] font-bold">
            404
          </span>
          <span className="font-display font-bold text-[15px] tracking-[-0.02em] hidden sm:inline">
            DriverNotFound
          </span>
        </Link>
        {subtitle && (
          <span className="font-mono-tab text-[10px] text-[#9fb0c7] truncate hidden lg:inline border-l border-[rgba(148,163,184,0.2)] pl-2.5">
            {subtitle}
          </span>
        )}
        {breadcrumb && (
          <Link
            to={breadcrumb.path}
            onClick={() => setReturnBreadcrumb(null)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-[#f59e0b]/12 border border-[#f59e0b]/45 text-[#fcd34d] font-mono-tab text-[10px] no-underline whitespace-nowrap"
          >
            <ArrowLeft className="w-3 h-3" />
            <span className="hidden md:inline">{breadcrumb.label}</span>
            <span className="md:hidden">Back</span>
          </Link>
        )}
      </div>

      <nav
        className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0"
        aria-label="Primary navigation"
      >
        {NAV_ITEMS.map((item) => {
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`px-2 sm:px-2.5 py-1.5 rounded-[2px] text-[11.5px] font-medium whitespace-nowrap no-underline border transition-colors ${
                active
                  ? 'bg-[#121c2d] text-[#eef3fa] border-[rgba(148,163,184,0.34)]'
                  : 'text-[#9fb0c7] border-transparent hover:text-[#eef3fa] hover:bg-white/[0.04]'
              }`}
            >
              <span className="lg:hidden">{item.label}</span>
              <span className="hidden lg:inline">{item.full}</span>
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-1.5 shrink-0">
        <Link
          to="/academy/module-5?tab=passport"
          className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-[2px] bg-[#070b12] border border-[rgba(148,163,184,0.18)] font-mono-tab text-[10px] text-[#34d399] no-underline"
          title="Academy Progress Passport"
        >
          <Compass className="w-3 h-3" />
          {completedCount}/35
        </Link>
        <button
          type="button"
          onClick={toggleLens}
          className="px-2 py-1 min-h-[30px] rounded-[2px] bg-[#0c131f] border border-[rgba(148,163,184,0.28)] font-mono-tab text-[10px] text-[#eef3fa] cursor-pointer whitespace-nowrap"
          title="Toggle Plain English / Engineer Lens (Hotkey E)"
        >
          {lens === 'plain' ? 'PLAIN' : 'ENG'}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          className="w-[30px] h-[30px] rounded-[2px] bg-[#0c131f] border border-[rgba(148,163,184,0.28)] flex items-center justify-center text-[#9fb0c7] hover:text-[#eef3fa] cursor-pointer"
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          title={muted ? 'Unmute Web Audio DSP' : 'Mute Web Audio DSP'}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
}
