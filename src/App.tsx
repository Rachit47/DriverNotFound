import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TermRefresherModal } from './components/TermRefresherModal.tsx';
import { AcademyStudioPage } from './pages/AcademyStudioPage.tsx';
import { CloneLabPage } from './pages/CloneLabPage.tsx';
import { EvolveLabPage } from './pages/EvolveLabPage.tsx';
import { ExamPage } from './pages/ExamPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { ProvingGroundPage } from './pages/ProvingGroundPage.tsx';
import { useAppStore } from './store/useAppStore.ts';

export function App() {
  const hydrate = useAppStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/academy/:slug" element={<AcademyStudioPage />} />
        <Route path="/academy" element={<Navigate to="/academy/module-1" replace />} />
        <Route path="/play" element={<ProvingGroundPage />} />
        <Route path="/clone" element={<CloneLabPage />} />
        <Route path="/evolve" element={<EvolveLabPage />} />
        <Route path="/exam" element={<ExamPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <TermRefresherModal />
    </BrowserRouter>
  );
}

export default App;
