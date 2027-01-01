import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import { OfflineBanner } from './components/OfflineBanner.tsx';
import { ScrollToTop } from './components/ScrollToTop.tsx';
import { ShortcutsModal } from './components/ShortcutsModal.tsx';
import { TermRefresherModal } from './components/TermRefresherModal.tsx';
import { useAppStore } from './store/useAppStore.ts';

const LandingPage = lazy(() =>
  import('./pages/LandingPage.tsx').then((m) => ({ default: m.LandingPage }))
);
const LearnerHomePage = lazy(() =>
  import('./pages/LearnerHomePage.tsx').then((m) => ({ default: m.LearnerHomePage }))
);
const AcademyStudioPage = lazy(() =>
  import('./pages/AcademyStudioPage.tsx').then((m) => ({ default: m.AcademyStudioPage }))
);
const ProvingGroundPage = lazy(() =>
  import('./pages/ProvingGroundPage.tsx').then((m) => ({ default: m.ProvingGroundPage }))
);
const CloneLabPage = lazy(() =>
  import('./pages/CloneLabPage.tsx').then((m) => ({ default: m.CloneLabPage }))
);
const EvolveLabPage = lazy(() =>
  import('./pages/EvolveLabPage.tsx').then((m) => ({ default: m.EvolveLabPage }))
);
const ExamPage = lazy(() =>
  import('./pages/ExamPage.tsx').then((m) => ({ default: m.ExamPage }))
);
const StackStudioPage = lazy(() =>
  import('./pages/StackStudioPage.tsx').then((m) => ({ default: m.StackStudioPage }))
);
const BrainsStudioPage = lazy(() =>
  import('./pages/BrainsStudioPage.tsx').then((m) => ({ default: m.BrainsStudioPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage.tsx').then((m) => ({ default: m.SettingsPage }))
);

function RouteLoading() {
  return (
    <div className="min-h-screen grid-bg text-[#b6c2d4] flex items-center justify-center p-6">
      <div className="font-mono-tab text-[13px] tracking-[0.06em] uppercase">
        Loading studio…
      </div>
    </div>
  );
}

export function App() {
  const hydrate = useAppStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <AppErrorBoundary scopeLabel="DriverNotFound Shell">
      <BrowserRouter>
        <ScrollToTop />
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/home"
              element={
                <AppErrorBoundary scopeLabel="Learner Home">
                  <LearnerHomePage />
                </AppErrorBoundary>
              }
            />
            <Route
              path="/academy/:slug"
              element={
                <AppErrorBoundary scopeLabel="Academy Studio">
                  <AcademyStudioPage />
                </AppErrorBoundary>
              }
            />
            <Route path="/academy" element={<Navigate to="/academy/module-1" replace />} />
            <Route
              path="/play"
              element={
                <AppErrorBoundary scopeLabel="Proving Ground">
                  <ProvingGroundPage />
                </AppErrorBoundary>
              }
            />
            <Route
              path="/clone"
              element={
                <AppErrorBoundary scopeLabel="Clone Lab">
                  <CloneLabPage />
                </AppErrorBoundary>
              }
            />
            <Route
              path="/evolve"
              element={
                <AppErrorBoundary scopeLabel="Evolution Lab">
                  <EvolveLabPage />
                </AppErrorBoundary>
              }
            />
            <Route
              path="/exam"
              element={
                <AppErrorBoundary scopeLabel="100-Road Exam">
                  <ExamPage />
                </AppErrorBoundary>
              }
            />
            <Route
              path="/stack"
              element={
                <AppErrorBoundary scopeLabel="Car Brain Builder">
                  <StackStudioPage />
                </AppErrorBoundary>
              }
            />
            <Route
              path="/brains"
              element={
                <AppErrorBoundary scopeLabel="How the 4 Brains Work">
                  <BrainsStudioPage />
                </AppErrorBoundary>
              }
            />
            <Route
              path="/settings"
              element={
                <AppErrorBoundary scopeLabel="Settings & Privacy">
                  <SettingsPage />
                </AppErrorBoundary>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <TermRefresherModal />
        <ShortcutsModal />
        <OfflineBanner />
      </BrowserRouter>
    </AppErrorBoundary>
  );
}

export default App;
