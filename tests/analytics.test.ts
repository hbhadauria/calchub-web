import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAnalyticsStatus,
  initAnalytics,
  isBrowserPrivacySignalActive,
  isValidMeasurementId,
  resetAnalyticsConsent,
  resetAnalyticsStateForTests,
  sanitizePath,
  setAnalyticsConsent,
  trackCalculatorOpen,
  trackCsvExport,
  trackPageView,
  trackThemeChange
} from '../src/analytics/ga4';

interface MockScript {
  async: boolean;
  src: string;
  attrs: Record<string, string>;
  setAttribute: (k: string, v: string) => void;
}

function installBrowserMocks(privacy?: { globalPrivacyControl?: boolean; doNotTrack?: string | null }) {
  const store = new Map<string, string>();
  const appendedScripts: MockScript[] = [];
  const cookieWrites: string[] = [];

  const mockWindow: Record<string, unknown> = {
    doNotTrack: null,
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      get length() {
        return store.size;
      }
    }
  };

  const mockDocument = {
    cookieValue: '',
    get cookie() {
      return this.cookieValue;
    },
    set cookie(val: string) {
      cookieWrites.push(val);
      this.cookieValue = val;
    },
    querySelector: (sel: string) => {
      if (sel === 'script[data-calchub-ga4="true"]') {
        return appendedScripts.find((s) => s.attrs['data-calchub-ga4'] === 'true') ?? null;
      }
      return null;
    },
    createElement: (tag: string) => {
      if (tag !== 'script') throw new Error(`Unexpected tag: ${tag}`);
      const script: MockScript = {
        async: false,
        src: '',
        attrs: {},
        setAttribute: (k: string, v: string) => {
          script.attrs[k] = v;
        }
      };
      return script;
    },
    head: {
      appendChild: (el: MockScript) => {
        appendedScripts.push(el);
        return el;
      }
    }
  };

  vi.stubGlobal('window', mockWindow);
  vi.stubGlobal('document', mockDocument);
  vi.stubGlobal('navigator', {
    globalPrivacyControl: privacy?.globalPrivacyControl ?? false,
    doNotTrack: privacy?.doNotTrack ?? null
  });

  return { store, appendedScripts, cookieWrites, mockWindow };
}

function dataLayerCalls(mockWindow: Record<string, unknown>): unknown[][] {
  const layer = (mockWindow.dataLayer as unknown[] | undefined) ?? [];
  return layer.map((entry) => Array.from(entry as ArrayLike<unknown>));
}

