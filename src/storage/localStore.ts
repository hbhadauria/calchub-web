export type CalcHubSkin = 'aurora' | 'ledger' | 'matrix' | 'minimal_black';
export type ThemePolarity = 'system' | 'light' | 'dark';
export type GradientMode = 'auto' | 'aurora' | 'sunset' | 'emerald' | 'ocean' | 'solid_off';
export type AnalyticsConsent = 'unset' | 'granted' | 'denied';

export interface ThemeSettings {
  skin: CalcHubSkin;
  polarity: ThemePolarity;
  gradientMode: GradientMode;
}

const THEME_SETTINGS_KEY = 'calchub.web.themeSettings';
const FAVORITES_KEY = 'calchub.web.favorites';
const ANALYTICS_CONSENT_KEY = 'calchub.web.analyticsConsent';

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  skin: 'aurora',
  polarity: 'system',
  gradientMode: 'auto'
};

const VALID_SKINS = new Set<CalcHubSkin>(['aurora', 'ledger', 'matrix', 'minimal_black']);
const VALID_POLARITIES = new Set<ThemePolarity>(['system', 'light', 'dark']);
const VALID_GRADIENTS = new Set<GradientMode>([
  'auto',
  'aurora',
  'sunset',
  'emerald',
  'ocean',
  'solid_off'
]);

/**
 * Reads user theme settings from browser localStorage only.
 * Never makes any remote requests.
 */
export function loadThemeSettings(): ThemeSettings {
  try {
    const raw = window.localStorage.getItem(THEME_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_THEME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
    return {
      skin: parsed.skin && VALID_SKINS.has(parsed.skin) ? parsed.skin : DEFAULT_THEME_SETTINGS.skin,
      polarity:
        parsed.polarity && VALID_POLARITIES.has(parsed.polarity)
          ? parsed.polarity
          : DEFAULT_THEME_SETTINGS.polarity,
      gradientMode:
        parsed.gradientMode && VALID_GRADIENTS.has(parsed.gradientMode)
          ? parsed.gradientMode
          : DEFAULT_THEME_SETTINGS.gradientMode
    };
  } catch {
    return { ...DEFAULT_THEME_SETTINGS };
  }
}

export function saveThemeSettings(settings: ThemeSettings): void {
  try {
    window.localStorage.setItem(THEME_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Reads favorite calculator slugs from browser localStorage.
 */
export function loadFavorites(): Set<string> {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    }
  } catch {
    // Ignore malformed localStorage data.
  }
  return new Set();
}

export function saveFavorites(favorites: Set<string>): void {
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]));
  } catch {
    // Ignore storage access errors.
  }
}

export function loadAnalyticsConsent(): AnalyticsConsent {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'unset';
    const raw = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (raw === 'granted' || raw === 'denied') return raw;
    return 'unset';
  } catch {
    return 'unset';
  }
}

export function saveAnalyticsConsent(consent: AnalyticsConsent): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (consent === 'unset') {
      window.localStorage.removeItem(ANALYTICS_CONSENT_KEY);
    } else {
      window.localStorage.setItem(ANALYTICS_CONSENT_KEY, consent);
    }
  } catch {
    // Ignore storage access errors.
  }
}

export function clearAnalyticsConsent(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(ANALYTICS_CONSENT_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
