import { useCallback, useEffect, useState, type RefObject } from 'react';

export const DEFAULT_PLAY_INSPECTOR_WIDTH = 364;
export const DEFAULT_ACADEMY_INSPECTOR_WIDTH = 460;

export interface InspectorClampOptions {
  minWidth?: number;
  maxWidth?: number;
  maxViewportRatio?: number;
}

/**
 * Pure width-clamping helper for desktop split-pane inspectors.
 * Guarantees the right panel stays within [minWidth, min(maxWidth, floor(viewportWidth * maxViewportRatio))]
 * so the main road/bench canvas is never crushed and cards never collapse into slivers.
 */
export function clampInspectorWidth(
  rawWidthPx: number,
  viewportWidth: number,
  opts?: InspectorClampOptions
): number {
  const minW = opts?.minWidth ?? 280;
  const maxW = opts?.maxWidth ?? 560;
  const ratio = opts?.maxViewportRatio ?? 0.45;
  const vw = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1280;
  const safeMax = Math.max(minW, Math.min(maxW, Math.floor(vw * ratio)));
  const safeRaw = Number.isFinite(rawWidthPx) ? rawWidthPx : minW;
  return Math.round(Math.max(minW, Math.min(safeMax, safeRaw)));
}

function readStoredWidth(storageKey: string | undefined, fallback: number): number {
  if (!storageKey || typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeStoredWidth(storageKey: string | undefined, width: number): void {
  if (!storageKey || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, String(Math.round(width)));
  } catch {
    // Ignore storage errors
  }
}

export interface UseResizableInspectorOptions {
  containerRef: RefObject<HTMLElement | null>;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  maxViewportRatio?: number;
  storageKey?: string;
}

export function useResizableInspectorWidth({
  containerRef,
  defaultWidth = DEFAULT_PLAY_INSPECTOR_WIDTH,
  minWidth = 280,
  maxWidth = 560,
  maxViewportRatio = 0.45,
  storageKey,
}: UseResizableInspectorOptions) {
  const [widthPx, setWidthPx] = useState<number>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const stored = readStoredWidth(storageKey, defaultWidth);
    return clampInspectorWidth(stored, vw, { minWidth, maxWidth, maxViewportRatio });
  });

  const applyDomVar = useCallback(
    (px: number) => {
      const el = containerRef.current;
      if (el) {
        el.style.setProperty('--inspector-w', `${px}px`);
      }
    },
    [containerRef]
  );

  // Sync CSS variable initially & whenever persisted width changes
  useEffect(() => {
    applyDomVar(widthPx);
  }, [applyDomVar, widthPx]);

  // Re-clamp safely when desktop window shrinks so horizontal overflow never happens
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      const next = clampInspectorWidth(widthPx, window.innerWidth, {
        minWidth,
        maxWidth,
        maxViewportRatio,
      });
      if (next !== widthPx) {
        setWidthPx(next);
        applyDomVar(next);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [applyDomVar, maxViewportRatio, maxWidth, minWidth, widthPx]);

  const commitWidth = useCallback(
    (rawPx: number) => {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
      const clamped = clampInspectorWidth(rawPx, vw, { minWidth, maxWidth, maxViewportRatio });
      applyDomVar(clamped);
      setWidthPx(clamped);
      writeStoredWidth(storageKey, clamped);
      return clamped;
    },
    [applyDomVar, maxViewportRatio, maxWidth, minWidth, storageKey]
  );

  const resetWidth = useCallback(() => {
    return commitWidth(defaultWidth);
  }, [commitWidth, defaultWidth]);

  return {
    widthPx,
    minWidth,
    maxWidth,
    maxViewportRatio,
    defaultWidth,
    applyDomVar,
    commitWidth,
    resetWidth,
  };
}

interface ResizableInspectorHandleProps {
  containerRef: RefObject<HTMLElement | null>;
  widthPx: number;
  minWidth?: number;
  maxWidth?: number;
  maxViewportRatio?: number;
  onPreview: (clampedPx: number) => void;
  onCommit: (rawPx: number) => void;
  onReset: () => void;
  ariaLabel?: string;
}

