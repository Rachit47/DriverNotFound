import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, X } from 'lucide-react';
import type { DirectorMessage } from '../core/directorRules.ts';

interface Props {
  message: DirectorMessage;
  onAction?: (msg: DirectorMessage) => void;
  compact?: boolean;
}

const TONE_STYLES: Record<DirectorMessage['tone'], { border: string; badgeBg: string; badgeTxt: string }> = {
  warm: { border: 'rgba(217,138,74,0.42)', badgeBg: 'rgba(217,138,74,0.18)', badgeTxt: '#f5b982' },
  cyan: { border: 'rgba(56,189,248,0.4)', badgeBg: 'rgba(56,189,248,0.16)', badgeTxt: '#7dd3fc' },
  emerald: { border: 'rgba(52,211,153,0.42)', badgeBg: 'rgba(52,211,153,0.16)', badgeTxt: '#6ee7b7' },
  amber: { border: 'rgba(245,158,11,0.48)', badgeBg: 'rgba(245,158,11,0.18)', badgeTxt: '#fcd34d' },
};

/**
 * Slim, non-blocking Professor Easimov Director strip.
 * Never blocks taps, never covers the road car, and can be dismissed / reopened cleanly.
 */
export function ProfessorDirectorBar({ message, onAction, compact = false }: Props) {
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const tone = TONE_STYLES[message.tone];

  if (dismissedId === message.id) {
    return (
      <div className="flex justify-end px-2 py-1">
        <button
          type="button"
          onClick={() => setDismissedId(null)}
          className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[36px] rounded-full bg-[#121822] border border-[rgba(180,194,214,0.26)] text-[11.5px] font-mono-tab text-[#f5b982] cursor-pointer hover:border-[#d98a4a]"
          aria-label="Open Professor Easimov Guide"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Guide</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`anim-enter bg-[#101826]/95 border rounded-[8px] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
        compact ? 'px-2.5 py-1.5 text-[12px]' : 'px-3 py-2 text-[12.5px] sm:text-[13px]'
      }`}
      style={{ borderColor: tone.border }}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
        <span
          className="w-7 h-7 rounded-full font-mono-tab text-[10px] font-bold flex items-center justify-center shrink-0"
          style={{ background: tone.badgeBg, color: tone.badgeTxt }}
          title="Professor Easimov"
        >
          PE
        </span>
        <span className="text-[#e6edf7] leading-snug">{message.text}</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        {message.actionRoute && message.actionKind === 'route' ? (
          <Link
            to={message.actionRoute}
            className="dnf-btn dnf-btn-warm !min-h-[38px] !py-1 !px-3 !text-[12px] whitespace-nowrap"
          >
            {message.actionLabel}
          </Link>
        ) : message.actionKind === 'dismiss' ? (
          <button
            type="button"
            onClick={() => setDismissedId(message.id)}
            className="dnf-btn !min-h-[38px] !py-1 !px-3 !text-[12px] whitespace-nowrap"
          >
            {message.actionLabel}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onAction?.(message)}
            className="dnf-btn dnf-btn-cyan !min-h-[38px] !py-1 !px-3 !text-[12px] whitespace-nowrap"
          >
            {message.actionLabel}
          </button>
        )}

        <button
          type="button"
          onClick={() => setDismissedId(message.id)}
          className="w-[38px] h-[38px] rounded-[5px] bg-transparent border border-[rgba(180,194,214,0.2)] text-[#b6c2d4] hover:text-[#f2f4f8] flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Dismiss guide tip"
          title="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
