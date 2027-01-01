import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Volume2, VolumeX, Compass, ArrowLeft, ChevronDown, Menu, X, NotebookPen, BookOpen, Settings } from 'lucide-react';
import { LIGHT_MODULES } from '../academy/curriculumMeta.ts';
import { markTermCueSeen } from './InteractiveTerm.tsx';
import { getCurrentJourneyStep } from '../core/journeySpine.ts';
import { EngineeringNotebookDrawer } from './EngineeringNotebookDrawer.tsx';
import { GlossaryPassportDrawer } from './GlossaryPassportDrawer.tsx';
import { useAppStore } from '../store/useAppStore.ts';

const PRIMARY_LINKS = [
  { to: '/play', label: 'Proving Ground', short: 'Play' },
  { to: '/stack', label: 'Car Brain Builder', short: 'Brain' },
  { to: '/clone', label: 'Clone Lab', short: 'Clone' },
  { to: '/evolve', label: 'Evolution Lab', short: 'Evolve' },
  { to: '/exam', label: '100-Road Exam', short: 'Exam' },
];

export function TopBar({ subtitle }: { subtitle?: string }) {
  const location = useLocation();
  const lens = useAppStore((s) => s.lens);
  const toggleLens = useAppStore((s) => s.toggleLens);
  const muted = useAppStore((s) => s.muted);
  const toggleMute = useAppStore((s) => s.toggleMute);
  const completedUnits = useAppStore((s) => s.completedUnits);
  const completedCount = completedUnits.length;
  const missionStars = useAppStore((s) => s.missionStars);
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);
  const openNotebook = useAppStore((s) => s.openNotebook);
  const notebookCount = useAppStore((s) => s.notebookEntries.length);
  const breadcrumb = useAppStore((s) => s.returnBreadcrumb);
  const setReturnBreadcrumb = useAppStore((s) => s.setReturnBreadcrumb);

  const currentStep = getCurrentJourneyStep({
    completedUnits,
    missionStars,
    hasCloneModel: Boolean(cloneModel),
    hasNeatChampion: Boolean(neatChampion),
    hasPpoModel: Boolean(ppoModel),
  });
  const curFull = location.pathname + location.search;
  const isOnSpine = curFull === currentStep.route || location.pathname === '/home' || location.pathname === '/';

  const [acadOpen, setAcadOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const popRef = useRef<HTMLDivElement | null>(null);

  const openGlossary = () => {
    markTermCueSeen();
    setGlossaryOpen(true);
  };

  const onAcademy = location.pathname.startsWith('/academy');

  useEffect(() => {
    setAcadOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setAcadOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAcadOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <>
    <header className="dnf-topbar sticky top-0 z-[90] h-[54px] w-full max-w-full min-w-0 bg-[#07090d]/94 border-b border-[rgba(180,194,214,0.16)] backdrop-blur-md flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-5 pt-safe">
      <div className="flex items-center gap-2 min-w-0">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 sm:gap-2 no-underline text-[#f2f4f8] shrink-0 min-h-[44px] py-1"
          aria-label="DriverNotFound Home"
        >
          <span className="w-[26px] h-[26px] sm:w-7 sm:h-7 rounded-[4px] bg-[#d98a4a]/15 border border-[#d98a4a]/50 flex items-center justify-center text-[#f5b982] font-mono-tab text-[11px] sm:text-[12px] font-bold shrink-0">
            404
          </span>
          <span className="font-display font-bold text-[13px] min-[400px]:text-[14.5px] sm:text-[15px] tracking-[-0.02em] whitespace-nowrap">
            DriverNotFound
          </span>
        </Link>

        {subtitle && (
          <span className="font-mono-tab text-[10.5px] text-[#8e9cb2] truncate hidden xl:inline border-l border-[rgba(180,194,214,0.18)] pl-2.5">
            {subtitle}
          </span>
        )}

        {breadcrumb && (
          <Link
            to={breadcrumb.path}
            onClick={() => setReturnBreadcrumb(null)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#d98a4a]/14 border border-[#d98a4a]/45 text-[#f5b982] font-mono-tab text-[10.5px] no-underline whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3 h-3" />
            <span className="hidden md:inline">{breadcrumb.label}</span>
            <span className="md:hidden">Back</span>
          </Link>
        )}
      </div>

      {/* Desktop (>= 1024px): clean navigation aligned with tablet breakpoint */}
      <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
        <div className="relative" ref={popRef}>
          <button
            type="button"
            onClick={() => setAcadOpen((v) => !v)}
            aria-expanded={acadOpen}
            className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-[5px] text-[12.5px] font-medium whitespace-nowrap border cursor-pointer transition-colors ${
              onAcademy
                ? 'bg-[#171f2c] text-[#f2f4f8] border-[rgba(180,194,214,0.3)]'
                : 'bg-transparent text-[#b6c2d4] border-transparent hover:text-[#f2f4f8] hover:bg-white/[0.045]'
            }`}
          >
            Academy
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${acadOpen ? 'rotate-180' : ''}`} />
          </button>

          {acadOpen && (
            <div className="anim-modal absolute left-0 top-[calc(100%+8px)] w-[min(320px,calc(100vw-24px))] bg-[#121822] border border-[rgba(180,194,214,0.24)] rounded-[8px] shadow-2xl p-2 flex flex-col gap-1 z-[110]">
              <Link
                to="/brains"
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-[6px] no-underline border border-[#d98a4a]/45 bg-[#1d150e] hover:bg-[#2a1d12] transition-colors mb-1"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-[#fde68a]">4 Brains Visual Studio</div>
                  <div className="text-[11px] text-[#cbd5e1] truncate">Atlas, Echo, Darwin &amp; Nova side by side</div>
                </div>
                <span className="font-mono-tab text-[10px] text-[#f5b982] shrink-0">NEW →</span>
              </Link>
              {LIGHT_MODULES.map((m) => {
                const done = m.units.filter((u) => completedUnits.includes(u.id)).length;
                const active = location.pathname === `/academy/${m.slug}`;
                return (
                  <Link
                    key={m.slug}
                    to={`/academy/${m.slug}`}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-[6px] no-underline border transition-colors ${
                      active
                        ? 'bg-[#171f2c] border-[#d98a4a]/50'
                        : 'border-transparent hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tab text-[10.5px] font-bold" style={{ color: m.accent }}>
                          M{m.num}
                        </span>
                        <span className="text-[13px] font-semibold text-[#f2f4f8] truncate">
                          {m.title}
                        </span>
                      </div>
                      <div className="text-[11.5px] text-[#8e9cb2] truncate">{m.subtitle}</div>
                    </div>
                    <span className="font-mono-tab text-[10.5px] text-[#4ade80] shrink-0">
                      {done}/7
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {PRIMARY_LINKS.map((item) => {
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`px-3 py-1.5 rounded-[5px] text-[12.5px] font-medium whitespace-nowrap no-underline border transition-colors ${
                active
                  ? 'bg-[#171f2c] text-[#f2f4f8] border-[rgba(180,194,214,0.3)]'
                  : 'text-[#b6c2d4] border-transparent hover:text-[#f2f4f8] hover:bg-white/[0.045]'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Right utility strip */}
      <div className="flex items-center gap-1.5 shrink-0">
        {!isOnSpine && (
          <Link
            to={currentStep.route}
            className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] rounded-[5px] dnf-signal-go text-[12px] no-underline whitespace-nowrap transition-colors"
            title={`Continue: ${currentStep.stepTitle}`}
          >
            Continue →
          </Link>
        )}
        <Link
          to="/home"
          className="lg:hidden inline-flex items-center justify-center px-2 min-[400px]:px-2.5 min-h-[44px] rounded-[5px] bg-[#121822] border border-[rgba(180,194,214,0.28)] font-mono-tab text-[12px] text-[#e6edf7] no-underline whitespace-nowrap hover:border-[#4ade80]/60 transition-colors"
          aria-label="Go to Your Journey Home"
          title="Your 5-chapter learning path"
        >
          <span className="min-[400px]:hidden">Path</span>
          <span className="hidden min-[400px]:inline">Journey</span>
        </Link>
        <button
          type="button"
          onClick={() => openNotebook(null)}
          className="hidden lg:inline-flex items-center gap-1 px-2 py-1 min-h-[34px] rounded-[4px] bg-[#121822] border border-[rgba(180,194,214,0.26)] font-mono-tab text-[11px] text-[#dbe6f5] cursor-pointer hover:border-[#d98a4a]/60 transition-colors"
          title="Engineering Notebook — save notes & crash findings"
          aria-label="Open Engineering Notebook"
        >
          <NotebookPen className="w-3.5 h-3.5 text-[#f5b982]" />
          {notebookCount > 0 && <span>{notebookCount}</span>}
        </button>
        <button
          type="button"
          onClick={openGlossary}
          className="dnf-signal-help inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1 min-h-[44px] lg:min-h-[34px] rounded-[5px] font-mono-tab text-[11.5px] sm:text-[12px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
          title="Glossary — plain-English road & AI words, acronyms, mastery & backup"
          aria-label="Open Glossary"
        >
          <span className="dnf-signal-dot hidden sm:inline-block" aria-hidden="true" />
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>Glossary</span>
        </button>
        <button
          type="button"
          onClick={toggleLens}
          className="hidden sm:inline-flex items-center justify-center gap-1 px-2.5 py-1 min-h-[44px] lg:min-h-[34px] rounded-[5px] bg-[#121822] border border-[rgba(56,189,248,0.38)] font-mono-tab text-[11px] font-medium text-[#7dd3fc] cursor-pointer whitespace-nowrap hover:border-[#38bdf8]/80 transition-colors"
          title={lens === 'plain' ? 'Simple Mode — tap for Expert engineering details (Key E)' : 'Expert Mode — tap for Simple everyday English (Key E)'}
          aria-label={lens === 'plain' ? 'Switch to Expert mode' : 'Switch to Simple mode'}
        >
          {lens === 'plain' ? 'Simple' : 'Expert'}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          className="hidden sm:flex w-[44px] h-[44px] lg:w-[32px] lg:h-[32px] rounded-[4px] bg-[#121822] border border-[rgba(180,194,214,0.24)] items-center justify-center text-[#b6c2d4] hover:text-[#f2f4f8] cursor-pointer transition-colors"
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          title={muted ? 'Unmute audio cues' : 'Mute audio cues'}
        >
          {muted ? <VolumeX className="w-4 h-4 lg:w-3.5 lg:h-3.5" /> : <Volume2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" />}
        </button>
        <Link
          to="/settings"
          className="hidden sm:flex w-[44px] h-[44px] lg:w-[32px] lg:h-[32px] rounded-[4px] bg-[#121822] border border-[rgba(180,194,214,0.24)] items-center justify-center text-[#b6c2d4] hover:text-[#f2f4f8] no-underline transition-colors"
          aria-label="Settings and Privacy"
          title="Settings & Privacy"
        >
          <Settings className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden w-[44px] h-[44px] rounded-[4px] bg-[#121822] border border-[rgba(180,194,214,0.24)] flex items-center justify-center text-[#f2f4f8] cursor-pointer"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>
    </header>

      {/* Mobile & Tablet Navigation Drawer (< 1024px) */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-x-0 top-[54px] bottom-0 z-[105] bg-black/70 backdrop-blur-[2px]"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="bg-[#0c1017] border-b border-[rgba(180,194,214,0.2)] p-4 pb-safe flex flex-col gap-3 max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[rgba(180,194,214,0.12)] sm:hidden">
              <button
                type="button"
                onClick={toggleLens}
                className="dnf-btn flex-1 !min-h-[44px]"
              >
                Reading Mode: {lens === 'plain' ? 'Simple' : 'Expert'}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="dnf-btn !min-h-[44px] !min-w-[44px]"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
            <Link
              to="/brains"
              className="flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-[6px] bg-[#1d150e] border border-[#d98a4a]/45 no-underline text-[#fde68a]"
            >
              <span className="text-[13.5px] font-bold">4 Brains Visual Studio</span>
              <span className="font-mono-tab text-[11px] text-[#f5b982]">Open →</span>
            </Link>
            <div className="font-mono-tab text-[10px] uppercase tracking-[0.08em] text-[#d98a4a]">
              Academy Modules ({completedCount}/35)
            </div>
            <div className="flex flex-col gap-1.5">
              {LIGHT_MODULES.map((m) => {
                const done = m.units.filter((u) => completedUnits.includes(u.id)).length;
                return (
                  <Link
                    key={m.slug}
                    to={`/academy/${m.slug}`}
                    className="flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-[6px] bg-[#121822] border border-[rgba(180,194,214,0.14)] no-underline text-[#f2f4f8]"
                  >
                    <span className="text-[13.5px] font-medium truncate">
                      <span className="font-mono-tab font-bold mr-2" style={{ color: m.accent }}>
                        M{m.num}
                      </span>
                      {m.title}
                    </span>
                    <span className="font-mono-tab text-[11px] text-[#4ade80]">{done}/7</span>
                  </Link>
                );
              })}
            </div>

            <div className="font-mono-tab text-[10px] uppercase tracking-[0.08em] text-[#8e9cb2] pt-2 border-t border-[rgba(180,194,214,0.12)]">
              Labs &amp; Arena
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PRIMARY_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="dnf-btn w-full"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openNotebook(null);
              }}
              className="dnf-btn w-full"
            >
              <NotebookPen className="w-4 h-4 text-[#f5b982]" /> Engineering Notebook ({notebookCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setGlossaryOpen(true);
              }}
              className="dnf-btn dnf-btn-warm w-full"
            >
              <Compass className="w-4 h-4" /> Glossary &amp; Passport ({completedCount}/35)
            </button>
            <Link to="/settings" className="dnf-btn w-full">
              <Settings className="w-4 h-4" /> Settings &amp; Privacy
            </Link>
          </div>
        </div>
      )}

      <GlossaryPassportDrawer open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />
      <EngineeringNotebookDrawer />
    </>
  );
}
