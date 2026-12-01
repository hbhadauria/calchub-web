import { registerSW } from 'virtual:pwa-register';

let updateAvailable = false;
let offlineReady = false;
let updateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((cb) => cb());
}

export function initPwaUpdater(): void {
  if (!('serviceWorker' in navigator)) return;

  updateFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateAvailable = true;
      notify();
    },
    onOfflineReady() {
      offlineReady = true;
      notify();
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void registration.update();
        }
      });
    }
  });
}

export function hasPwaUpdate(): boolean {
  return updateAvailable;
}

export function isOfflineCacheReady(): boolean {
  return offlineReady;
}

export function onPwaCacheStateChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export async function applyPwaUpdate(): Promise<void> {
  if (updateFn) {
    await updateFn(true);
  } else {
    window.location.reload();
  }
}

export function dismissPwaUpdate(): void {
  updateAvailable = false;
  notify();
}
