import { useEffect, useState } from 'react';
import { Keyboard, X } from 'lucide-react';

const SHORTCUTS = [
  { keys: 'Space', desc: 'Pause / resume the live simulation' },
  { keys: 'WASD / Arrows', desc: 'Drive manually in Proving Ground' },
  { keys: 'R', desc: 'Rewind 5 seconds in 0.25× slow motion' },
  { keys: 'X', desc: 'Toggle the XAI Inspector drawer' },
  { keys: 'E', desc: 'Switch Plain English / Engineer lens' },
  { keys: '?', desc: 'Open or close this shortcuts sheet' },
  { keys: 'Esc', desc: 'Close any open modal or menu' },
];

export function ShortcutsModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        return;
      }
      const tgt = e.target as HTMLElement | null;
      const typing =
        tgt &&
        (tgt.tagName === 'INPUT' ||
          tgt.tagName === 'TEXTAREA' ||
          tgt.tagName === 'SELECT' ||
          tgt.isContentEditable);
      if (typing) return;
      if (e.key === '?') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-[2px]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="anim-modal reticle w-full sm:max-w-md bg-[#121822] border border-[rgba(180,194,214,0.28)] p-5 pb-safe max-h-[88dvh] overflow-y-auto overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4 sticky top-0 bg-[#121822] pb-2 z-10">
          <div>
            <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.08em] text-[#d98a4a] flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5" /> Controls &amp; Shortcuts
            </div>
            <h3 className="font-display text-[20px] font-bold mt-1 m-0">
              Drive faster from the keyboard
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="dnf-btn !min-h-[44px] !w-[44px] !p-0 shrink-0"
            aria-label="Close shortcuts"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              className="flex items-center justify-between gap-3 py-2 border-b border-[rgba(180,194,214,0.1)] last:border-b-0"
            >
              <span className="text-[13.5px] text-[#b6c2d4]">{s.desc}</span>
              <kbd className="font-mono-tab text-[11px] px-2 py-1 rounded-[4px] bg-[#090d13] border border-[rgba(180,194,214,0.24)] text-[#f2f4f8] shrink-0">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
