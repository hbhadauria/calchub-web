export type CalcHubSkin = 'aurora' | 'ledger' | 'matrix' | 'minimal_black';
export type ThemePolarity = 'system' | 'light' | 'dark';
export type GradientMode = 'auto' | 'aurora' | 'sunset' | 'emerald' | 'ocean' | 'solid_off';
export type AnalyticsConsent = 'unset' | 'granted' | 'denied';
export type GuessGrade = 'bullseye' | 'close' | 'surprise';

export interface ThemeSettings {
  skin: CalcHubSkin;
  polarity: ThemePolarity;
  gradientMode: GradientMode;
}

export interface LearnGuessRecord {
  guess: number;
  accuracyPct: number;
  grade: GuessGrade;
}

export interface LearnMythRecord {
  choiceId: string;
  correct: boolean;
}

export interface LearnProgress {
  completedInsights: string[];
  completedMissions: string[];
  answeredMyths: Record<string, LearnMythRecord>;
  completedGuesses: Record<string, LearnGuessRecord>;
  homeStripDismissed?: boolean;
}

export interface SavedScenario {
  id: string;
  slug: string;
  title: string;
  summary: string;
  resultFormatted: string;
  inputs: Record<string, number>;
  savedAt: number;
}

const THEME_SETTINGS_KEY = 'calchub.web.themeSettings';
const FAVORITES_KEY = 'calchub.web.favorites';
const ANALYTICS_CONSENT_KEY = 'calchub.web.analyticsConsent';
export const LEARN_PROGRESS_KEY = 'calchub.web.learnProgress';
export const VAULT_SCENARIOS_KEY = 'calchub.web.savedScenarios';

export const DEFAULT_VAULT_SCENARIOS: SavedScenario[] = [
  {
    id: 'preset_sip',
    slug: 'sip',
    title: 'Wealth SIP Plan',
    summary: '₹10,000/mo · 15 yrs @ 12%',
    resultFormatted: '₹50.46 L',
    inputs: { monthly: 10000, rate: 12, years: 15 },
    savedAt: 1
  },
  {
    id: 'preset_home_loan',
    slug: 'home-loan-emi',
    title: 'Dream Home EMI',
    summary: '₹50 L @ 8.5% · 20 yrs',
    resultFormatted: '₹43,391/mo',
    inputs: { principal: 5000000, rate: 8.5, years: 20 },
    savedAt: 2
  },
  {
    id: 'preset_fire',
    slug: 'retirement',
    title: 'FIRE Target @ 55',
    summary: '₹60,000/mo expense · 25x corpus',
    resultFormatted: '₹7.73 Cr',
    inputs: { age: 28, retireAge: 55, expense: 60000, inflation: 6, rate: 12 },
    savedAt: 3
  },
  {
    id: 'preset_tax',
    slug: 'income-tax',
    title: 'FY26 Tax Check',
    summary: '₹18 L CTC · New vs Old',
    resultFormatted: '₹1.51 L',
    inputs: { income: 1800000, deductions: 250000 },
    savedAt: 4
  }
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  skin: 'aurora',
  polarity: 'system',
  gradientMode: 'auto'
};

export const DEFAULT_LEARN_PROGRESS: LearnProgress = {
  completedInsights: [],
  completedMissions: [],
  answeredMyths: {},
  completedGuesses: {},
  homeStripDismissed: false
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

function uniqueStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item === 'string' && item.length > 0) {
      seen.add(item);
    }
  }
  return [...seen];
}

function sanitizeMyths(value: unknown): Record<string, LearnMythRecord> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, LearnMythRecord> = {};
  for (const [key, rec] of Object.entries(value as Record<string, unknown>)) {
    if (rec && typeof rec === 'object' && !Array.isArray(rec)) {
      const r = rec as Partial<LearnMythRecord>;
      if (typeof r.choiceId === 'string' && typeof r.correct === 'boolean') {
        out[key] = { choiceId: r.choiceId, correct: r.correct };
      }
    }
  }
  return out;
}