/**
 * Desktop-only (>= 1024px) drag-to-resize seam handle.
 * Positioned directly on the right-inspector seam via CSS `right: var(--inspector-w)`
 * so it adds ZERO extra CSS Grid columns and is completely hidden on mobile/tablets.
 * Performs 60 FPS DOM-only updates during pointer drag with zero React re-renders.
 */
export function ResizableInspectorHandle({
  containerRef,
  widthPx,
  minWidth = 280,
  maxWidth = 560,
  maxViewportRatio = 0.45,
  onPreview,
  onCommit,
  onReset,
  ariaLabel = 'Resize right inspector panel',
}: ResizableInspectorHandleProps) {
  const [dragging, setDragging] = useState(false);

  const computeWidthFromClientX = useCallback(
    (clientX: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const rightEdge = rect ? rect.right : window.innerWidth;
      const raw = rightEdge - clientX;
      return clampInspectorWidth(raw, window.innerWidth, { minWidth, maxWidth, maxViewportRatio });
    },
    [containerRef, maxViewportRatio, maxWidth, minWidth]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    setDragging(true);

    const prevSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    let latestWidth = computeWidthFromClientX(e.clientX);
    onPreview(latestWidth);

    const onMove = (mv: PointerEvent) => {
      latestWidth = computeWidthFromClientX(mv.clientX);
      onPreview(latestWidth);
    };

    const cleanup = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onCancel);
      document.body.style.userSelect = prevSelect;
      document.body.style.cursor = prevCursor;
      setDragging(false);
    };

    const onUp = () => {
      cleanup();
      onCommit(latestWidth);
    };

    const onCancel = () => {
      cleanup();
      onCommit(latestWidth);
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onCancel);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onCommit(widthPx + 16);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onCommit(widthPx - 16);
    } else if (e.key === 'Enter' || e.key === 'Home') {
      e.preventDefault();
      onReset();
    }
  };

  const liveMax =
    typeof window !== 'undefined'
      ? Math.max(minWidth, Math.min(maxWidth, Math.floor(window.innerWidth * maxViewportRatio)))
      : maxWidth;

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={ariaLabel}
      aria-valuemin={minWidth}
      aria-valuemax={liveMax}
      aria-valuenow={widthPx}
      title="Drag to resize · Double-click to reset"
      onPointerDown={handlePointerDown}
      onDoubleClick={onReset}
      onKeyDown={handleKeyDown}
      style={{ right: 'var(--inspector-w, 364px)' }}
      className={`hidden lg:flex items-center justify-center absolute inset-y-0 z-[85] w-[12px] translate-x-1/2 cursor-col-resize group outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
        dragging ? 'is-dragging' : ''
      }`}
    >
      {/* 1px hairline visual divider */}
      <span
        className={`w-[1px] h-full transition-colors ${
          dragging
            ? 'bg-[#38bdf8] shadow-[0_0_8px_rgba(56,189,248,0.65)]'
            : 'bg-[rgba(180,194,214,0.18)] group-hover:bg-[#d98a4a]/80 group-focus-visible:bg-[#38bdf8]'
        }`}
      />
      {/* Tiny centred grip pill */}
      <span
        aria-hidden="true"
        className={`absolute top-1/2 -translate-y-1/2 px-0.5 py-2 rounded-full border text-[10px] leading-none font-mono-tab transition-all select-none ${
          dragging
            ? 'bg-[#0d2236] border-[#38bdf8] text-[#bae6fd] opacity-100'
            : 'bg-[#121822] border-[rgba(180,194,214,0.28)] text-[#94a3b8] opacity-60 group-hover:opacity-100 group-hover:border-[#d98a4a]/70 group-hover:text-[#f5b982]'
        }`}
      >
        ⋮
      </span>
    </div>
  );
}
