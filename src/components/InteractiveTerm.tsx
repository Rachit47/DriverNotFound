import { useState } from 'react';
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

/**
 * High-discoverability clickable technical term with warm-amber dotted underline,
 * tiny '?' dot, instant desktop hover preview, and click-to-open TermRefresherModal.
 */
export function InteractiveTerm({ termId, children, spotlight = false }: Props) {
  const openTerm = useAppStore((s) => s.openTerm);
  const entry = TERM_REGISTRY[termId];
  const [hoverOpen, setHoverOpen] = useState(false);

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
      onMouseEnter={() => setHoverOpen(true)}
      onMouseLeave={() => setHoverOpen(false)}
    >
      <button
        type="button"
        onClick={handleOpen}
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

      {hoverOpen && (
        <span
          role="tooltip"
          className="hidden sm:block absolute left-0 bottom-[calc(100%+8px)] w-[250px] z-[120] bg-[#121822] border border-[#d98a4a]/50 rounded-[7px] p-2.5 shadow-2xl text-left pointer-events-none"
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
        </span>
      )}
    </span>
  );
}
