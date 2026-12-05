
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { GlobalErrorBoundary } from './components/GlobalErrorBoundary';
import { crashReporter } from './lib/crashReporter';

// After a new release, an open tab may still ask for old file names that no
// longer exist ("Failed to fetch dynamically imported module"). Reload once to
// pick up the new version instead of showing the error.
const RELOAD_KEY = 'medikno:chunk-reload-at';
const reloadForNewVersion = () => {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
  if (Date.now() - last < 30_000) return; // avoid reload loops
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
};
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); reloadForNewVersion(); });
window.addEventListener('unhandledrejection', (e) => {
  const msg = String((e as PromiseRejectionEvent).reason?.message || '');
  if (/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(msg)) {
    reloadForNewVersion();
  }
});

crashReporter.init();

// Auto-recover from stale chunk errors after a deploy (one reload max).
const isChunkError = (msg: string) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|error loading dynamically imported module/i.test(msg);

const tryReloadOnce = (msg: string) => {
  if (!isChunkError(msg)) return;
  if (sessionStorage.getItem('chunk-reload')) return;
  sessionStorage.setItem('chunk-reload', '1');
  window.location.reload();
};

window.addEventListener('error', (e) => tryReloadOnce(e.message || ''));
window.addEventListener('unhandledrejection', (e) =>
  tryReloadOnce(String((e.reason as Error)?.message ?? e.reason ?? ''))
);
window.addEventListener('load', () => sessionStorage.removeItem('chunk-reload'));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <GlobalErrorBoundary>
      <App />
    </GlobalErrorBoundary>
  </React.StrictMode>
);

// KAN-74: freeze the page behind any open pop-up. Radix only locks <body>,
// but our app shells scroll inside their own containers.
const syncModalLock = () => {
  const open = !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
  document.documentElement.toggleAttribute('data-modal-open', open);
};
new MutationObserver(syncModalLock).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state'] });
