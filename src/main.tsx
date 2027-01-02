import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { recordDailyVisitCohort } from './utils/analytics.ts';
import { applyUiPrefs, loadUiPrefs } from './utils/uiPrefs.ts';
import App from './App.tsx';
import './index.css';

applyUiPrefs(loadUiPrefs());
recordDailyVisitCohort();

const isProd = (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD === true;
if ('serviceWorker' in navigator && isProd) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline cache registration optional; fail silently
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
