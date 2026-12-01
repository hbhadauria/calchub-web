import {
  clearAnalyticsConsent,
  loadAnalyticsConsent,
  saveAnalyticsConsent,
  type AnalyticsConsent
} from '../storage/localStore';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    doNotTrack?: string | null;
    [key: string]: unknown;
  }
}

export interface AnalyticsStatus {
  configured: boolean;
  consent: AnalyticsConsent;
  privacySignalActive: boolean;
  active: boolean;
  canPrompt: boolean;
  statusLabel: string;
}

const MEASUREMENT_ID_RE = /^G-[A-Z0-9]{6,20}$/i;
const SAFE_ROUTE_PATH_RE = /^[a-zA-Z0-9/_-]+$/;

let scriptLoadedForId: string | null = null;

export function resetAnalyticsStateForTests(): void {
  scriptLoadedForId = null;
}

export function isValidMeasurementId(id: string | undefined | null): boolean {
  return typeof id === 'string' && MEASUREMENT_ID_RE.test(id.trim());
}

export function sanitizePath(rawPath: string): string {
  const withoutQueryOrHash = rawPath.split('#')[0]?.split('?')[0] ?? '';
  const collapsed = withoutQueryOrHash.replace(/\/{2,}/g, '/').trim();
  if (!collapsed || !collapsed.startsWith('/') || !SAFE_ROUTE_PATH_RE.test(collapsed)) {
    return '/calchub-web/';
  }
  return collapsed;
}

export function isBrowserPrivacySignalActive(
  nav?: { globalPrivacyControl?: boolean; doNotTrack?: string | null },
  win?: { doNotTrack?: string | null }
): boolean {
  const n =
    nav ??
    (typeof navigator !== 'undefined'
      ? (navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string | null })
      : undefined);
  const w = win ?? (typeof window !== 'undefined' ? window : undefined);
  return (
    n?.globalPrivacyControl === true ||
    n?.doNotTrack === '1' ||
    n?.doNotTrack === 'yes' ||
    w?.doNotTrack === '1'
  );
}

function getConfiguredMeasurementId(override?: string): string {
  const envId =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_GA_MEASUREMENT_ID
      : undefined;
  const candidate = (override ?? envId ?? '').trim();
  return isValidMeasurementId(candidate) ? candidate : '';
}

function expireGaCookies(): void {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = '_ga=; Max-Age=0; path=/; SameSite=Lax';
    const parts = typeof document.cookie === 'string' ? document.cookie.split(';') : [];
    for (const part of parts) {
      const name = part.split('=')[0]?.trim();
      if (name && name.startsWith('_ga_')) {
        document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
      }
    }
  } catch {
    // Ignore cookie access errors in restricted sandboxes.
  }
}

function loadGtagScript(measurementId: string): void {
  if (typeof window === 'undefined') return;

  window[`ga-disable-${measurementId}`] = false;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtagImpl() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }

  if (scriptLoadedForId === measurementId) {
    window.gtag('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    return;
  }

  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });
  window.gtag('consent', 'update', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    anonymize_ip: true
  });

  if (typeof document !== 'undefined' && document.head) {
    const existing = document.querySelector?.('script[data-calchub-ga4="true"]');
    if (!existing) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
      script.setAttribute('data-calchub-ga4', 'true');
      document.head.appendChild(script);
    }
  }

  scriptLoadedForId = measurementId;
}

export function getAnalyticsStatus(overrideMeasurementId?: string): AnalyticsStatus {
  const configured = getConfiguredMeasurementId(overrideMeasurementId).length > 0;
  const consent = loadAnalyticsConsent();
  const privacySignalActive = isBrowserPrivacySignalActive();
  const active = configured && !privacySignalActive && consent === 'granted';
  const canPrompt = configured && !privacySignalActive && consent === 'unset';

  let statusLabel = 'Off by Default (0 Bytes)';
  if (privacySignalActive) {
    statusLabel = 'Auto-disabled (GPC / Do Not Track)';
  } else if (!configured) {
    statusLabel = 'Off (Not Configured in Build)';
  } else if (consent === 'granted') {
    statusLabel = 'Opted In (Hardened GA4)';
  } else if (consent === 'denied') {
    statusLabel = 'Off (Opted Out — 0 Bytes)';
  }

  return {
    configured,
    consent,
    privacySignalActive,
    active,
    canPrompt,
    statusLabel
  };
}

export function initAnalytics(overrideMeasurementId?: string): AnalyticsStatus {
  const id = getConfiguredMeasurementId(overrideMeasurementId);
  const consent = loadAnalyticsConsent();
  const privacySignalActive = isBrowserPrivacySignalActive();

  if (id && !privacySignalActive && consent === 'granted') {
    loadGtagScript(id);
  }

  return getAnalyticsStatus(overrideMeasurementId);
}

function disableMeasurementRuntime(id: string): void {
  if (typeof window === 'undefined') return;
  if (id) {
    window[`ga-disable-${id}`] = true;
  }
  window.gtag?.('consent', 'update', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });
  expireGaCookies();
}

export function setAnalyticsConsent(
  consent: Exclude<AnalyticsConsent, 'unset'>,
  overrideMeasurementId?: string
): AnalyticsStatus {
  saveAnalyticsConsent(consent);
  if (consent === 'granted') {
    return initAnalytics(overrideMeasurementId);
  }
  disableMeasurementRuntime(getConfiguredMeasurementId(overrideMeasurementId));
  return getAnalyticsStatus(overrideMeasurementId);
}

export function resetAnalyticsConsent(overrideMeasurementId?: string): AnalyticsStatus {
  clearAnalyticsConsent();
  disableMeasurementRuntime(getConfiguredMeasurementId(overrideMeasurementId));
  return getAnalyticsStatus(overrideMeasurementId);
}

function emitAllowedEvent(
  eventName: string,
  params: Record<string, string>,
  overrideMeasurementId?: string
): void {
  const status = getAnalyticsStatus(overrideMeasurementId);
  if (!status.active || typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return;
  }
  window.gtag('event', eventName, params);
}

export function trackPageView(
  pathname: string,
  pageTitle?: string,
  overrideMeasurementId?: string
): void {
  emitAllowedEvent(
    'page_view',
    {
      page_path: sanitizePath(pathname),
      page_title: (pageTitle ?? '').slice(0, 80)
    },
    overrideMeasurementId
  );
}

export function trackCalculatorOpen(
  slug: string,
  category: string,
  overrideMeasurementId?: string
): void {
  emitAllowedEvent(
    'calculator_open',
    {
      calculator_slug: slug,
      calculator_category: category
    },
    overrideMeasurementId
  );
}

export function trackThemeChange(
  skin: string,
  polarity: string,
  overrideMeasurementId?: string
): void {
  emitAllowedEvent(
    'theme_change',
    {
      theme_skin: skin,
      theme_polarity: polarity
    },
    overrideMeasurementId
  );
}

export function trackGetAppOpen(platform: string, overrideMeasurementId?: string): void {
  emitAllowedEvent(
    'get_app_open',
    {
      client_platform: platform
    },
    overrideMeasurementId
  );
}

export function trackPwaInstalled(platform: string, overrideMeasurementId?: string): void {
  emitAllowedEvent(
    'pwa_installed',
    {
      client_platform: platform
    },
    overrideMeasurementId
  );
}

export function trackCsvExport(slug: string, overrideMeasurementId?: string): void {
  emitAllowedEvent(
    'csv_export',
    {
      calculator_slug: slug
    },
    overrideMeasurementId
  );
}
