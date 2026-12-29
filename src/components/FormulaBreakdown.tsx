import { useState } from 'react';
import { MathTex } from './MathTex.tsx';
import type { FormulaSymbol } from '../academy/types.ts';

interface FormulaBreakdownProps {
  title: string;
  latex: string;
  plainReading: string;
  symbols: FormulaSymbol[];
  assumptions: string;
  liveLatex?: string;
  liveNote?: string;
}

/**
 * Publication-grade KaTeX Formula Card with:
 *   1. Plain-English reading aloud
 *   2. Crisp stacked-fraction / piecewise KaTeX display math
 *   3. Tappable colour-coded symbol legend
 *   4. Optional live numerical substitution from bench sliders
 */
export function FormulaBreakdown({
  title,
  latex,
  plainReading,
  symbols,
  assumptions,
  liveLatex,
  liveNote,
}: FormulaBreakdownProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="workshop-card p-4">
        <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.07em] text-[#7dd3fc] mb-1">
          {title}
        </div>
        <p className="text-[13.5px] text-[#b6c2d4] mt-0 mb-3 leading-relaxed">
          <strong className="text-[#f2f4f8]">In plain words:</strong> &ldquo;{plainReading}&rdquo;
        </p>

        <div className="bg-[#090d13] border border-[rgba(180,194,214,0.2)] rounded-[6px] px-3 py-3 text-center overflow-x-auto">
          <MathTex latex={latex} displayMode />
        </div>

        {liveLatex && (
          <div className="bg-[#090d13] border border-[#d98a4a]/40 rounded-[6px] p-3 mt-3 overflow-x-auto">
            <div className="font-mono-tab text-[10px] uppercase tracking-[0.07em] text-[#f5b982] mb-1">
              Live Values From Your Bench Sliders
            </div>
            <MathTex latex={liveLatex} displayMode />
            {liveNote && <p className="text-[12.5px] text-[#b6c2d4] m-0 mt-1">{liveNote}</p>}
          </div>
        )}
      </div>

      {/* Tappable colour-coded symbol legend */}
      <div className="workshop-card p-4">
        <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.07em] text-[#8e9cb2] mb-2.5">
          Tap Any Symbol to Inspect
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {symbols.map((sym, idx) => {
            const active = activeIdx === idx;
            return (
              <button
                key={sym.name}
                type="button"
                onClick={() => setActiveIdx(active ? null : idx)}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 min-h-[34px] rounded-[5px] border cursor-pointer transition-colors"
                style={{
                  borderColor: active ? sym.color : `${sym.color}55`,
                  background: active ? `${sym.color}26` : `${sym.color}10`,
                }}
              >
                <MathTex latex={sym.symbolLatex} />
                <span className="text-[12px] text-[#f2f4f8]">{sym.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          {symbols.map((sym, idx) => (
            <div
              key={`${sym.name}-row`}
              onClick={() => setActiveIdx(idx)}
              className="flex items-start gap-3 p-2.5 bg-[#090d13] border rounded-[6px] cursor-pointer transition-colors"
              style={{
                borderColor: activeIdx === idx ? sym.color : 'rgba(180,194,214,0.12)',
              }}
            >
              <span
                className="min-w-[56px] text-center px-2 py-1 rounded-[4px] border shrink-0"
                style={{ borderColor: `${sym.color}66`, background: `${sym.color}14` }}
              >
                <MathTex latex={sym.symbolLatex} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <strong className="text-[13.5px] text-[#f2f4f8]">{sym.name}</strong>
                  <span className="font-mono-tab text-[10.5px] text-[#8e9cb2]">{sym.unit}</span>
                </div>
                <p className="text-[12.5px] text-[#b6c2d4] m-0 mt-0.5 leading-snug">{sym.meaning}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-[12.5px] text-[#8e9cb2] mt-3 mb-0">
          <strong className="text-[#b6c2d4]">Assumptions:</strong> {assumptions}
        </p>
      </div>
    </div>
  );
}
