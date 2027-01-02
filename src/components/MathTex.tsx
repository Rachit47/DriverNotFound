import { useEffect, useMemo, useState } from 'react';

interface MathTexProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
  ariaLabel?: string;
}

type KatexModule = typeof import('katex');

let katexPromise: Promise<KatexModule> | null = null;
let loadedKatex: KatexModule | null = null;

function loadKatex(): Promise<KatexModule> {
  if (!katexPromise) {
    // @ts-expect-error Vite handles dynamic CSS chunk imports natively
    const cssLoad = import('katex/dist/katex.min.css');
    katexPromise = Promise.all([
      import('katex'),
      cssLoad,
    ]).then(([mod]) => {
      loadedKatex = mod;
      return mod;
    });
  }
  return katexPromise;
}

function plainMathFallback(latex: string): string {
  return latex
    .replace(/\\textcolor\{[^}]*\}\{([^}]*)\}/g, '$1')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\dfrac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\mu/g, 'μ')
    .replace(/\\(?:sqrt|left|right|approx|le|ge|to|Rightarrow|quad)/g, ' ')
    .replace(/_\{([^}]*)\}/g, '_$1')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Lazy-loaded KaTeX renderer: keeps the ~78 KB gzip KaTeX bundle and its CSS off
 * initial paint until a page actually renders a formula.
 */
export function MathTex({ latex, displayMode = false, className = '', ariaLabel }: MathTexProps) {
  const [katexMod, setKatexMod] = useState<KatexModule | null>(() => loadedKatex);

  useEffect(() => {
    if (loadedKatex) {
      if (katexMod !== loadedKatex) setKatexMod(loadedKatex);
      return;
    }
    let active = true;
    void loadKatex().then((mod) => {
      if (active) setKatexMod(mod);
    });
    return () => {
      active = false;
    };
  }, [katexMod]);

  const rendered = useMemo(() => {
    if (!katexMod) {
      return { ok: false, html: plainMathFallback(latex) };
    }
    try {
      const api = katexMod.default ?? katexMod;
      return {
        ok: true,
        html: api.renderToString(latex, {
          displayMode,
          throwOnError: false,
          strict: false,
          output: 'html',
        }),
      };
    } catch {
      return { ok: false, html: plainMathFallback(latex) };
    }
  }, [katexMod, latex, displayMode]);

  if (!rendered.ok) {
    return (
      <span
        className={`font-mono-tab ${className}`}
        role={ariaLabel ? 'img' : undefined}
        aria-label={ariaLabel}
      >
        {rendered.html}
      </span>
    );
  }

  if (displayMode) {
    return (
      <div
        className={`katex-workshop overflow-x-auto ${className}`}
        role={ariaLabel ? 'img' : undefined}
        aria-label={ariaLabel}
        dangerouslySetInnerHTML={{ __html: rendered.html }}
      />
    );
  }

  return (
    <span
      className={`katex-workshop inline-block align-middle ${className}`}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      dangerouslySetInnerHTML={{ __html: rendered.html }}
    />
  );
}
