import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X, ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import { MathTex } from './MathTex.tsx';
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
  const setReturnBreadcrumb = useAppStore((s) => s.setReturnBreadcrumb);
  const [showFormal, setShowFormal] = useState(lens === 'engineer');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!activeTermId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTerm();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTermId, closeTerm]);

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
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-[2px]"
      onClick={closeTerm}
      role="dialog"
      aria-modal="true"
      aria-label={entry.label}
    >
      <div
        className="anim-modal reticle w-full sm:max-w-lg bg-[#121822] border border-[rgba(180,194,214,0.28)] p-5 pb-safe max-h-[88dvh] overflow-y-auto overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-[rgba(180,194,214,0.12)]">
          <div>
            <div className="font-mono-tab text-[10.5px] tracking-[0.08em] uppercase text-[#d98a4a] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Plain Guide · Unit {entry.unitId}
            </div>
            <h3 className="font-display text-[20px] font-bold text-[#f2f4f8] mt-1 leading-snug">
              {entry.label}
            </h3>
          </div>
          <button
            type="button"
            onClick={closeTerm}
            className="dnf-btn !min-h-[44px] !w-[44px] !p-0 shrink-0"
            aria-label="Close refresher"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Progressive depth cards: Simple -> Real Example -> Common Confusion -> Formal */}
        <div className="flex flex-col gap-3 mb-4">
          <div className="bg-[#090d13] border border-[rgba(180,194,214,0.16)] border-l-[3px] border-l-[#34d399] rounded-[6px] p-3.5">
            <div className="font-mono-tab text-[10px] uppercase tracking-[0.06em] text-[#34d399] mb-1">
              Simple Meaning
            </div>
            <p className="text-[14.5px] leading-relaxed text-[#f2f4f8] m-0">
              {entry.plain}
            </p>
          </div>

          {entry.example && (
            <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] p-3.5">
              <div className="font-mono-tab text-[10px] uppercase tracking-[0.06em] text-[#38bdf8] mb-1">
                Everyday Example
              </div>
              <p className="text-[13.5px] leading-relaxed text-[#b6c2d4] m-0">
                {entry.example}
              </p>
            </div>
          )}

          {entry.confusion && (
            <div className="bg-[#090d13] border border-[rgba(245,158,11,0.28)] rounded-[6px] p-3.5">
              <div className="font-mono-tab text-[10px] uppercase tracking-[0.06em] text-[#fcd34d] mb-1">
                Common Confusion
              </div>
              <p className="text-[13.5px] leading-relaxed text-[#dbe6f5] m-0">
                {entry.confusion}
              </p>
            </div>
          )}

          {/* Progressive toggle for formal engineering definition */}
          <div className="bg-[#090d13] border border-[rgba(180,194,214,0.14)] rounded-[6px] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFormal((v) => !v)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 bg-transparent border-0 text-[#b6c2d4] hover:text-[#f2f4f8] text-[12.5px] font-medium cursor-pointer"
            >
              <span>Formal definition &amp; formula</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${showFormal ? 'rotate-180' : ''}`}
              />
            </button>
            <div className="dnf-accordion" data-open={showFormal ? 'true' : 'false'}>
              <div>
                <div className="px-3.5 pb-3.5 pt-0 flex flex-col gap-2.5">
                  <p className="m-0 text-[13.5px] text-[#dbe6f5] leading-relaxed">
                    {entry.engineer}
                  </p>
                  {entry.formulaLatex && (
                    <div className="bg-[#05070b] border border-[rgba(180,194,214,0.18)] rounded-[6px] px-3 py-2.5 text-[#f2f4f8] overflow-x-auto">
                      <MathTex latex={entry.formulaLatex} displayMode ariaLabel={`${entry.label} formula`} />
                      {entry.formulaNote && (
                        <p className="m-0 mt-1.5 text-[12px] text-[#b6c2d4] leading-snug">
                          {entry.formulaNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[rgba(180,194,214,0.12)]">
          <span className="text-[12.5px] text-[#8e9cb2]">
            {entry.unitTitle}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={closeTerm} className="dnf-btn">
              Back
            </button>
            <button type="button" onClick={openFullUnit} className="dnf-btn dnf-btn-warm">
              Open Full Lesson <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
