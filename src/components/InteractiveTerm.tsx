import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TERM_REGISTRY } from '../ui/termRegistry.ts';
import { useAppStore } from '../store/useAppStore.ts';

const TERM_CUE_LS_KEY = 'dnf_term_cue_dismissed_v1';

export function hasSeenTermCue(): boolean {
  try {
    return localStorage.getItem(TERM_CUE_LS_KEY) === '1';
  } catch {
    return true;
  }
}

export function markTermCueSeen(): void {
  try {
    localStorage.setItem(TERM_CUE_LS_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

interface Props {
  termId: string;
  children?: React.ReactNode;
  spotlight?: boolean;
}

interface TooltipCoords {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

/**
 * High-discoverability clickable technical term with warm-amber dotted underline,
 * tiny '?' dot, portal-mounted desktop hover preview (never clipped by overflow/headers),
 * and click-to-open TermRefresherModal.
 */
export function InteractiveTerm({ termId, children, spotlight = false }: Props) {
  const openTerm = useAppStore((s) => s.openTerm);
  const entry = TERM_REGISTRY[termId];
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [hoverOpen, setHoverOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);

  const computeCoords = () => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(268, window.innerWidth - 16);
    const estHeight = 148;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left));
    const roomAbove = rect.top - 12;
    const showBelow = roomAbove < estHeight;
    setCoords({
      left,
      top: showBelow ? rect.bottom + 8 : rect.top - 8,
      placement: showBelow ? 'bottom' : 'top',
    });
  };

  useEffect(() => {
    if (!hoverOpen) return;
    computeCoords();
    const onMove = () => computeCoords();
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [hoverOpen]);

  if (!entry) return <>{children ?? termId}</>;

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    markTermCueSeen();
    setHoverOpen(false);
    openTerm(termId);
  };

  return (
    <span
      className="relative inline-flex items-baseline"
      onMouseEnter={() => {
        computeCoords();
        setHoverOpen(true);
      }}
      onMouseLeave={() => setHoverOpen(false)}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        onFocus={() => {
          computeCoords();
          setHoverOpen(true);
        }}
        onBlur={() => setHoverOpen(false)}
        className={`inline-flex items-center gap-0.5 bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer underline decoration-dotted decoration-[#d98a4a] underline-offset-4 hover:text-[#f5b982] transition-colors ${
          spotlight ? 'ring-2 ring-[#d98a4a]/55 rounded-[4px] px-1 motion-safe:animate-pulse' : ''
        }`}
        aria-label={`Explain ${entry.label}`}
      >
        <span>{children ?? entry.label}</span>
        <span
          className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#d98a4a]/22 text-[#f5b982] font-mono-tab text-[9px] font-bold leading-none shrink-0"
          aria-hidden="true"
        >
          ?
        </span>
      </button>

      {hoverOpen &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            style={{
              position: 'fixed',
              left: coords.left,
              top: coords.top,
              width: Math.min(268, typeof window !== 'undefined' ? window.innerWidth - 16 : 268),
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'translateY(0)',
              zIndex: 9999,
            }}
            className="hidden sm:block bg-[#121822] border border-[#d98a4a]/60 rounded-[8px] p-2.5 shadow-2xl text-left pointer-events-none"
          >
            <span className="block font-mono-tab text-[10px] font-bold uppercase text-[#f5b982] mb-0.5">
              {entry.label}
            </span>
            <span className="block text-[11.5px] text-[#e6edf7] leading-snug">
              {entry.plain}
            </span>
            <span className="block text-[10.5px] text-[#7dd3fc] mt-1 font-medium">
              Tap for full visual guide →
            </span>
          </span>,
          document.body
        )}
    </span>
  );
}
