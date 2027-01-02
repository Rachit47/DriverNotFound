import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronDown, ChevronUp, Compass, Play, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { CHAPTER1_FLOWS, type Chapter1UnitId, type UnitGuidedFlow } from '../academy/chapter1Flows.ts';
import { MODULE_END_BRIDGES } from '../academy/guidedFlows.ts';
import { DEEP_LESSONS_BY_UNIT } from '../academy/deepLessonLookup.ts';
import { ConceptDiagram } from '../academy/ConceptDiagrams.tsx';
import type { BenchTelemetry } from '../academy/BenchCanvas.tsx';
import type { DiscoveryGoal } from '../academy/module12.ts';
import { audioEngine } from '../audio/audioEngine.ts';
import { MathTex } from './MathTex.tsx';
import { RuleDriverCard } from './RuleDriverCard.tsx';

const LESSON_STEP_LS_KEY = 'dnf_lesson_steps_v2';

function readSavedStep(unitId: string): number {
  try {
    const raw = localStorage.getItem(LESSON_STEP_LS_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, unknown>;
    const v = map[unitId];
    return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 5 ? v : 0;
  } catch {
    return 0;
  }
}

function saveStep(unitId: string, step: number): void {
  try {
    const raw = localStorage.getItem(LESSON_STEP_LS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[unitId] = step;
    localStorage.setItem(LESSON_STEP_LS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export interface GuidedLessonCardProps {
  unitId: string;
  flow?: UnitGuidedFlow;
  params: Record<string, number>;
  onParamChange: (id: string, value: number) => void;
  telemetry?: BenchTelemetry;
  goals?: DiscoveryGoal[];
  discoveredIds?: Set<string>;
  unitDone: boolean;
  onCompleteUnit: () => void;
  onOpenTerm?: (termId: string) => void;
  onNextUnit: () => void;
}

const TONE_BOX: Record<'good' | 'warn' | 'bad' | 'neutral', string> = {
  good: 'bg-[#0c261d] border-[#34d399]/40 text-[#d1fae5]',
  warn: 'bg-[#2a1d11] border-[#d98a4a]/45 text-[#fde68a]',
  bad: 'bg-[#2c1218] border-[#f43f5e]/45 text-[#fecdd3]',
  neutral: 'bg-[#161f29] border-[rgba(238,242,245,0.14)] text-[#dbe6f5]',
};

const READOUT_TEXT: Record<'good' | 'warn' | 'bad', string> = {
  good: 'text-[#34d399]',
  warn: 'text-[#f5b982]',
  bad: 'text-[#fda4af]',
};

export function GuidedLessonCard({
  unitId,
  flow: flowProp,
  params,
  onParamChange,
  telemetry,
  goals,
  discoveredIds,
  unitDone,
  onCompleteUnit,
  onNextUnit,
}: GuidedLessonCardProps) {
  const flow = flowProp ?? CHAPTER1_FLOWS[unitId as Chapter1UnitId];
  const deep = DEEP_LESSONS_BY_UNIT[unitId];
  const isChapter1 = unitId in CHAPTER1_FLOWS;

  const [stepIdx, setStepIdx] = useState(() => readSavedStep(unitId));
  const [guessId, setGuessId] = useState<string | null>(null);
  const [quizId, setQuizId] = useState<string | null>(null);
  const [goDeeperOpen, setGoDeeperOpen] = useState(false);

  // Reset per-unit selections & resume last visited step when switching units
  useEffect(() => {
    setStepIdx(readSavedStep(unitId));
    setGuessId(null);
    setQuizId(null);
    setGoDeeperOpen(false);
  }, [unitId]);

  if (!flow) return null;

  const steps = flow.steps;
  const cur = steps[stepIdx];
  const liveReadout = flow.getLiveReadout(params);
  const seeWhyCards = flow.getSeeWhyCards(params);
  const selectedGuess = flow.guessOptions.find((o) => o.id === guessId) ?? null;
  const selectedQuiz = flow.quizOptions.find((o) => o.id === quizId) ?? null;
  const endBridge = MODULE_END_BRIDGES[unitId] ?? MODULE_END_BRIDGES['1.7'];

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, next));
    audioEngine.unlock();
    audioEngine.playUiTap();
    saveStep(unitId, clamped);
    setStepIdx(clamped);
  };

  return (
    <div className="shrink-0 flex flex-col gap-3 rounded-[10px] bg-[#131a23] p-3 sm:p-4 text-[#edf2f7] min-w-0 max-w-full overflow-x-clip">
      {/* Crisp 6-step bar: Situation → Guess → Try → See why → Name it → Check */}
      <div className="grid grid-cols-6 gap-0.5 sm:gap-1 min-w-0" role="tablist" aria-label={`Lesson ${unitId} steps`}>
        {steps.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={idx === stepIdx}
            onClick={() => goTo(idx)}
            className={`min-h-[34px] sm:min-h-[36px] min-w-0 rounded-[5px] px-0.5 sm:px-1 text-[9.5px] sm:text-[11.5px] font-semibold cursor-pointer border transition-colors whitespace-nowrap leading-none ${
              idx === stepIdx
                ? 'bg-[#0c6b45] text-white border-[#34d399]/70'
                : idx < stepIdx
                  ? 'bg-[#0c261d] text-[#6ee7b7] border-[#34d399]/30'
                  : 'bg-[#0c1117] text-[#a9b8ca] border-transparent hover:text-[#f4f7f8] hover:bg-[#19222d]'
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      {/* Step Content */}
      <div className="flex flex-col gap-2.5 min-w-0">
        <div className="text-[10.5px] sm:text-[11px] font-mono-tab font-bold uppercase tracking-[0.06em] text-[#34d399]">
          Step {stepIdx + 1} of 6 · {cur.title}
        </div>
        <h3 className="font-display text-[17px] sm:text-[20px] font-bold m-0 leading-snug text-[#f4f7f8] break-words">
          {cur.headline}
        </h3>
        <p className="text-[13.5px] sm:text-[14px] leading-relaxed m-0 text-[#d3dde8]">{cur.body}</p>

        {/* Step 2: Guess */}
        {cur.id === 'guess' && (
          <div className="flex flex-col gap-2 pt-0.5">
            {flow.guessOptions.map((opt) => {
              const picked = guessId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    setGuessId(opt.id);
                    if (opt.correct) audioEngine.playQuizCorrect();
                    else audioEngine.playQuizGentleRetry();
                  }}
                  className={`min-h-[44px] text-left rounded-[7px] px-3 py-2 text-[13.5px] font-medium border cursor-pointer transition-colors break-words ${
                    picked
                      ? opt.correct
                        ? 'bg-[#0c261d] border-[#34d399] text-[#d1fae5]'
                        : 'bg-[#2a1d11] border-[#d98a4a] text-[#fde68a]'
                      : 'bg-[#0c1117] border-[rgba(238,242,245,0.14)] text-[#edf2f7] hover:border-[#38bdf8]/60'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {selectedGuess && (
              <div
                className={`rounded-[6px] px-3 py-2 text-[13px] ${
                  selectedGuess.correct
                    ? 'bg-[#0c261d] text-[#d1fae5]'
                    : 'bg-[#2a1d11] text-[#fde68a]'
                }`}
              >
                {selectedGuess.feedback}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Try — synced live sliders/toggle driving the real bench right above */}
        {cur.id === 'try' && (
          <div className="flex flex-col gap-2.5 rounded-[8px] bg-[#0c1117] p-3 min-w-0">
            {flow.tryControls.map((ctrl) => {
              const val = params[ctrl.id] ?? ctrl.min;
              if (ctrl.kind === 'toggle' && ctrl.toggleLabels) {
                const isSecond = val >= 0.5;
                return (
                  <div key={ctrl.id} className="flex flex-col gap-1 text-[12.5px] sm:text-[13px]">
                    <span className="font-semibold text-[#dbe6f5]">{ctrl.label}</span>
                    <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={ctrl.label}>
                      <button
                        type="button"
                        data-control-id={ctrl.id}
                        aria-pressed={!isSecond}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playToggleOff();
                          onParamChange(ctrl.id, ctrl.min);
                        }}
                        className={`min-h-[40px] rounded-[6px] text-[12.5px] font-semibold border cursor-pointer transition-colors ${
                          !isSecond
                            ? 'bg-[#0c6b45] text-white border-[#34d399]/70'
                            : 'bg-[#161f29] text-[#c9d6e5] border-[rgba(238,242,245,0.14)]'
                        }`}
                      >
                        {ctrl.toggleLabels[0]}
                      </button>
                      <button
                        type="button"
                        data-control-id={ctrl.id}
                        aria-pressed={isSecond}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playToggleOn();
                          onParamChange(ctrl.id, ctrl.max);
                        }}
                        className={`min-h-[40px] rounded-[6px] text-[12.5px] font-semibold border cursor-pointer transition-colors ${
                          isSecond
                            ? 'bg-[#0c6b45] text-white border-[#34d399]/70'
                            : 'bg-[#161f29] text-[#c9d6e5] border-[rgba(238,242,245,0.14)]'
                        }`}
                      >
                        {ctrl.toggleLabels[1]}
                      </button>
                    </div>
                  </div>
                );
              }

              const formattedVal =
                ctrl.step < 0.2 ? val.toFixed(2) : ctrl.step < 1 ? val.toFixed(1) : `${Math.round(val)}`;
              const darkAccent = ctrl.accent === '#0c6b45' ? '#34d399' : ctrl.accent ?? '#38bdf8';
              return (
                <label key={ctrl.id} className="flex flex-col gap-1 text-[12.5px] sm:text-[13px] min-w-0">
                  <span className="flex justify-between gap-2 font-semibold text-[#dbe6f5]">
                    <span className="truncate">{ctrl.label}</span>
                    <span className="font-mono-tab shrink-0" style={{ color: darkAccent }}>
                      {formattedVal}
                      {ctrl.unit ? ` ${ctrl.unit}` : ''}
                    </span>
                  </span>
                  <input
                    type="range"
                    data-control-id={ctrl.id}
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={val}
                    onChange={(e) => {
                      audioEngine.unlock();
                      audioEngine.playSliderDetent();
                      onParamChange(ctrl.id, Number(e.target.value));
                    }}
                    className="w-full"
                    style={{ accentColor: darkAccent }}
                  />
                </label>
              );
            })}
            <div className="font-mono-tab text-[12px] sm:text-[12.5px] font-bold text-[#f4f7f8] bg-[#161f29] rounded-[6px] px-2.5 py-2 flex items-center justify-between gap-2">
              <span className="shrink-0 text-[#b6c2d4]">{liveReadout.label}</span>
              <span className={`truncate ${READOUT_TEXT[liveReadout.tone]}`}>
                {liveReadout.value}
              </span>
            </div>
          </div>
        )}

        {/* Step 4: See why — live numbers synced with the bench + discovery goals for M2–M5 */}
        {cur.id === 'see-why' && (
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px]">
              {!isChapter1 && telemetry && telemetry.items.length > 0
                ? telemetry.items.slice(0, 4).map((it) => (
                    <div key={it.k} className="rounded-[7px] bg-[#161f29] border border-[rgba(238,242,245,0.14)] p-2.5">
                      <div className="font-mono-tab text-[10.5px] uppercase text-[#9fb0c4]">{it.k}</div>
                      <div className="font-mono-tab text-[14px] font-bold mt-0.5 break-words" style={{ color: it.c ?? '#f4f7f8' }}>
                        {it.v}
                      </div>
                    </div>
                  ))
                : seeWhyCards.map((card) => (
                    <div key={card.title} className={`rounded-[7px] border p-2.5 ${TONE_BOX[card.tone]}`}>
                      <div className="font-bold">{card.title}</div>
                      <div className="font-mono-tab text-[12.5px] mt-0.5 break-words">{card.detail}</div>
                    </div>
                  ))}
            </div>
            {!isChapter1 && goals && goals.length > 0 && (
              <div className="rounded-[7px] bg-[#0c1117] p-2.5 flex flex-col gap-1.5">
                <div className="font-mono-tab text-[10.5px] font-bold uppercase text-[#f5b982]">
                  Discovery Goals ({goals.filter((g) => discoveredIds?.has(g.id)).length}/{goals.length})
                </div>
                {goals.map((g) => {
                  const hit = Boolean(discoveredIds?.has(g.id));
                  return (
                    <div
                      key={g.id}
                      className={`text-[12.5px] flex items-start gap-1.5 ${hit ? 'text-[#6ee7b7]' : 'text-[#c9d6e5]'}`}
                    >
                      <Check className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${hit ? 'opacity-100 text-[#34d399]' : 'opacity-30'}`} />
                      <span>{g.text}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Step 5: Name it — formal term, KaTeX formula, and expandable Go Deeper */}
        {cur.id === 'name-it' && (
          <div className="flex flex-col gap-2.5 min-w-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px]">
              {flow.nameIt.terms.map((term) => (
                <div key={term.name} className="rounded-[7px] bg-[#0c1117] p-2.5">
                  <div className="font-bold text-[#f4f7f8]">{term.name}</div>
                  <div className="text-[#c9d6e5] mt-0.5">{term.meaning}</div>
                </div>
              ))}
            </div>

            <div className="rounded-[7px] bg-[#0c1117] px-2.5 py-2.5 overflow-x-auto max-w-full">
              <div className="text-center text-[15px] text-[#f4f7f8]">
                <MathTex latex={flow.nameIt.formulaLatex} displayMode />
              </div>
              <p className="text-[12px] text-[#b6c2d4] text-center m-0 mt-1">
                {flow.nameIt.formulaCaption}
              </p>
            </div>

            {deep && (
              <div className="shrink-0 rounded-[7px] bg-[#0c1117] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={goDeeperOpen}
                  onClick={() => {
                    audioEngine.unlock();
                    if (goDeeperOpen) audioEngine.playToggleOff();
                    else audioEngine.playTermReveal();
                    setGoDeeperOpen((v) => !v);
                  }}
                  className="w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2 text-left text-[13px] font-semibold text-[#6ee7b7] bg-[#0c261d] hover:bg-[#103427] border-0 cursor-pointer"
                >
                  <span>{flow.nameIt.goDeeperLabel}</span>
                  {goDeeperOpen ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>
                {goDeeperOpen && (
                  <div className="p-3 flex flex-col gap-3 text-[12.5px] text-[#d3dde8] border-t border-[rgba(238,242,245,0.12)]">
                    <p className="m-0 leading-relaxed">{deep.whyItMatters}</p>
                    {deep.animatedDiagramId && (
                      <div className="rounded-[6px] bg-[#07090d] p-2 overflow-x-auto">
                        <ConceptDiagram diagramId={deep.animatedDiagramId} params={params} />
                      </div>
                    )}
                    {deep.workedExamples.map((ex) => (
                      <div
                        key={ex.title}
                        className="rounded-[6px] bg-[#161f29] p-2.5 flex flex-col gap-1.5"
                      >
                        <div className="font-bold text-[#f4f7f8]">{ex.title}</div>
                        <p className="m-0 text-[#c9d6e5]">{ex.scenario}</p>
                        {ex.steps.map((st) => (
                          <div key={st.stepTitle} className="pl-2 border-l-2 border-[#34d399]/50">
                            <div className="font-semibold text-[#edf2f7]">{st.stepTitle}</div>
                            {st.mathLatex && (
                              <div className="overflow-x-auto py-0.5 text-[#f4f7f8]">
                                <MathTex latex={st.mathLatex} />
                              </div>
                            )}
                          </div>
                        ))}
                        <div className="font-semibold text-[#6ee7b7]">Result: {ex.result}</div>
                      </div>
                    ))}
                    {deep.commonMistakes.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        <div className="font-bold text-[#f4f7f8]">Common myths</div>
                        {deep.commonMistakes.map((m) => (
                          <div key={m.myth} className="rounded-[6px] bg-[#2a1d11] p-2">
                            <div className="font-semibold text-[#fde68a]">{m.myth}</div>
                            <div className="text-[#e7d8c5] mt-0.5">{m.reality}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 6: Check */}
        {cur.id === 'check' && (
          <div className="flex flex-col gap-2 pt-0.5">
            {flow.quizOptions.map((opt) => {
              const picked = quizId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    setQuizId(opt.id);
                    if (opt.correct) {
                      audioEngine.playChapterComplete();
                      onCompleteUnit();
                    } else {
                      audioEngine.playQuizGentleRetry();
                    }
                  }}
                  className={`min-h-[44px] text-left rounded-[7px] px-3 py-2 text-[13.5px] font-medium border cursor-pointer transition-colors break-words ${
                    picked
                      ? opt.correct
                        ? 'bg-[#0c261d] border-[#34d399] text-[#d1fae5]'
                        : 'bg-[#2a1d11] border-[#d98a4a] text-[#fde68a]'
                      : 'bg-[#0c1117] border-[rgba(238,242,245,0.14)] text-[#edf2f7] hover:border-[#38bdf8]/60'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {selectedQuiz && (
              <div
                className={`rounded-[6px] px-3 py-2 text-[13px] ${
                  selectedQuiz.correct
                    ? 'bg-[#0c261d] text-[#d1fae5]'
                    : 'bg-[#2a1d11] text-[#fde68a]'
                }`}
              >
                {selectedQuiz.feedback}
              </div>
            )}
            {unitId === '1.5' && (
              <div className="pt-1">
                <RuleDriverCard gapM={18} speedKmh={54} mu={0.85} />
              </div>
            )}
            {unitDone && flow.nextUnitId && (
              <button
                type="button"
                onClick={onNextUnit}
                className="dnf-btn dnf-signal-go !min-h-[44px] w-full mt-1"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" /> Unit {unitId} Complete · {flow.nextButtonLabel}
              </button>
            )}
            {unitDone && !flow.nextUnitId && (
              <div className="rounded-[7px] bg-[#0c261d] border border-[#34d399]/40 p-3 flex flex-col gap-2 mt-1">
                <div className="flex items-center gap-1.5 font-bold text-[13.5px] text-[#d1fae5]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#34d399]" /> {endBridge.title}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Link
                    to={endBridge.primaryTo}
                    className="dnf-btn dnf-signal-go !min-h-[42px] justify-center no-underline"
                  >
                    <Play className="w-4 h-4 shrink-0" /> {endBridge.primaryLabel}
                  </Link>
                  <Link
                    to={endBridge.secondaryTo}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-[6px] border border-[#34d399]/50 bg-[#0c1117] text-[#6ee7b7] text-[13px] font-semibold no-underline"
                  >
                    <Compass className="w-4 h-4 shrink-0" /> {endBridge.secondaryLabel}
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Calm Back / Next navigation */}
      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[rgba(238,242,245,0.1)]">
        <button
          type="button"
          onClick={() => goTo(stepIdx - 1)}
          disabled={stepIdx === 0}
          className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-[6px] border border-[rgba(238,242,245,0.18)] bg-[#0c1117] text-[#edf2f7] text-[12.5px] sm:text-[13px] font-semibold cursor-pointer disabled:opacity-40 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        {stepIdx < steps.length - 1 ? (
          <button
            type="button"
            onClick={() => goTo(stepIdx + 1)}
            className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[42px] px-3 sm:px-4 rounded-[6px] border border-[#34d399]/70 bg-[#0c6b45] text-white text-[12.5px] sm:text-[13.5px] font-semibold cursor-pointer min-w-0 truncate"
          >
            <span className="truncate">Next: {steps[stepIdx + 1].title}</span> <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