function sanitizeGuesses(value: unknown): Record<string, LearnGuessRecord> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, LearnGuessRecord> = {};
  for (const [key, rec] of Object.entries(value as Record<string, unknown>)) {
    if (rec && typeof rec === 'object' && !Array.isArray(rec)) {
      const r = rec as Partial<LearnGuessRecord>;
      if (
        typeof r.guess === 'number' &&
        Number.isFinite(r.guess) &&
        typeof r.accuracyPct === 'number' &&
        Number.isFinite(r.accuracyPct) &&
        (r.grade === 'bullseye' || r.grade === 'close' || r.grade === 'surprise')
      ) {
        out[key] = {
          guess: r.guess,
          accuracyPct: Math.max(0, Math.min(100, Math.round(r.accuracyPct))),
          grade: r.grade
        };
      }
    }
  }
  return out;
}

export function cloneDefaultLearnProgress(): LearnProgress {
  return {
    completedInsights: [],
    completedMissions: [],
    answeredMyths: {},
    completedGuesses: {},
    homeStripDismissed: false
  };
}

/**
 * Reads gamified Learn Lab progress from browser localStorage only.
 */
export function loadLearnProgress(): LearnProgress {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return cloneDefaultLearnProgress();
    }
    const raw = window.localStorage.getItem(LEARN_PROGRESS_KEY);
    if (!raw) return cloneDefaultLearnProgress();
    const parsed = JSON.parse(raw) as Partial<LearnProgress>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return cloneDefaultLearnProgress();
    }
    return {
      completedInsights: uniqueStringArray(parsed.completedInsights),
      completedMissions: uniqueStringArray(parsed.completedMissions),
      answeredMyths: sanitizeMyths(parsed.answeredMyths),
      completedGuesses: sanitizeGuesses(parsed.completedGuesses),
      homeStripDismissed: Boolean(parsed.homeStripDismissed)
    };
  } catch {
    return cloneDefaultLearnProgress();
  }
}

export function saveLearnProgress(progress: LearnProgress): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LEARN_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage access errors.
  }
}

export function clearLearnProgress(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(LEARN_PROGRESS_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

function sanitizeScenarioInputs(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      out[key] = raw;
    }
  }
  return out;
}

export function cloneDefaultVaultScenarios(): SavedScenario[] {
  return DEFAULT_VAULT_SCENARIOS.map((item) => ({
    ...item,
    inputs: { ...item.inputs }
  }));
}

function persistSavedScenarios(list: SavedScenario[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(VAULT_SCENARIOS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Loads locally saved calculator scenarios from browser localStorage only.
 */
export function loadSavedScenarios(): SavedScenario[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return cloneDefaultVaultScenarios();
    }
    const raw = window.localStorage.getItem(VAULT_SCENARIOS_KEY);
    if (!raw) return cloneDefaultVaultScenarios();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return cloneDefaultVaultScenarios();
    const list: SavedScenario[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const obj = entry as Partial<SavedScenario>;
      if (
        typeof obj.id === 'string' &&
        typeof obj.slug === 'string' &&
        typeof obj.title === 'string' &&
        typeof obj.summary === 'string' &&
        typeof obj.resultFormatted === 'string'
      ) {
        list.push({
          id: obj.id,
          slug: obj.slug,
          title: obj.title,
          summary: obj.summary,
          resultFormatted: obj.resultFormatted,
          inputs: sanitizeScenarioInputs(obj.inputs),
          savedAt: typeof obj.savedAt === 'number' && Number.isFinite(obj.savedAt) ? obj.savedAt : 0
        });
      }
    }
    return list;
  } catch {
    return cloneDefaultVaultScenarios();
  }
}

export function saveScenario(scenario: SavedScenario): SavedScenario[] {
  const sanitized: SavedScenario = {
    ...scenario,
    inputs: sanitizeScenarioInputs(scenario.inputs),
    savedAt: Number.isFinite(scenario.savedAt) ? scenario.savedAt : Date.now()
  };
  const current = loadSavedScenarios();
  const updated = [sanitized, ...current.filter((item) => item.id !== sanitized.id)].slice(0, 20);
  persistSavedScenarios(updated);
  return updated;
}

export function removeSavedScenario(id: string): SavedScenario[] {
  const updated = loadSavedScenarios().filter((item) => item.id !== id);
  persistSavedScenarios(updated);
  return updated;
}

export function resetDefaultScenarios(): SavedScenario[] {
  const defaults = cloneDefaultVaultScenarios();
  persistSavedScenarios(defaults);
  return defaults;
}
