import { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { findOldestRecordedSession, MAX_RECORDED_SESSIONS, type RecordedDriveSession } from '../storage/localVault.ts';

interface DriveLimitModalProps {
  open: boolean;
  sessions: RecordedDriveSession[];
  pendingLabel: string;
  onReplaceOldest: (oldestId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onSaveNow: () => void;
  onCancel: () => void;
}

function formatSavedDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'earlier';
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function DriveLimitModal({
  open,
  sessions,
  pendingLabel,
  onReplaceOldest,
  onDeleteSession,
  onSaveNow,
  onCancel,
}: DriveLimitModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const isFull = sessions.length >= MAX_RECORDED_SESSIONS;
  const oldest = findOldestRecordedSession(sessions);

  return (
    <div
      className="fixed inset-0 z-[140] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-limit-title"
    >
      <div
        className="w-full max-w-[460px] max-h-[88dvh] flex flex-col bg-[#0f141c] border border-[#f59e0b]/45 rounded-[10px] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-[rgba(180,194,214,0.14)] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#fbbf24] shrink-0 mt-0.5" />
            <div>
              <h2 id="drive-limit-title" className="font-display text-[17px] font-bold m-0 text-[#f2f4f8]">
                {isFull ? `All ${MAX_RECORDED_SESSIONS} Drive Slots Are Full` : 'Space Cleared — Ready to Save'}
              </h2>
              <p className="text-[13px] text-[#b6c2d4] m-0 mt-1 leading-snug">
                {isFull ? (
                  <>
                    Saving <strong className="text-[#f2f4f8]">{pendingLabel}</strong> will remove your oldest saved drive
                    {oldest ? (
                      <>
                        : <strong className="text-[#fde68a]">&ldquo;{oldest.label}&rdquo;</strong> ({formatSavedDate(oldest.createdAt)}).
                      </>
                    ) : (
                      '.'
                    )}{' '}
                    You can also delete a different older drive below first.
                  </>
                ) : (
                  <>
                    You now have {sessions.length} of {MAX_RECORDED_SESSIONS} saved drives. Tap below to save{' '}
                    <strong className="text-[#f2f4f8]">{pendingLabel}</strong>.
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="bg-transparent border-0 text-[#8e9cb2] hover:text-[#f2f4f8] p-1.5 cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-3 overflow-y-auto flex-1 flex flex-col gap-1.5">
          <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.06em] text-[#8e9cb2] mb-1">
            Saved Drives on This Device ({sessions.length}/{MAX_RECORDED_SESSIONS})
          </div>
          {sessions.map((sess) => {
            const isOldest = oldest?.id === sess.id;
            return (
              <div
                key={sess.id}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] border text-[12.5px] ${
                  isOldest && isFull
                    ? 'border-[#f59e0b]/45 bg-[#f59e0b]/10 text-[#fde68a]'
                    : 'border-[rgba(180,194,214,0.14)] bg-[#090d13] text-[#d5deeb]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold truncate">
                    {sess.label}
                    {isOldest && isFull ? ' (Oldest)' : ''}
                  </div>
                  <div className="text-[11px] text-[#8e9cb2] font-mono-tab">
                    {sess.frames.length} frames · {sess.weather} · {formatSavedDate(sess.createdAt)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSession(sess.id)}
                  className="dnf-btn dnf-btn-danger !min-h-[38px] !px-2.5 !py-1 !text-[12px] shrink-0"
                  aria-label={`Delete saved drive ${sess.label}`}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-3 border-t border-[rgba(180,194,214,0.14)] bg-[#090d13] flex flex-wrap gap-2 justify-end">
          <button type="button" onClick={onCancel} className="dnf-btn !min-h-[44px]">
            Cancel
          </button>
          {isFull && oldest ? (
            <button
              type="button"
              onClick={() => onReplaceOldest(oldest.id)}
              className="dnf-btn dnf-btn-amber !min-h-[44px]"
            >
              Remove Oldest &amp; Save
            </button>
          ) : (
            <button type="button" onClick={onSaveNow} className="dnf-btn dnf-signal-go !min-h-[44px]">
              Save New Drive
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
