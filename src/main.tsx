import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {safeReadJson} from './utils/apiClient';

declare const __EHA_BUILD_ID__: string;

declare global {
  interface Window {
    __EHA_APP_MOUNTED__?: boolean;
    __EHA_SHOW_BOOT_RECOVERY__?: (reason?: string) => void;
  }
}

const EHA_BUILD_VERSION =
  typeof __EHA_BUILD_ID__ !== 'undefined' ? __EHA_BUILD_ID__ : '2026-12-01';

async function clearServiceWorkersAndCaches() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if (typeof window !== 'undefined' && window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore
  }
}

try {
  const currentVersion = localStorage.getItem('eha_build_ver');
  if (import.meta.env.PROD && currentVersion && currentVersion !== EHA_BUILD_VERSION) {
    localStorage.setItem('eha_build_ver', EHA_BUILD_VERSION);
    void clearServiceWorkersAndCaches().finally(() => {
      if (!sessionStorage.getItem('eha_reloaded_for_' + EHA_BUILD_VERSION)) {
        sessionStorage.setItem('eha_reloaded_for_' + EHA_BUILD_VERSION, '1');
        window.location.reload();
      }
    });
  } else if (!currentVersion || !import.meta.env.PROD) {
    localStorage.setItem('eha_build_ver', EHA_BUILD_VERSION);
  }
} catch {}

// Background version check ensures newly published builds replace cached assets automatically without user intervention
async function checkServerVersionAndRefresh() {
  try {
    const res = await fetch(`/api/version?t=${Date.now()}`, {cache: 'no-store'});
    if (!res.ok) return;
    const ctype = res.headers.get('content-type') || '';
    if (!ctype.includes('application/json')) return;
    const data = await safeReadJson<{buildId?: string}>(res, {});
    if (
      data.buildId &&
      data.buildId !== EHA_BUILD_VERSION &&
      import.meta.env.PROD &&
      !sessionStorage.getItem('eha_ver_synced_' + data.buildId)
    ) {
      sessionStorage.setItem('eha_ver_synced_' + data.buildId, '1');
      localStorage.setItem('eha_build_ver', data.buildId);
      await clearServiceWorkersAndCaches();
      window.location.reload();
    }
  } catch {
    // ignore transient offline errors
  }
}

if (typeof window !== 'undefined') {
  try {
    if (window.caches && caches.delete) {
      void caches.delete('eha-pages-live');
      void caches.delete('eha-api-read-cache');
    }
  } catch {}
  void checkServerVersionAndRefresh();
  window.addEventListener('focus', () => {
    void checkServerVersionAndRefresh();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkServerVersionAndRefresh();
    }
  });
  setInterval(() => {
    void checkServerVersionAndRefresh();
  }, 60_000);
  if ('serviceWorker' in navigator) {
    if (!import.meta.env.PROD) {
      void clearServiceWorkersAndCaches();
    } else {
      let swRefreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swRefreshing) return;
        swRefreshing = true;
        window.location.reload();
      });
    }
  }
}

try {
  const rootEl = document.getElementById('root');
  if (rootEl) {
    createRoot(rootEl).render(<App />);
    window.__EHA_APP_MOUNTED__ = true;
  }
} catch (err) {
  window.__EHA_SHOW_BOOT_RECOVERY__?.(
    err instanceof Error ? err.message : 'Failed to initialize application'
  );
}