describe('Privacy-hardened GA4 analytics', () => {
  beforeEach(() => {
    resetAnalyticsStateForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates measurement IDs strictly', () => {
    expect(isValidMeasurementId('G-ABC1234567')).toBe(true);
    expect(isValidMeasurementId('  G-XYZ98765  ')).toBe(true);
    expect(isValidMeasurementId('')).toBe(false);
    expect(isValidMeasurementId('UA-123456-1')).toBe(false);
    expect(isValidMeasurementId('G-12')).toBe(false);
    expect(isValidMeasurementId(undefined)).toBe(false);
  });

  it('sanitizes route paths and strips query parameters and hashes', () => {
    expect(sanitizePath('/calchub-web/sip?salary=500000#results')).toBe('/calchub-web/sip');
    expect(sanitizePath('/calchub-web//about?tab=privacy')).toBe('/calchub-web/about');
    expect(sanitizePath('invalid path with spaces!')).toBe('/calchub-web/');
  });

  it('detects Global Privacy Control and Do Not Track signals', () => {
    expect(isBrowserPrivacySignalActive({ globalPrivacyControl: true, doNotTrack: null }, {})).toBe(true);
    expect(isBrowserPrivacySignalActive({ globalPrivacyControl: false, doNotTrack: '1' }, {})).toBe(true);
    expect(isBrowserPrivacySignalActive({ globalPrivacyControl: false, doNotTrack: 'yes' }, {})).toBe(true);
    expect(isBrowserPrivacySignalActive({ globalPrivacyControl: false, doNotTrack: null }, { doNotTrack: '1' })).toBe(true);
    expect(isBrowserPrivacySignalActive({ globalPrivacyControl: false, doNotTrack: '0' }, { doNotTrack: null })).toBe(false);
  });

  it('sends 0 bytes and injects no script when unconfigured, unset, denied, or GPC-enabled', () => {
    // 1. Empty Measurement ID
    let env = installBrowserMocks();
    let status = initAnalytics('');
    expect(status.configured).toBe(false);
    expect(status.active).toBe(false);
    expect(status.canPrompt).toBe(false);
    trackPageView('/calchub-web/sip', 'SIP', '');
    expect(env.appendedScripts).toHaveLength(0);

    // 2. Configured ID but consent unset (default off)
    vi.unstubAllGlobals();
    resetAnalyticsStateForTests();
    env = installBrowserMocks();
    status = initAnalytics('G-TEST123456');
    expect(status.configured).toBe(true);
    expect(status.consent).toBe('unset');
    expect(status.active).toBe(false);
    expect(status.canPrompt).toBe(true);
    trackCalculatorOpen('sip', 'investment', 'G-TEST123456');
    expect(env.appendedScripts).toHaveLength(0);

    // 3. Explicit deny
    status = setAnalyticsConsent('denied', 'G-TEST123456');
    expect(status.active).toBe(false);
    expect(status.canPrompt).toBe(false);
    expect(env.appendedScripts).toHaveLength(0);

    // 4. Granted in storage but GPC enabled -> auto-disabled
    vi.unstubAllGlobals();
    resetAnalyticsStateForTests();
    env = installBrowserMocks({ globalPrivacyControl: true });
    env.store.set('calchub.web.analyticsConsent', 'granted');
    status = initAnalytics('G-TEST123456');
    expect(status.privacySignalActive).toBe(true);
    expect(status.active).toBe(false);
    expect(status.canPrompt).toBe(false);
    expect(env.appendedScripts).toHaveLength(0);
  });

  it('loads hardened gtag script on explicit opt-in and emits allowlisted events only', () => {
    const env = installBrowserMocks();
    const status = setAnalyticsConsent('granted', 'G-TEST123456');

    expect(status.active).toBe(true);
    expect(status.canPrompt).toBe(false);
    expect(env.appendedScripts).toHaveLength(1);
    expect(env.appendedScripts[0].src).toBe('https://www.googletagmanager.com/gtag/js?id=G-TEST123456');
    expect(env.appendedScripts[0].attrs['data-calchub-ga4']).toBe('true');

    trackPageView('/calchub-web/sip?amount=100000#calc', 'SIP — CalcHub', 'G-TEST123456');
    trackCalculatorOpen('sip', 'investment', 'G-TEST123456');
    trackCsvExport('sip', 'G-TEST123456');
    trackThemeChange('aurora', 'dark', 'G-TEST123456');

    const calls = dataLayerCalls(env.mockWindow);
    const configCall = calls.find((c) => c[0] === 'config');
    expect(configCall).toEqual([
      'config',
      'G-TEST123456',
      {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        anonymize_ip: true
      }
    ]);

    const pageViewCall = calls.find((c) => c[0] === 'event' && c[1] === 'page_view');
    expect(pageViewCall).toEqual([
      'event',
      'page_view',
      { page_path: '/calchub-web/sip', page_title: 'SIP — CalcHub' }
    ]);

    const csvCall = calls.find((c) => c[0] === 'event' && c[1] === 'csv_export');
    expect(csvCall).toEqual(['event', 'csv_export', { calculator_slug: 'sip' }]);

    const themeCall = calls.find((c) => c[0] === 'event' && c[1] === 'theme_change');
    expect(themeCall).toEqual([
      'event',
      'theme_change',
      { theme_skin: 'aurora', theme_polarity: 'dark' }
    ]);
  });

  it('revokes consent on opt-out or reset and sets ga-disable flag', () => {
    const env = installBrowserMocks();
    setAnalyticsConsent('granted', 'G-TEST123456');

    const deniedStatus = setAnalyticsConsent('denied', 'G-TEST123456');
    expect(deniedStatus.active).toBe(false);
    expect(deniedStatus.consent).toBe('denied');
    expect(env.mockWindow['ga-disable-G-TEST123456']).toBe(true);
    expect(env.cookieWrites.some((c) => c.startsWith('_ga=; Max-Age=0'))).toBe(true);

    const calls = dataLayerCalls(env.mockWindow);
    const lastConsentUpdate = [...calls].reverse().find((c) => c[0] === 'consent' && c[1] === 'update');
    expect(lastConsentUpdate?.[2]).toMatchObject({ analytics_storage: 'denied' });

    const resetStatus = resetAnalyticsConsent('G-TEST123456');
    expect(resetStatus.consent).toBe('unset');
    expect(getAnalyticsStatus('G-TEST123456').active).toBe(false);
  });
});
