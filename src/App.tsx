import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import { OfflineBanner } from './components/OfflineBanner.tsx';
import { ScrollToTop } from './components/ScrollToTop.tsx';
import { ShortcutsModal } from './components/ShortcutsModal.tsx';
import { TermRefresherModal } from './components/TermRefresherModal.tsx';
import { AcademyStudioPage } from './pages/AcademyStudioPage.tsx';
import { CloneLabPage } from './pages/CloneLabPage.tsx';
import { EvolveLabPage } from './pages/EvolveLabPage.tsx';
import { ExamPage } from './pages/ExamPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LearnerHomePage } from './pages/LearnerHomePage.tsx';
import { ProvingGroundPage } from './pages/ProvingGroundPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { StackStudioPage } from './pages/StackStudioPage.tsx';
import { useAppStore } from './store/useAppStore.ts';

export function App() {
  const hydrate = useAppStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <AppErrorBoundary scopeLabel="DriverNotFound Shell">
      <BrowserRouter>
        <ScrollToTop />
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
            path="/settings"
            element={
              <AppErrorBoundary scopeLabel="Settings & Privacy">
                <SettingsPage />
              </AppErrorBoundary>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <TermRefresherModal />
        <ShortcutsModal />
        <OfflineBanner />
      </BrowserRouter>
    </AppErrorBoundary>
  );
}

export default App;
