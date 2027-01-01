import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass, Layers, Play } from 'lucide-react';
import { ProfessorDirectorBar } from '../components/ProfessorDirectorBar.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { getDirectorMessage } from '../core/directorRules.ts';
import { computeJourneyChapters, getCurrentJourneyStep } from '../core/journeySpine.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useAppStore } from '../store/useAppStore.ts';

export function LearnerHomePage() {
  useDocumentTitle('Your Journey — DriverNotFound');
  const completedUnits = useAppStore((s) => s.completedUnits);
  const missionStars = useAppStore((s) => s.missionStars);
  const cloneModel = useAppStore((s) => s.cloneModel);
  const neatChampion = useAppStore((s) => s.neatChampion);
  const ppoModel = useAppStore((s) => s.ppoModel);

  const progress = {
    completedUnits,
    missionStars,
    hasCloneModel: Boolean(cloneModel),
    hasNeatChampion: Boolean(neatChampion),
    hasPpoModel: Boolean(ppoModel),
  };

  const currentStep = getCurrentJourneyStep(progress);
  const chapters = computeJourneyChapters(progress);
  const totalStars = Object.values(missionStars).reduce((a, b) => a + b, 0);
  const directorMsg = getDirectorMessage({ route: '/home', currentStep });

  return (
    <div className="min-h-screen grid-bg text-[#f2f4f8] overflow-x-clip">
      <TopBar subtitle="Your 5-Chapter Journey" />

      <main className="max-w-[1040px] mx-auto px-4 sm:px-6 py-6 sm:py-9 flex flex-col gap-6 pb-safe">
        <ProfessorDirectorBar message={directorMsg} />

        {/* #1 Focal Card: Active Journey Step */}
        <section className="reticle p-5 sm:p-7 bg-[#121822] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tab text-[11px] font-bold uppercase tracking-[0.09em] text-[#d98a4a]">
              Chapter {currentStep.chapterNumber} of 5 · {currentStep.chapterTitle}
            </span>
            <span className="font-mono-tab text-[11.5px] text-[#4ade80] font-bold">
              {currentStep.percentComplete}% Complete
            </span>
          </div>

          <h1 className="font-display text-[24px] sm:text-[32px] font-bold tracking-[-0.025em] leading-tight m-0">
            {currentStep.stepTitle}
          </h1>

          <p className="prose-workshop text-[15px] m-0 max-w-[60ch]">
            {currentStep.whyItMatters}
          </p>

          {/* Calm Progress Bar */}
          <div className="h-2.5 bg-[#090d13] rounded-full overflow-hidden border border-[rgba(180,194,214,0.12)]">
            <div
              className="h-full bg-[#d98a4a] progress-fill rounded-full"
              style={{ width: `${Math.max(3, currentStep.percentComplete)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-[12.5px] text-[#8e9cb2]">
              <strong className="text-[#b6c2d4]">Next after this:</strong> {currentStep.nextStepPreview}
            </div>
            <Link
              to={currentStep.route}
              className="dnf-btn dnf-signal-go !min-h-[48px] !px-5 !text-[14.5px] w-full sm:w-auto"
            >
              <Play className="w-4 h-4 fill-current" />
              Continue: {currentStep.ctaLabel} →
            </Link>
          </div>
        </section>

        {/* 5-Chapter Mastery Spine Overview */}
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[19px] sm:text-[21px] font-bold m-0">
              Your 5-Chapter Path
            </h2>
            <span className="text-[12.5px] text-[#8e9cb2]">
              Free to explore any chapter anytime
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {chapters.map((ch) => (
              <Link
                key={ch.number}
                to={ch.route}
                className={`rounded-[8px] border p-3.5 no-underline flex flex-col justify-between gap-3 transition-colors ${
                  ch.isCurrent
                    ? 'bg-[#172133] border-[#d98a4a]'
                    : ch.isComplete
                      ? 'bg-[#0e1918] border-[#34d399]/45'
                      : 'bg-[#0c1017] border-[rgba(180,194,214,0.16)] hover:border-[rgba(180,194,214,0.34)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <span className="font-mono-tab text-[10.5px] font-bold" style={{ color: ch.accent }}>
                      CH {ch.number}
                    </span>
                    {ch.isComplete ? (
                      <CheckCircle2 className="w-4 h-4 text-[#4ade80]" aria-label="Completed" />
                    ) : ch.isCurrent ? (
                      <span className="font-mono-tab text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] bg-[#d98a4a]/20 border border-[#d98a4a]/55 text-[#fcd39c]">
                        Current · {ch.completedItems}/{ch.totalItems}
                      </span>
                    ) : (
                      <span className="font-mono-tab text-[10.5px] text-[#b6c2d4]">
                        {ch.completedItems} of {ch.totalItems}
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-[14px] text-[#f2f4f8] leading-snug">
                    {ch.title}
                  </div>
                  <div className="text-[11.5px] text-[#8e9cb2] mt-1 leading-snug">
                    {ch.subtitle}
                  </div>
                </div>
                <div className="h-1.5 bg-[#07090d] rounded-full overflow-hidden">
                  <div
                    className="h-full progress-fill rounded-full"
                    style={{
                      width: `${Math.round((ch.completedItems / Math.max(1, ch.totalItems)) * 100)}%`,
                      background: ch.isComplete ? '#34d399' : ch.accent,
                    }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Secondary Quiet Stats & Quick Labs */}
        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[rgba(180,194,214,0.12)]">
          <div className="bg-[#0c1017] border border-[rgba(180,194,214,0.14)] rounded-[7px] p-3.5">
            <div className="font-mono-tab text-[10px] uppercase text-[#8e9cb2]">Lessons Done</div>
            <div className="font-mono-tab text-[20px] font-bold text-[#f2f4f8] mt-0.5">{completedUnits.length} / 35</div>
          </div>
          <div className="bg-[#0c1017] border border-[rgba(180,194,214,0.14)] rounded-[7px] p-3.5">
            <div className="font-mono-tab text-[10px] uppercase text-[#8e9cb2]">Mission Stars</div>
            <div className="font-mono-tab text-[20px] font-bold text-[#f59e0b] mt-0.5">{totalStars} / 30</div>
          </div>
          <Link to="/play" className="bg-[#0c1017] border border-[rgba(180,194,214,0.14)] hover:border-[#38bdf8]/55 rounded-[7px] p-3.5 no-underline flex items-center justify-between gap-2 text-[#f2f4f8]">
            <div>
              <div className="font-mono-tab text-[10px] uppercase text-[#7dd3fc]">Free Sandbox</div>
              <div className="text-[14px] font-semibold mt-0.5">Proving Ground</div>
            </div>
            <Compass className="w-4.5 h-4.5 text-[#7dd3fc] shrink-0" />
          </Link>
          <Link to="/stack" className="bg-[#0c1017] border border-[rgba(180,194,214,0.14)] hover:border-[#d98a4a]/55 rounded-[7px] p-3.5 no-underline flex items-center justify-between gap-2 text-[#f2f4f8]">
            <div>
              <div className="font-mono-tab text-[10px] uppercase text-[#f5b982]">Build &amp; Compare</div>
              <div className="text-[14px] font-semibold mt-0.5 flex items-center gap-1">Car Brain Builder <ArrowRight className="w-3.5 h-3.5" /></div>
            </div>
            <Layers className="w-4.5 h-4.5 text-[#f5b982] shrink-0" />
          </Link>
          <Link to="/brains" className="bg-[#16110c] border border-[#d98a4a]/45 hover:border-[#f5b982] rounded-[7px] p-3.5 no-underline flex items-center justify-between gap-2 text-[#f2f4f8] sm:col-span-2 lg:col-span-4">
            <div>
              <div className="font-mono-tab text-[10px] uppercase text-[#f5b982]">Visual Studio</div>
              <div className="text-[14.5px] font-semibold mt-0.5">Explore How the 4 Brains Work (Atlas, Echo, Darwin &amp; Nova)</div>
            </div>
            <ArrowRight className="w-4.5 h-4.5 text-[#f5b982] shrink-0" />
          </Link>
        </section>
      </main>
    </div>
  );
}
