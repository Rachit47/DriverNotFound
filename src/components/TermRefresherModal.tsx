import { useLocation, useNavigate } from 'react-router-dom';
import { X, ArrowRight, BookOpen } from 'lucide-react';
import { TERM_REGISTRY } from '../ui/termRegistry.ts';
import { useAppStore } from '../store/useAppStore.ts';

export function TermBadge({ termId, label }: { termId: string; label?: string }) {
  const openTerm = useAppStore((s) => s.openTerm);
  const entry = TERM_REGISTRY[termId];
  if (!entry) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openTerm(termId);
      }}
      className="term-q"
      title={`Explain ${entry.label} (Unit ${entry.unitId})`}
      aria-label={`Explain ${entry.label}`}
    >
      {label ?? '?'}
    </button>
  );
}

export function TermRefresherModal() {
  const activeTermId = useAppStore((s) => s.activeTermId);
  const closeTerm = useAppStore((s) => s.closeTerm);
  const lens = useAppStore((s) => s.lens);
  const toggleLens = useAppStore((s) => s.toggleLens);
  const setReturnBreadcrumb = useAppStore((s) => s.setReturnBreadcrumb);
  const navigate = useNavigate();
  const location = useLocation();

  if (!activeTermId) return null;
  const entry = TERM_REGISTRY[activeTermId];
  if (!entry) return null;

  const openFullUnit = () => {
    setReturnBreadcrumb({
      label: location.pathname.startsWith('/play')
        ? 'Return to Mission (Paused)'
        : location.pathname.startsWith('/exam')
          ? 'Return to 100-Road Exam'
          : 'Return to Previous Bench',
      path: location.pathname + location.search,
    });
    closeTerm();
    navigate(`${entry.modulePath}?unit=${entry.unitId}`);
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={closeTerm}
      role="dialog"
      aria-modal="true"
      aria-label={entry.label}
    >
      <div
        className="reticle w-full sm:max-w-lg bg-[#0c131f] border border-[rgba(148,163,184,0.34)] p-5 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <div className="font-mono-tab text-[10px] tracking-[0.1em] uppercase text-[#38bdf8] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              QUICK REFRESHER · UNIT {entry.unitId}
            </div>
            <h3 className="font-display text-lg font-bold text-[#eef3fa] mt-1">
              {entry.label}
            </h3>
          </div>
          <button
            type="button"
            onClick={closeTerm}
            className="dnf-btn !min-h-[34px] !w-[34px] !p-0"
            aria-label="Close refresher"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="dnf-seg mb-3">
          <button
            type="button"
            className={`dnf-seg-btn ${lens === 'plain' ? 'active' : ''}`}
            onClick={() => lens !== 'plain' && toggleLens()}
          >
            Plain English
          </button>
          <button
            type="button"
            className={`dnf-seg-btn ${lens === 'engineer' ? 'active' : ''}`}
            onClick={() => lens !== 'engineer' && toggleLens()}
          >
            Engineer Lens
          </button>
        </div>

        <div className="bg-[#070b12] border border-[rgba(148,163,184,0.16)] border-l-[3px] border-l-[#38bdf8] p-3.5 text-[13.5px] leading-relaxed text-[#dbe6f5] mb-4">
          {lens === 'plain' ? entry.plain : entry.engineer}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-tab text-[10.5px] text-[#9fb0c7]">
            {entry.unitTitle}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={closeTerm} className="dnf-btn">
              Back
            </button>
            <button type="button" onClick={openFullUnit} className="dnf-btn dnf-btn-cyan">
              Open Full Interactive Unit <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
