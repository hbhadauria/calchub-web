export type ClientPlatform = 'ios' | 'android' | 'desktop-mac' | 'desktop-win' | 'desktop-linux';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

export function detectClientPlatform(): ClientPlatform {
  if (typeof navigator === 'undefined') return 'desktop-mac';
  const ua = navigator.userAgent || '';
  const maxTouch = navigator.maxTouchPoints ?? 0;

  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1)) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  if (/Mac/i.test(ua)) {
    return 'desktop-mac';
  }
  if (/Win/i.test(ua)) {
    return 'desktop-win';
  }
  return 'desktop-linux';
}

export function initPwaInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    listeners.forEach((cb) => cb());
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((cb) => cb());
  });
}

export function canInstallPwa(): boolean {
  return deferredPrompt !== null;
}

export function onInstallAvailabilityChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export async function triggerPwaInstall(): Promise<boolean> {
  if (!deferredPrompt) return false;
  await deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  deferredPrompt = null;
  listeners.forEach((cb) => cb());
  return choice.outcome === 'accepted';
}
