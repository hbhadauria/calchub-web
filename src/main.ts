import './styles/tokens.css';
import './styles/main.css';
import calculatorsData from '../shared/calculators.json';
import {
  CALCULATOR_SPECS,
  fmtCurrency,
  fmtPct,
  type CalculatorSpec,
  type EvaluatedCalculator
} from './data/calculatorSpecs';
import {
  getAnalyticsStatus,
  initAnalytics,
  resetAnalyticsConsent,
  setAnalyticsConsent,
  trackCalculatorOpen,
  trackCsvExport,
  trackGetAppOpen,
  trackPageView,
  trackPwaInstalled,
  trackThemeChange
} from './analytics/ga4';
import {
  calculateSip
} from './logic/calculators';
import {
  buildShareableScenarioUrl,
  decodeScenarioParams,
  encodeScenarioParams,
  parseCommandIntent,
  parseIndianShorthand,
  type CommandIntentResult
} from './logic/workbenchUtils';
import { renderAboutPage } from './pages/aboutPage';
import { renderAndroidPage } from './pages/androidPage';
import {
  renderCompareResultsHtml,
  renderFormulasGridHtml,
  renderToolsPage,
  renderUtilitiesResultsHtml,
  type FormulaCategoryFilter,
  type ToolsTab
} from './pages/toolsPage';
import {
  canInstallPwa,
  detectClientPlatform,
  initPwaInstall,
  onInstallAvailabilityChange,
  triggerPwaInstall,
  type ClientPlatform
} from './pwa/install';
import {
  applyPwaUpdate,
  dismissPwaUpdate,
  hasPwaUpdate,
  initPwaUpdater,
  onPwaCacheStateChange
} from './pwa/updater';
import {
  clearLearnProgress,
  loadAnalyticsConsent,
  loadFavorites,
  loadLearnProgress,
  loadSavedScenarios,
  loadThemeSettings,
  removeSavedScenario,
  resetDefaultScenarios,
  saveFavorites,
  saveLearnProgress,
  saveScenario,
  saveThemeSettings,
  VAULT_SCENARIOS_KEY,
  type CalcHubSkin,
  type GradientMode,
  type LearnProgress,
  type SavedScenario,
  type ThemePolarity,
  type ThemeSettings
} from './storage/localStore';
import {
  computeCategoryMastery,
  computeLearnSummary,
  evaluateMission,
  findInsightForSlug,
  gradeGuess,
  LEARN_CATALOG,
  pickDailySpotlight,
  type LearnCategory,
  type LearnMission
} from './logic/learnEngine';
import {
  renderLearnPage,
  renderMiniRingSvg,
  type LearnTab,
  type MissionFilter
} from './pages/learnPage';
import { downloadMoneyIqCard } from './ui/moneyIqCard';
import { buildVerdictHeadline, getChainedNextSteps } from './logic/verdictAndChaining';
import { downloadVerdictCard } from './ui/verdictShareCard';
import {
  animateMetric,
  attachCardTilt,
  attachChartScrubbers,
  attachSpotlightCards,
  syncSliderFill,
  syncSlidingPill
} from './ui/animations';
import {
  renderCardPreviewChart,
  renderCardSparkline,
  renderComparisonBarChart,
  renderDonutChart,
  renderGrowthAreaChart,
  renderMilestoneTable,
  renderStackedBarChart,
  type GrowthSeriesPoint
} from './ui/charts';
import { renderCalculatorOrb } from './ui/icons';

type Category = 'investment' | 'loan' | 'tax' | 'retirement' | 'trading' | 'other';

interface CalculatorMeta {
  id: string;
  slug: string;
  name: string;
  category: Category;
  isPopular: boolean;
  subtitle: string;
  sampleValue: string;
  formula: string;
  status: 'ready' | 'planned';
}

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.hsb.calchub';
const GITHUB_REPO_URL = 'https://github.com/hbhadauria/calchub-web';
const GITHUB_ISSUES_CHOOSE_URL = `${GITHUB_REPO_URL}/issues/new/choose`;
const GITHUB_BUG_REPORT_URL = `${GITHUB_REPO_URL}/issues/new?template=bug_report.md`;
const GITHUB_FEATURE_REQUEST_URL = `${GITHUB_REPO_URL}/issues/new?template=feature_request.md`;
const PORTFOLIO_URL = 'https://hbhadauria.github.io/';

function buildCalcBugReportUrl(calcName: string): string {
  return `${GITHUB_BUG_REPORT_URL}&title=${encodeURIComponent(`[${calcName}]: `)}`;
}
const BASE_URL = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

const calculators = calculatorsData as CalculatorMeta[];

const SKIN_OPTIONS: { id: CalcHubSkin; title: string; subtitle: string }[] = [
  { id: 'aurora', title: 'Aurora', subtitle: 'Liquid Obsidian glass & electric-lime highlights' },
  { id: 'ledger', title: 'Ledger Paper', subtitle: 'Warm paper tones with classic print styling' },
  { id: 'matrix', title: 'Dot Matrix', subtitle: 'Retro digital display with high contrast' },
  { id: 'minimal_black', title: 'Minimal Black', subtitle: 'Pure AMOLED black with clean monochrome contrast' }
];

const POLARITY_OPTIONS: { id: ThemePolarity; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light Mode' },
  { id: 'dark', label: 'Dark Mode' }
];

const GRADIENT_OPTIONS: { id: GradientMode; label: string }[] = [
  { id: 'auto', label: 'By Screen' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'emerald', label: 'Emerald' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'solid_off', label: 'Solid Off' }
];

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// State
const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');
let themeSettings: ThemeSettings = loadThemeSettings();
let isThemeModalOpen = false;
let isInstallModalOpen = false;
let isMobileSearchOpen = false;
let isCommandPaletteOpen = false;
let commandQuery = '';
let commandActiveIndex = 0;
let lastHydratedUrlKey = '';
let lightboxImage: { src: string; title: string } | null = null;
const favorites = loadFavorites();
const SORT_LABELS: Record<'popular' | 'alpha' | 'category', string> = {
  popular: 'Sort: Popular',
  alpha: 'Sort: A–Z',
  category: 'Sort: Category'
};

let searchQuery = '';
let selectedFilter: 'all' | 'popular' | 'favorites' | Category = 'popular';
let sortMode: 'popular' | 'alpha' | 'category' = 'popular';
const activeValues: Record<string, Record<string, number>> = {};
const lastPrimaryNumeric: Record<string, number> = {};
const heroSip = { monthly: 10000, rate: 12, years: 10 };
let lastTrackedPath = '';
let learnProgress: LearnProgress = loadLearnProgress();
let learnTab: LearnTab = 'playbooks';
let learnGuessIndex = 0;
const learnGuessDrafts: Record<string, number> = {};
let learnMythIndex = 0;
let learnMissionFilter: MissionFilter = 'all';
let learnMissionCategory: 'all' | LearnCategory = 'all';
let activeMissionId: string | null = null;
let confirmResetLearn = false;
let savedScenarios: SavedScenario[] = loadSavedScenarios();
let toolsTab: ToolsTab = 'utilities';
let toolsAmount = 2_500_000;
let toolsReturn = 12;
let toolsInflation = 6;
let compareSurplus = 15_000;
let compareYears = 15;
let compareSipRate = 12;
let compareLoanRate = 8.5;
let formulaQuery = '';
let formulaCategory: FormulaCategoryFilter = 'all';
const calcNamesBySlug: Record<string, string> = Object.fromEntries(
  calculators.map((c) => [c.slug, c.name])
);

function resolveThemePolarity(polarity: ThemePolarity): 'light' | 'dark' {
  return polarity === 'system' ? (systemDarkQuery.matches ? 'dark' : 'light') : polarity;
}

function applyTheme(next: ThemeSettings): void {
  themeSettings = next;
  const resolved = resolveThemePolarity(themeSettings.polarity);
  const root = document.documentElement;
  root.setAttribute('data-skin', themeSettings.skin);
  root.setAttribute('data-theme', resolved);
  if (themeSettings.gradientMode === 'auto') {
    root.removeAttribute('data-gradient');
  } else {
    root.setAttribute('data-gradient', themeSettings.gradientMode);
  }
  saveThemeSettings(themeSettings);

  const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (metaTheme) {
    const bgColor = getComputedStyle(root).getPropertyValue('--bg-app').trim();
    if (bgColor) metaTheme.content = bgColor;
  }
}

function getChartColors(): { primaryColor: string; secondaryColor: string } {
  const styles = getComputedStyle(document.documentElement);
  return {
    primaryColor: styles.getPropertyValue('--chart-start').trim() || '#2DD4BF',
    secondaryColor: styles.getPropertyValue('--chart-end').trim() || '#A3E635'
  };
}

type RouteState =
  | { kind: 'home' }
  | { kind: 'learn' }
  | { kind: 'tools' }
  | { kind: 'about' }
  | { kind: 'android' }
  | { kind: 'calc'; calc: CalculatorMeta };

function resolveRoute(): RouteState {
  const path = window.location.pathname;
  const trimmed = path.startsWith(BASE_URL) ? path.slice(BASE_URL.length) : path.replace(/^\/+/, '');
  const clean = trimmed.replace(/\/+$/, '');
  if (!clean || clean === 'index.html') return { kind: 'home' };
  if (clean === 'learn') return { kind: 'learn' };
  if (clean === 'tools') return { kind: 'tools' };
  if (clean === 'about' || clean === 'privacy') return { kind: 'about' };
  if (clean === 'android') return { kind: 'android' };
  const calc = calculators.find((c) => c.slug === clean);
  return calc ? { kind: 'calc', calc } : { kind: 'home' };
}

function navigateTo(
  route: string | null,
  focusSearch = false,
  options: { keepMission?: boolean; prefill?: Record<string, number> } = {}
): void {
  let target = route ? `${BASE_URL}${route}` : BASE_URL;
  isInstallModalOpen = false;
  isThemeModalOpen = false;
  isMobileSearchOpen = false;
  isCommandPaletteOpen = false;
  lightboxImage = null;
  confirmResetLearn = false;
  if (!options.keepMission) {
    activeMissionId = null;
  }
  if (route && options.prefill && CALCULATOR_SPECS[route]) {
    const spec = CALCULATOR_SPECS[route];
    const merged = {
      ...Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue])),
      ...options.prefill
    };
    activeValues[route] = merged;
    const qs = encodeScenarioParams(spec, merged);
    if (qs) {
      target = `${target}?${qs}`;
      lastHydratedUrlKey = `${route}|?${qs}`;
    }
  } else {
    lastHydratedUrlKey = '';
  }
  window.history.pushState({}, '', target);
  render();
  if (focusSearch) {
    requestAnimationFrame(() => {
      const searchEl = document.getElementById('catalog-search') as HTMLInputElement | null;
      searchEl?.focus();
      searchEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function getCalcValues(slug: string, spec: CalculatorSpec): Record<string, number> {
  if (!activeValues[slug]) {
    activeValues[slug] = Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue]));
  }
  const search = window.location.search;
  const urlKey = `${slug}|${search}`;
  if (search && lastHydratedUrlKey !== urlKey) {
    const decoded = decodeScenarioParams(spec, search);
    if (Object.keys(decoded).length > 0) {
      activeValues[slug] = { ...activeValues[slug], ...decoded };
    }
    lastHydratedUrlKey = urlKey;
  }
  return activeValues[slug];
}

function renderAmbientCanvas(): string {
  return `
    <div class="ambient-canvas" aria-hidden="true">
      <div class="ambient-spotlight"></div>
      <div class="ambient-orb orb-1"></div>
      <div class="ambient-orb orb-2"></div>
      <div class="ambient-orb orb-3"></div>
      <div class="ambient-grain"></div>
    </div>
  `;
}

function renderHeader(route: RouteState): string {
  const activeSkinTitle = SKIN_OPTIONS.find((s) => s.id === themeSettings.skin)?.title ?? 'Aurora';
  return `
    <header class="topbar-wrap ${isMobileSearchOpen ? 'mobile-search-open' : ''}" id="topbar-wrap">
      <div class="topbar-pill">
        <div class="brand-group">
          <a href="${BASE_URL}" class="brand" data-nav="home">
            <img src="${BASE_URL}app-icon.png" alt="CalcHub app icon" />
            <span>CalcHub</span>
          </a>
          <nav class="nav-links" aria-label="Primary">
            <a href="${BASE_URL}" class="nav-link ${route.kind === 'home' ? 'active' : ''}" data-nav="home">Calculators</a>
            <a href="${BASE_URL}learn" class="nav-link ${route.kind === 'learn' ? 'active' : ''}" data-nav="learn">Learn</a>
            <a href="${BASE_URL}tools" class="nav-link ${route.kind === 'tools' ? 'active' : ''}" data-nav="tools">Tools</a>
            <a href="${BASE_URL}about" class="nav-link ${route.kind === 'about' ? 'active' : ''}" data-nav="about">About</a>
          </nav>
        </div>
        <div class="header-actions">
          <div class="topbar-search-wrap" id="topbar-search-wrap">
            <svg class="topbar-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7"/>
              <path d="M20 20l-3.5-3.5"/>
            </svg>
            <input
              id="catalog-search"
              class="topbar-search-input"
              type="search"
              placeholder="Search 42 calculators..."
              value="${escapeHtml(searchQuery)}"
              aria-label="Search calculators"
              autocomplete="off"
            />
            <button
              type="button"
              id="open-cmd-palette"
              class="topbar-search-kbd"
              title="Command Palette (⌘K or /)"
              aria-label="Open Command Palette"
            >⌘K</button>
            <div class="topbar-search-dropdown" id="topbar-search-dropdown" hidden></div>
          </div>
          <button
            type="button"
            class="btn theme-icon-btn"
            id="open-theme-modal"
            title="Appearance: ${escapeHtml(activeSkinTitle)}"
            aria-label="Customize theme and appearance (${escapeHtml(activeSkinTitle)})"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/>
              <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/>
              <circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>
              <circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/>
              <circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>
            </svg>
            <span class="skin-dot skin-dot-badge" aria-hidden="true"></span>
          </button>
          <button type="button" class="btn btn-get-app" data-open-get-app="true">
            Get App
          </button>
        </div>
      </div>
    </header>
  `;
}

function getCommandResults(): CommandIntentResult[] {
  return parseCommandIntent(commandQuery, calculators, CALCULATOR_SPECS);
}

function renderCommandPaletteResults(results: CommandIntentResult[]): string {
  if (results.length === 0) {
    return `<div class="cmd-empty">No matching calculators for "${escapeHtml(commandQuery)}". Try "sip 25k 12% 15y" or "44ada".</div>`;
  }
  const safeActive = Math.min(Math.max(0, commandActiveIndex), results.length - 1);
  return results
    .map(
      (item, idx) => `
        <button
          type="button"
          class="cmd-item ${idx === safeActive ? 'active' : ''}"
          data-cmd-index="${idx}"
          data-cmd-slug="${item.calc.slug}"
        >
          ${renderCalculatorOrb(item.calc.slug, item.calc.category, 32)}
          <div class="cmd-item-copy">
            <div class="cmd-item-title">
              <strong>${escapeHtml(item.calc.name)}</strong>
              <span class="cat-badge cat-${item.calc.category}">${item.calc.category}</span>
            </div>
            <span class="cmd-item-sub">${escapeHtml(item.calc.subtitle)}</span>
          </div>
          ${
            item.previewSummary
              ? `<span class="cmd-prefill-pill tnum">${escapeHtml(item.previewSummary)}</span>`
              : `<span class="card-arrow" aria-hidden="true">↗</span>`
          }
        </button>
      `
    )
    .join('');
}

function renderCommandPaletteModal(): string {
  if (!isCommandPaletteOpen) return '';
  const results = getCommandResults();
  return `
    <div class="cmd-modal-backdrop" id="cmd-palette-backdrop" role="dialog" aria-modal="true" aria-label="Calculator Command Palette">
      <div class="cmd-modal">
        <div class="cmd-input-row">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"/>
            <path d="M20 20l-3.5-3.5"/>
          </svg>
          <input
            id="cmd-palette-input"
            class="cmd-input"
            type="text"
            placeholder="Jump or prefill (e.g. sip 25k 12% 15y · 50L 8.5% 20y · 44ada)..."
            value="${escapeHtml(commandQuery)}"
            autocomplete="off"
            aria-label="Command palette search"
          />
          <button type="button" class="btn btn-ghost" id="close-cmd-palette" aria-label="Close command palette">Esc</button>
        </div>
        <div class="cmd-list" id="cmd-palette-results" role="listbox">
          ${renderCommandPaletteResults(results)}
        </div>
        <div class="cmd-foot-hints">
          <span><kbd>↑↓</kbd> navigate</span>
          <span><kbd>Enter</kbd> open &amp; prefill</span>
          <span>Supports <code>k</code>, <code>L</code>, <code>Cr</code>, <code>%</code>, <code>y</code></span>
        </div>
      </div>
    </div>
  `;
}

function renderThemeModal(): string {
  if (!isThemeModalOpen) return '';
  return `
    <div class="theme-modal-backdrop" id="theme-modal-backdrop" role="dialog" aria-modal="true" aria-label="Appearance settings">
      <div class="theme-modal">
        <div class="theme-modal-header">
          <h2>Appearance</h2>
          <button type="button" class="btn" id="close-theme-modal" aria-label="Close appearance settings">✕</button>
        </div>

        <div class="theme-section-label">Theme Skin</div>
        <div class="skin-grid">
          ${SKIN_OPTIONS.map(
            (s) => `
              <button
                type="button"
                class="skin-card ${themeSettings.skin === s.id ? 'active' : ''}"
                data-skin-option="${s.id}"
              >
                <strong>${escapeHtml(s.title)}</strong>
                <span>${escapeHtml(s.subtitle)}</span>
              </button>
            `
          ).join('')}
        </div>

        <div class="theme-section-label">Polarity</div>
        <div class="segmented-row">
          ${POLARITY_OPTIONS.map(
            (p) => `
              <button
                type="button"
                class="chip ${themeSettings.polarity === p.id ? 'active' : ''}"
                data-polarity-option="${p.id}"
              >${escapeHtml(p.label)}</button>
            `
          ).join('')}
        </div>

        <div class="theme-section-label">Gradient Wash (Aurora Only)</div>
        ${
          themeSettings.skin === 'aurora'
            ? `<div class="segmented-row">
                ${GRADIENT_OPTIONS.map(
                  (g) => `
                    <button
                      type="button"
                      class="chip ${themeSettings.gradientMode === g.id ? 'active' : ''}"
                      data-gradient-option="${g.id}"
                    >${escapeHtml(g.label)}</button>
                  `
                ).join('')}
              </div>`
            : `<p style="margin:0;font-size:12px;color:var(--ink-muted);">Gradient washes apply to the Aurora skin only.</p>`
        }
      </div>
    </div>
  `;
}

function platformBucket(platform: ClientPlatform): 'ios' | 'desktop' | 'android' {
  if (platform === 'ios') return 'ios';
  if (platform === 'android') return 'android';
  return 'desktop';
}

function renderGetAppModal(): string {
  if (!isInstallModalOpen) return '';
  const nativeReady = canInstallPwa();
  const detected = platformBucket(detectClientPlatform());

  const cards: { id: 'ios' | 'desktop' | 'android'; html: string }[] = [
    {
      id: 'ios',
      html: `
        <div class="os-card ${detected === 'ios' ? 'recommended' : ''}">
          <div class="os-card-head">
            <h3>iPhone &amp; iPad (Safari PWA)</h3>
            ${detected === 'ios' ? '<span class="os-recommended-badge">Recommended for your device</span>' : ''}
          </div>
          <p>Tap <strong>Share</strong> in Safari → scroll down → tap <strong>Add to Home Screen</strong> for a full-screen offline icon.</p>
        </div>
      `
    },
    {
      id: 'desktop',
      html: `
        <div class="os-card ${detected === 'desktop' ? 'recommended' : ''}">
          <div class="os-card-head">
            <h3>Desktop App (Windows · macOS · Linux)</h3>
            ${detected === 'desktop' ? '<span class="os-recommended-badge">Recommended for your device</span>' : ''}
          </div>
          <p>Click the <strong>Install CalcHub</strong> icon in your browser address bar (Chrome, Edge, or Brave → <em>Install app</em>) to pin CalcHub as a standalone window.</p>
        </div>
      `
    },
    {
      id: 'android',
      html: `
        <div class="os-card ${detected === 'android' ? 'recommended' : ''}">
          <div class="os-card-head">
            <h3>CalcHub for Android</h3>
            ${detected === 'android' ? '<span class="os-recommended-badge">Recommended for your device</span>' : ''}
          </div>
          <p>Get our native Jetpack Compose Android app on Google Play, or use browser menu → <em>Install app</em> for the PWA.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
            <a href="${PLAY_STORE_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              Get it on Google Play
            </a>
            <a href="${BASE_URL}android" class="btn" data-nav="android">
              Android Screenshots →
            </a>
          </div>
        </div>
      `
    }
  ];

  cards.sort((a, b) => (a.id === detected ? -1 : b.id === detected ? 1 : 0));

  return `
    <div class="theme-modal-backdrop is-sheet-backdrop" id="install-modal-backdrop" role="dialog" aria-modal="true" aria-label="Get CalcHub App">
      <div class="theme-modal get-app-modal">
        <div class="sheet-handle" aria-hidden="true"></div>
        <div class="theme-modal-header">
          <h2>Get CalcHub App</h2>
          <button type="button" class="btn" id="close-install-modal" aria-label="Close app install sheet">✕</button>
        </div>
        <p style="margin:0 0 14px;font-size:14px;color:var(--ink-secondary);">
          Install CalcHub as an offline-first PWA across iOS, macOS, Windows, and Linux—or grab the native Android build.
        </p>
        ${
          nativeReady
            ? `<button type="button" class="btn btn-get-app" id="modal-trigger-install" style="width:100%;margin-bottom:14px;">
                ⬇ Install CalcHub Offline App Now
              </button>`
            : ''
        }
        <div class="os-cards-stack">
          ${cards.map((c) => c.html).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderLightboxModal(): string {
  if (!lightboxImage) return '';
  return `
    <div class="theme-modal-backdrop" id="lightbox-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(lightboxImage.title)}">
      <div style="display:flex;flex-direction:column;align-items:center;gap:12px;">
        <img src="${lightboxImage.src}" alt="${escapeHtml(lightboxImage.title)}" class="lightbox-img" />
        <div style="display:flex;align-items:center;gap:12px;">
          <strong style="color:#F4F7FF;">${escapeHtml(lightboxImage.title)}</strong>
          <button type="button" class="btn" id="close-lightbox">Close ✕</button>
        </div>
      </div>
    </div>
  `;
}

function renderAnalyticsConsentBar(): string {
  const status = getAnalyticsStatus();
  if (!status.canPrompt) return '';
  return `
    <aside class="analytics-consent-bar" role="region" aria-label="Optional analytics preference">
      <div class="analytics-consent-copy">
        <strong>Optional Anonymous Stats</strong>
        <span>Financial inputs never leave your device. Share anonymous route &amp; feature counts to improve CalcHub? (No ads, honors GPC/DNT.)</span>
      </div>
      <div class="analytics-consent-actions">
        <a href="${BASE_URL}about#privacy-analytics" class="btn" id="consent-learn-btn">What's collected</a>
        <button type="button" class="btn" id="consent-deny-btn">No thanks</button>
        <button type="button" class="btn btn-get-app" id="consent-allow-btn">Allow</button>
      </div>
    </aside>
  `;
}

function renderPwaUpdateToast(): string {
  if (!hasPwaUpdate()) return '';
  return `
    <div class="pwa-update-toast" role="status" aria-live="polite">
      <div>
        <strong>New CalcHub update cached</strong>
        <span>Reload to apply the latest calculators &amp; improvements.</span>
      </div>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn" id="dismiss-pwa-update">Later</button>
        <button type="button" class="btn btn-get-app" id="reload-pwa-update">Reload</button>
      </div>
    </div>
  `;
}

function renderFooter(): string {
  return `
    <footer class="site-footer">
      <div class="container footer-inner">
        <div>
          <strong>Client-Side Execution Only</strong> · Runs locally in your browser via TypeScript &amp; local storage.
          Educational purpose only—verify important financial decisions independently.
        </div>
        <div class="footer-links">
          <a href="${BASE_URL}learn" data-nav="learn">Learn Lab</a>
          <a href="${BASE_URL}tools" data-nav="tools">Tools Lab</a>
          <a href="${BASE_URL}about" data-nav="about">About &amp; Privacy</a>
          <a href="${BASE_URL}android" data-nav="android">Android App</a>
          <a href="${PORTFOLIO_URL}" target="_blank" rel="noopener noreferrer">
            Built by Harshit Bhadauria ↗
          </a>
          <a href="${GITHUB_ISSUES_CHOOSE_URL}" target="_blank" rel="noopener noreferrer">
            Report Issue / Request Feature ↗
          </a>
        </div>
      </div>
    </footer>
  `;
}

function renderMobileBottomNav(route: RouteState): string {
  const isCalcActive =
    (route.kind === 'home' && selectedFilter !== 'favorites' && !isMobileSearchOpen) ||
    (route.kind === 'calc' && !isMobileSearchOpen);
  const isSearchActive = isMobileSearchOpen;
  const isFavActive = route.kind === 'home' && selectedFilter === 'favorites' && !isMobileSearchOpen;
  const isLearnActive = route.kind === 'learn' && !isMobileSearchOpen;
  const isAboutActive = route.kind === 'about' && !isMobileSearchOpen;

  return `
    <nav class="mobile-bottom-nav" aria-label="Mobile navigation">
      <a
        href="${BASE_URL}"
        class="mobile-nav-item ${isCalcActive ? 'active' : ''}"
        data-mobile-nav="calculators"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.8"/>
          <rect x="14" y="3" width="7" height="7" rx="1.8"/>
          <rect x="3" y="14" width="7" height="7" rx="1.8"/>
          <rect x="14" y="14" width="7" height="7" rx="1.8"/>
        </svg>
        <span>Calculators</span>
      </a>
      <button
        type="button"
        class="mobile-nav-item ${isSearchActive ? 'active' : ''}"
        data-mobile-nav="search"
        aria-expanded="${isSearchActive}"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7"/>
          <path d="M20 20l-3.5-3.5"/>
        </svg>
        <span>Search</span>
      </button>
      <a
        href="${BASE_URL}learn"
        class="mobile-nav-item ${isLearnActive ? 'active' : ''}"
        data-mobile-nav="learn"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
          <path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>
        </svg>
        <span>Learn</span>
      </a>
      <button
        type="button"
        class="mobile-nav-item ${isFavActive ? 'active' : ''}"
        data-mobile-nav="favorites"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
        ${favorites.size > 0 ? `<span class="mobile-nav-badge">${favorites.size}</span>` : ''}
        <span>Favorites</span>
      </button>
      <a
        href="${BASE_URL}about"
        class="mobile-nav-item ${isAboutActive ? 'active' : ''}"
        data-mobile-nav="about"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <line x1="12" y1="16" x2="12" y2="12"/>
          <line x1="12" y1="8" x2="12.01" y2="8"/>
        </svg>
        <span>About</span>
      </a>
    </nav>
  `;
}

function filteredCalculators(): CalculatorMeta[] {
  const q = searchQuery.trim().toLowerCase();
  const list = calculators.filter((c) => {
    if (q) {
      return (
        c.name.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    }
    if (selectedFilter === 'popular' && !c.isPopular) return false;
    if (selectedFilter === 'favorites' && !favorites.has(c.slug)) return false;
    if (
      selectedFilter !== 'all' &&
      selectedFilter !== 'popular' &&
      selectedFilter !== 'favorites' &&
      c.category !== selectedFilter
    ) {
      return false;
    }
    return true;
  });

  if (sortMode === 'alpha') {
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }
  if (sortMode === 'category') {
    return [...list].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }
  return [...list].sort((a, b) => Number(b.isPopular) - Number(a.isPopular));
}

const cardPreviewCache = new Map<string, string>();

function getCardPreviewChartHtml(slug: string, category: string): string {
  const cached = cardPreviewCache.get(slug);
  if (cached) return cached;
  const spec = CALCULATOR_SPECS[slug];
  if (!spec) {
    const fallback = renderCardSparkline(category, slug);
    cardPreviewCache.set(slug, fallback);
    return fallback;
  }
  const defaults: Record<string, number> = {};
  for (const field of spec.fields) {
    defaults[field.key] = field.defaultValue;
  }
  const evaluated = spec.evaluate(defaults);
  const html = renderCardPreviewChart(category, slug, evaluated.secondaryChart);
  cardPreviewCache.set(slug, html);
  return html;
}

function renderHomeLearnStrip(): string {
  if (learnProgress.homeStripDismissed) return '';
  const summary = computeLearnSummary(LEARN_CATALOG, learnProgress);
  const spotlight = pickDailySpotlight(LEARN_CATALOG, learnProgress);
  return `
    <section class="learn-home-strip glass-surface spotlight-card" aria-label="Learn Lab spotlight">
      <div class="learn-home-left">
        ${renderMiniRingSvg(summary.overallPct, spotlight.category, 52, 5)}
        <div>
          <div class="learn-home-meta">
            <span class="cat-badge cat-${spotlight.category}">${escapeHtml(spotlight.label)}</span>
            <strong class="tnum">${escapeHtml(summary.rank.title)} · ${summary.totalXp} XP</strong>
          </div>
          <p class="learn-home-prompt">${escapeHtml(spotlight.prompt)}</p>
        </div>
      </div>
      <div class="learn-home-actions">
        <button
          type="button"
          class="btn btn-get-app"
          data-open-learn-spotlight="${spotlight.kind}"
          data-spotlight-id="${escapeHtml(spotlight.id)}"
          data-spotlight-tab="${spotlight.tab}"
        >Try in 15s →</button>
        <button
          type="button"
          class="btn btn-ghost"
          id="dismiss-learn-strip"
          aria-label="Hide Learn spotlight from home"
          title="Hide from home (always available in Learn tab)"
        >✕</button>
      </div>
    </section>
  `;
}

function getActiveMissionForCalc(slug: string): LearnMission | undefined {
  if (!activeMissionId) return undefined;
  return LEARN_CATALOG.missions.find((m) => m.id === activeMissionId && m.calcSlug === slug);
}

function renderMissionDockHtml(
  mission: LearnMission,
  spec: CalculatorSpec,
  values: Record<string, number>
): string {
  const evaluated = spec.evaluate(values);
  const status = evaluateMission(mission, evaluated);
  const currentFormatted =
    spec.primaryUnit === 'percent' && mission.target.metric === 'primary'
      ? fmtPct(status.currentValue)
      : fmtCurrency(status.currentValue);

  const nextUnsolved = LEARN_CATALOG.missions.find(
    (m) => m.id !== mission.id && !learnProgress.completedMissions.includes(m.id)
  );

  return `
    <section class="panel mission-dock ${status.solved ? 'solved' : ''}" id="mission-dock" data-cat="${mission.category}">
      <div class="mission-dock-top">
        <div class="mission-dock-badges">
          <span class="cat-badge cat-${mission.category}">Sandbox Mission</span>
          <span class="learn-xp-pill tnum ${status.solved ? 'is-solved' : ''}">
            ${status.solved ? `✓ Solved · +${mission.xp} XP` : `+${mission.xp} XP`}
          </span>
        </div>
        <button type="button" class="btn btn-ghost" id="exit-mission-btn">✕ Exit Mission</button>
      </div>

      <div class="mission-dock-body">
        <div>
          <h2 class="mission-dock-title">${escapeHtml(mission.title)}</h2>
          <p class="mission-dock-story">${escapeHtml(mission.story)}</p>
        </div>
        <div class="mission-dock-meter">
          <div class="mission-dock-meter-head">
            <span>${escapeHtml(mission.goalLabel)}</span>
            <strong class="tnum">${escapeHtml(currentFormatted)} (${status.progressPct}%)</strong>
          </div>
          <div class="learn-progress-bar">
            <div class="learn-progress-fill" style="width:${status.progressPct}%"></div>
          </div>
        </div>
      </div>

      ${
        status.solved
          ? `
            <div class="mission-solved-banner">
              <div>
                <strong>✓ Target Achieved!</strong>
                <span>${escapeHtml(mission.takeaway)}</span>
              </div>
              <div class="mission-dock-actions">
                ${
                  nextUnsolved
                    ? `<button type="button" class="btn btn-get-app" data-next-mission="${nextUnsolved.id}">Next Mission →</button>`
                    : ''
                }
                <button type="button" class="btn" data-back-to-learn="missions">Back to Learn Lab</button>
              </div>
            </div>
          `
          : `
            <div class="mission-dock-actions">
              <span class="mission-drag-hint">Drag the highlighted sliders or tap presets below—no typing needed.</span>
              <button type="button" class="btn" id="apply-mission-hint-btn">${escapeHtml(mission.hint.label)}</button>
            </div>
          `
      }
    </section>
  `;
}

function renderAhaStripHtml(slug: string, progress: LearnProgress): string {
  const insight = findInsightForSlug(LEARN_CATALOG, slug);
  if (!insight) return '';
  const unlocked = progress.completedInsights.includes(slug);

  if (unlocked) {
    return `
      <div class="panel aha-strip unlocked">
        <div class="aha-strip-head">
          <span class="aha-badge unlocked">✓ Aha! Unlocked (+${insight.xp} XP)</span>
          <div class="aha-actions-inline">
            <button type="button" class="btn btn-ghost" data-apply-aha="${slug}">Replay</button>
            <a href="${BASE_URL}learn" class="btn btn-ghost" data-nav="learn">Learn Lab →</a>
          </div>
        </div>
        <p class="aha-takeaway">${escapeHtml(insight.takeaway)}</p>
      </div>
    `;
  }

  return `
    <div class="panel aha-strip">
      <div class="aha-strip-head">
        <span class="aha-badge">⚡ Aha! Try This (+${insight.xp} XP)</span>
        <button type="button" class="btn btn-primary" data-apply-aha="${slug}">
          ${escapeHtml(insight.actionLabel)}
        </button>
      </div>
      <p class="aha-prompt">${escapeHtml(insight.prompt)}</p>
    </div>
  `;
}

function launchMission(missionId: string): void {
  const mission = LEARN_CATALOG.missions.find((m) => m.id === missionId);
  if (!mission) return;
  const spec = CALCULATOR_SPECS[mission.calcSlug];
  if (!spec) return;
  activeMissionId = mission.id;
  activeValues[mission.calcSlug] = {
    ...Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue])),
    ...mission.startInputs
  };
  navigateTo(mission.calcSlug, false, { keepMission: true });
}

function applyInputsToWorkspace(
  slug: string,
  spec: CalculatorSpec,
  values: Record<string, number>,
  inputs: Record<string, number>
): void {
  for (const field of spec.fields) {
    if (inputs[field.key] === undefined) continue;
    const val = inputs[field.key];
    values[field.key] = val;

    const numEl = document.querySelector<HTMLInputElement>(`[data-field-num="${field.key}"]`);
    const rangeEl = document.querySelector<HTMLInputElement>(`[data-field-range="${field.key}"]`);
    const selectEl = document.querySelector<HTMLSelectElement>(`[data-field-select="${field.key}"]`);
    if (numEl) numEl.value = String(val);
    if (rangeEl) {
      rangeEl.value = String(val);
      syncSliderFill(rangeEl);
    }
    if (selectEl) selectEl.value = String(val);

    document
      .querySelectorAll<HTMLButtonElement>(`[data-toggle-key="${field.key}"]`)
      .forEach((b) => b.classList.toggle('active', Number(b.dataset.toggleVal) === val));

    document
      .querySelectorAll<HTMLButtonElement>(`[data-preset-key="${field.key}"]`)
      .forEach((b) => b.classList.toggle('active', Number(b.dataset.presetVal) === val));
  }
  activeValues[slug] = values;
}

function renderCatalogCards(): string {
  const items = filteredCalculators();
  const countEl = document.getElementById('catalog-count-label');
  if (countEl) {
    countEl.textContent = `Showing ${items.length} of ${calculators.length} tools`;
  }
  if (items.length === 0) {
    return `<div class="panel">No calculators match your current filter or search.</div>`;
  }
  return `
    <div class="catalog-grid">
      ${items
        .map((c, idx) => {
          const isFav = favorites.has(c.slug);
          return `
            <a
              href="${BASE_URL}${c.slug}"
              class="calc-card spotlight-card"
              data-slug="${c.slug}"
              data-cat="${c.category}"
              style="--stagger-idx:${idx};"
            >
              <div class="calc-card-top">
                ${renderCalculatorOrb(c.slug, c.category)}
                <div class="card-top-actions">
                  <button
                    type="button"
                    class="fav-btn ${isFav ? 'active' : ''}"
                    data-fav-slug="${c.slug}"
                    aria-label="Toggle favorite for ${escapeHtml(c.name)}"
                  >${isFav ? '★' : '☆'}</button>
                  <span class="card-arrow" aria-hidden="true">↗</span>
                </div>
              </div>
              <div>
                <h3>${escapeHtml(c.name)}</h3>
                <p>${escapeHtml(c.subtitle)}</p>
              </div>
              <div class="card-inline-stat">
                <span class="formula-snippet">${escapeHtml(c.formula)}</span>
                <strong class="card-kpi-value tnum">${escapeHtml(c.sampleValue)}</strong>
              </div>
              ${getCardPreviewChartHtml(c.slug, c.category)}
            </a>
          `;
        })
        .join('')}
    </div>
  `;
}

function buildHeroSipChartHtml(monthly: number, rate: number, years: number): string {
  const points: GrowthSeriesPoint[] = [{ label: 'Yr 0', base: 0, total: 0 }];
  for (let y = 1; y <= years; y += 1) {
    const out = calculateSip(monthly, rate, y);
    points.push({ label: `Yr ${y}`, base: out.investedAmount, total: out.totalValue });
  }
  return renderGrowthAreaChart(
    points,
    { base: 'Invested', total: 'Total Wealth', title: 'Trajectory Curve' },
    getChartColors(),
    { compact: true, idPrefix: 'hero-sip' }
  );
}

function renderHomeView(): string {
  const popularCount = calculators.filter((c) => c.isPopular).length;
  const filters: { id: typeof selectedFilter; label: string }[] = [
    { id: 'popular', label: `Popular (${popularCount})` },
    { id: 'all', label: `All (${calculators.length})` },
    { id: 'favorites', label: `Favorites (${favorites.size})` },
    { id: 'investment', label: 'Investment' },
    { id: 'loan', label: 'Loan' },
    { id: 'tax', label: 'Tax' },
    { id: 'retirement', label: 'Retirement' },
    { id: 'trading', label: 'Trading' },
    { id: 'other', label: 'Other' }
  ];

  const simOut = calculateSip(heroSip.monthly, heroSip.rate, heroSip.years);
  const simMult = simOut.investedAmount > 0 ? (simOut.totalValue / simOut.investedAmount).toFixed(2) : '1.00';
  const simPresets = [
    { value: 5000, label: '₹5k' },
    { value: 10000, label: '₹10k' },
    { value: 25000, label: '₹25k' },
    { value: 50000, label: '₹50k' }
  ];

  return `
    <section class="bento-hero">
      <div class="hero-editorial">
        <div>
          <a href="${BASE_URL}about" class="hero-eyebrow" data-nav="about">
            <span class="pulse-dot" aria-hidden="true"></span>
            100% Client-Side Math • Offline Ready • Privacy-First
          </a>
          <h1 class="hero-headline">
            Wealth math, <span class="gradient-text">at speed.</span>
          </h1>
          <p class="hero-lead">
            42 offline-first financial engines running locally in your browser. Zero ads, financial inputs never leave your device, instant multi-chart projections, and 4 adaptive skins across iOS, macOS, Windows, Linux, and Android.
          </p>
        </div>

        <div class="hero-cta-row">
          <button type="button" class="btn btn-get-app" id="hero-explore-btn">Explore Calculators ↓</button>
          <a href="${BASE_URL}about" class="btn" data-nav="about">About &amp; Privacy →</a>
        </div>

        <div class="hero-micro-badges">
          <span class="micro-pill"><i class="micro-pill-dot" aria-hidden="true"></i>100% Offline</span>
          <span class="micro-pill"><i class="micro-pill-dot" aria-hidden="true"></i>Local Math Only</span>
          <span class="micro-pill"><i class="micro-pill-dot" aria-hidden="true"></i>42 Engines</span>
          <span class="micro-pill"><i class="micro-pill-dot" aria-hidden="true"></i>Local Cache + Reload</span>
        </div>
      </div>

      <div class="hero-simulator glass-surface spotlight-card">
        <div class="sim-header">
          <div class="sim-title-wrap">
            ${renderCalculatorOrb('sip', 'investment', 28)}
            <span class="sim-badge">Live Quick SIP Simulator</span>
          </div>
          <a href="${BASE_URL}sip" class="sim-open-link" data-nav="sip">Full Workspace ↗</a>
        </div>

        <div class="sim-kpi-row">
          <div>
            <div class="sim-kpi-label">Projected Maturity Corpus</div>
            <div class="sim-kpi-value tnum" id="hero-sip-total">${fmtCurrency(simOut.totalValue)}</div>
            <div class="sim-submeta tnum" id="hero-sip-invested">Invested: ${fmtCurrency(simOut.investedAmount)}</div>
          </div>
          <span class="sim-gain-pill tnum" id="hero-sip-gain">+${fmtCurrency(simOut.estimatedReturns)} (${simMult}x)</span>
        </div>

        <div class="sim-chart-box" id="hero-sip-chart">
          ${buildHeroSipChartHtml(heroSip.monthly, heroSip.rate, heroSip.years)}
        </div>

        <div class="sim-sliders">
          <div class="sim-slider-row">
            <div class="sim-slider-head">
              <label for="hero-sip-monthly">Monthly Allocation</label>
              <strong class="tnum" id="hero-sip-monthly-val">${fmtCurrency(heroSip.monthly)}</strong>
            </div>
            <input id="hero-sip-monthly" class="range-slider" type="range" min="1000" max="100000" step="1000" value="${heroSip.monthly}" />
            <div class="sim-presets" aria-label="Monthly SIP presets">
              ${simPresets
                .map(
                  (p) =>
                    `<button type="button" class="sim-preset-btn ${heroSip.monthly === p.value ? 'active' : ''}" data-hero-preset="${p.value}">${p.label}</button>`
                )
                .join('')}
            </div>
          </div>
          <div class="sim-sliders-row">
            <div class="sim-slider-row">
              <div class="sim-slider-head">
                <label for="hero-sip-rate">Expected Return</label>
                <strong class="tnum" id="hero-sip-rate-val">${heroSip.rate.toFixed(1)}%</strong>
              </div>
              <input id="hero-sip-rate" class="range-slider" type="range" min="4" max="24" step="0.5" value="${heroSip.rate}" />
            </div>
            <div class="sim-slider-row">
              <div class="sim-slider-head">
                <label for="hero-sip-years">Time Horizon</label>
                <strong class="tnum" id="hero-sip-years-val">${heroSip.years} Years</strong>
              </div>
              <input id="hero-sip-years" class="range-slider" type="range" min="1" max="35" step="1" value="${heroSip.years}" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="controls-row" id="controls-section">
      <div class="filter-bar-row">
        <div class="chip-row" id="filter-chip-row" role="tablist" aria-label="Calculator categories">
          <div class="chip-indicator" aria-hidden="true"></div>
          ${filters
            .map(
              (f) => `
                <button
                  type="button"
                  class="chip ${selectedFilter === f.id ? 'active' : ''}"
                  data-filter="${f.id}"
                >${f.label}</button>
              `
            )
            .join('')}
        </div>
        <div class="catalog-tools">
          <span id="catalog-count-label">Showing ${filteredCalculators().length} of ${calculators.length} tools</span>
          <div class="sort-select-wrap">
            <span class="sort-select-label" id="catalog-sort-label">${SORT_LABELS[sortMode]}</span>
            <svg class="sort-select-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6"/>
            </svg>
            <select id="catalog-sort" class="sort-select-native" aria-label="Sort calculators">
              <option value="popular" ${sortMode === 'popular' ? 'selected' : ''}>Sort: Popular</option>
              <option value="alpha" ${sortMode === 'alpha' ? 'selected' : ''}>Sort: A–Z</option>
              <option value="category" ${sortMode === 'category' ? 'selected' : ''}>Sort: Category</option>
            </select>
          </div>
        </div>
      </div>
    </section>

    <section id="catalog-results">
      ${renderCatalogCards()}
    </section>

    ${renderHomeLearnStrip()}

    <section class="sandbox-banner glass-surface spotlight-card">
      <div class="sandbox-banner-left">
        ${renderCalculatorOrb('ppf', 'investment', 38)}
        <div>
          <h2>Client-Side Computational Sandbox</h2>
          <p>
            Every financial formula executes locally inside your browser runtime using client-side TypeScript and local storage.
            Financial inputs, salaries, and scenarios never leave your device.
          </p>
        </div>
      </div>
      <a href="${BASE_URL}about" class="btn" data-nav="about">About &amp; Privacy →</a>
    </section>
  `;
}

function renderSecondaryChartHtml(
  out: EvaluatedCalculator,
  colors: { primaryColor: string; secondaryColor: string }
): string {
  const sc = out.secondaryChart;
  if (sc.kind === 'growthArea') {
    return renderGrowthAreaChart(sc.points, { base: sc.baseLabel, total: sc.totalLabel, title: sc.title }, colors);
  }
  if (sc.kind === 'stackedBar') {
    return renderStackedBarChart(sc.bars, { primary: sc.primaryLabel, secondary: sc.secondaryLabel, title: sc.title }, colors);
  }
  return renderComparisonBarChart(sc.items, sc.title, colors);
}

function renderMilestonePanelHtml(spec: CalculatorSpec, values: Record<string, number>): string {
  const out = spec.evaluate(values);
  return out.milestoneTable ? renderMilestoneTable(out.milestoneTable.headers, out.milestoneTable.rows, true) : '';
}

function renderResultPanelHtml(
  calc: CalculatorMeta,
  spec: CalculatorSpec,
  values: Record<string, number>,
  animatePrimary = false
): string {
  const out = spec.evaluate(values);
  const colors = getChartColors();
  const prevNumeric = lastPrimaryNumeric[calc.slug] ?? out.primaryNumeric;
  lastPrimaryNumeric[calc.slug] = out.primaryNumeric;
  const verdictHeadline = buildVerdictHeadline(calc.slug, calc.name, values, out);
  const chainedSteps = getChainedNextSteps(calc.slug, values, out);

  const html = `
    <div class="result-panel-head">
      <span class="cat-badge cat-${calc.category}">${calc.category}</span>
      <div class="result-panel-head-actions">
        <span style="font-size:12px;color:var(--ink-muted);">Client-side · Instant</span>
        <button type="button" class="btn btn-card-share" id="download-verdict-card" title="Download offline summary card PNG">
          🖼 Share Card
        </button>
      </div>
    </div>
    <p class="verdict-headline">${escapeHtml(verdictHeadline)}</p>
    <div style="margin-top:10px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--ink-secondary);">
      ${escapeHtml(out.primaryLabel)}
    </div>
    <div class="kpi-primary tnum" id="primary-kpi-value">${escapeHtml(out.primaryFormatted)}</div>

    <div class="kpi-grid">
      ${out.kpis
        .map(
          (k) => `
            <div class="kpi-box">
              <div class="kpi-label">${escapeHtml(k.label)}</div>
              <div class="kpi-val tnum ${k.gain ? 'kpi-gain' : ''}">${escapeHtml(k.value)}</div>
            </div>
          `
        )
        .join('')}
    </div>

    <div class="charts-split-grid">
      <div class="chart-card">
        <div class="chart-card-head">
          <span>Distribution</span>
        </div>
        <div class="chart-donut-wrap">
          ${renderDonutChart({
            primaryValue: out.donut.primaryValue,
            secondaryValue: out.donut.secondaryValue,
            primaryColor: colors.primaryColor,
            secondaryColor: colors.secondaryColor,
            centerLabel: out.donut.centerLabel
          })}
          <div class="chart-legend">
            <div class="legend-item">
              <span class="legend-dot" style="background:${colors.primaryColor};opacity:0.65;"></span>
              <span>${escapeHtml(out.donut.primaryLabel)}</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot" style="background:${colors.secondaryColor};"></span>
              <span>${escapeHtml(out.donut.secondaryLabel)}</span>
            </div>
          </div>
        </div>
      </div>

      ${renderSecondaryChartHtml(out, colors)}
    </div>

    <div class="formula-box">Formula: ${escapeHtml(calc.formula)}</div>

    ${
      chainedSteps.length > 0
        ? `
      <div class="chain-strip" aria-label="Next logical step">
        <div class="chain-strip-label">Next Logical Step</div>
        <div class="chain-strip-grid">
          ${chainedSteps
            .map(
              (step, idx) => `
                <button type="button" class="chain-card" data-chain-index="${idx}">
                  <strong>${escapeHtml(step.title)}</strong>
                  <span>${escapeHtml(step.subtitle)}</span>
                </button>
              `
            )
            .join('')}
        </div>
      </div>
    `
        : ''
    }

    <div class="calc-disclaimer">
      <span>Results are for educational estimation only. Verify important financial decisions independently.</span>
      <a href="${buildCalcBugReportUrl(calc.name)}" target="_blank" rel="noopener noreferrer">
        Notice an issue with this calculation? Report Bug on GitHub ↗
      </a>
    </div>
  `;

  if (animatePrimary) {
    const formatter =
      spec.primaryUnit === 'currency'
        ? fmtCurrency
        : spec.primaryUnit === 'percent'
          ? fmtPct
          : (n: number) => `${Math.round(n)}`;
    queueMicrotask(() => {
      animateMetric(document.getElementById('primary-kpi-value'), prevNumeric, out.primaryNumeric, formatter);
    });
  }

  return html;
}

function renderCalculatorView(calc: CalculatorMeta): string {
  document.title = `${calc.name} Calculator — CalcHub Web`;
  const spec = CALCULATOR_SPECS[calc.slug];
  const isFav = favorites.has(calc.slug);
  const values = getCalcValues(calc.slug, spec);
  const activeMission = getActiveMissionForCalc(calc.slug);

  return `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${BASE_URL}" data-nav="home" data-reset-filter="true">All Calculators</a>
      <span class="crumb-sep">/</span>
      <a href="${BASE_URL}" data-nav-category="${calc.category}" style="text-transform:capitalize;">${calc.category}</a>
      <span class="crumb-sep">/</span>
      <strong aria-current="page">${escapeHtml(calc.name)}</strong>
    </nav>

    <div class="workspace-topbar">
      <div class="workspace-title-row">
        ${renderCalculatorOrb(calc.slug, calc.category, 42)}
        <div>
          <h1>${escapeHtml(calc.name)} Calculator</h1>
          <p>${escapeHtml(calc.subtitle)}</p>
        </div>
      </div>
      <div class="workspace-actions">
        <button type="button" class="btn btn-ghost" id="workspace-save-vault-btn" title="Save scenario to local Vault">
          🔖 Save
        </button>
        <button type="button" class="btn btn-ghost" id="workspace-share-link-btn" title="Copy shareable scenario URL">
          🔗 Copy Link
        </button>
        <button type="button" class="btn btn-ghost" id="workspace-reset-btn">
          ↺ Reset
        </button>
        <button type="button" class="btn" id="workspace-fav-btn" data-fav-slug="${calc.slug}">
          ${isFav ? '★ Favorited' : '☆ Favorite'}
        </button>
      </div>
    </div>

    ${activeMission ? renderMissionDockHtml(activeMission, spec, values) : ''}

    <div class="workspace-grid">
      <div class="workspace-left">
        <div class="panel">
          ${spec.fields
            .map((f) => {
              const focusClass = activeMission?.focusFields.includes(f.key) ? ' mission-focus-field' : '';
              if (f.type === 'toggle' && f.toggleLabels) {
                return `
                  <div class="field-group${focusClass}">
                    <div class="field-header">
                      <label>${escapeHtml(f.label)}</label>
                      <div class="toggle-pill-group">
                        <button type="button" class="chip ${values[f.key] === 0 ? 'active' : ''}" data-toggle-key="${f.key}" data-toggle-val="0">${escapeHtml(f.toggleLabels[0])}</button>
                        <button type="button" class="chip ${values[f.key] === 1 ? 'active' : ''}" data-toggle-key="${f.key}" data-toggle-val="1">${escapeHtml(f.toggleLabels[1])}</button>
                      </div>
                    </div>
                  </div>
                `;
              }
              if (f.type === 'select' && f.options) {
                return `
                  <div class="field-group${focusClass}">
                    <div class="field-header">
                      <label for="select-${f.key}">${escapeHtml(f.label)}</label>
                      <select id="select-${f.key}" class="select-input" data-field-select="${f.key}">
                        ${f.options
                          .map(
                            (opt) =>
                              `<option value="${opt.value}" ${values[f.key] === opt.value ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`
                          )
                          .join('')}
                      </select>
                    </div>
                  </div>
                `;
              }
              return `
                <div class="field-group${focusClass}">
                  <div class="field-header">
                    <label for="input-${f.key}">${escapeHtml(f.label)}</label>
                    <input
                      id="input-${f.key}"
                      class="number-input tnum"
                      type="text"
                      inputmode="decimal"
                      value="${values[f.key]}"
                      data-field-num="${f.key}"
                      title="Supports Indian shorthand: 50k, 1.5L, 2.5Cr"
                    />
                  </div>
                  <input
                    id="range-${f.key}"
                    class="range-slider"
                    type="range"
                    min="${f.min ?? 0}"
                    max="${f.max ?? 1000000}"
                    step="${f.step ?? 1}"
                    value="${values[f.key]}"
                    data-field-range="${f.key}"
                    aria-label="${escapeHtml(f.label)} slider"
                  />
                  <div class="range-bounds" aria-hidden="true">
                    <span>${Number(f.min ?? 0).toLocaleString('en-IN')}</span>
                    <span>${Number(f.max ?? 1000000).toLocaleString('en-IN')}</span>
                  </div>
                  ${
                    f.presets
                      ? `<div class="chip-row preset-row" style="padding:2px 0;">
                          ${f.presets
                            .map(
                              (p) =>
                                `<button type="button" class="chip ${values[f.key] === p.value ? 'active' : ''}" data-preset-key="${f.key}" data-preset-val="${p.value}">${escapeHtml(p.label)}</button>`
                            )
                            .join('')}
                        </div>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>

        <div id="aha-insight-strip">
          ${renderAhaStripHtml(calc.slug, learnProgress)}
        </div>

        <div id="milestone-panel">
          ${renderMilestonePanelHtml(spec, values)}
        </div>
      </div>

      <div class="panel panel-hero panel-sticky" id="result-panel" data-cat="${calc.category}">
        ${renderResultPanelHtml(calc, spec, values, false)}
      </div>
    </div>
  `;
}

function openCommandPalette(): void {
  isCommandPaletteOpen = true;
  isThemeModalOpen = false;
  isInstallModalOpen = false;
  isMobileSearchOpen = false;
  commandActiveIndex = 0;
  render();
  requestAnimationFrame(() => {
    const input = document.getElementById('cmd-palette-input') as HTMLInputElement | null;
    input?.focus();
    input?.select();
  });
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy selection copy.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function attachCommandPaletteEvents(): void {
  document.getElementById('open-cmd-palette')?.addEventListener('click', () => {
    openCommandPalette();
  });

  if (!isCommandPaletteOpen) return;

  const backdrop = document.getElementById('cmd-palette-backdrop');
  const input = document.getElementById('cmd-palette-input') as HTMLInputElement | null;
  const resultsEl = document.getElementById('cmd-palette-results');

  const launchCommandResult = (item: CommandIntentResult | undefined) => {
    if (!item) return;
    commandQuery = '';
    commandActiveIndex = 0;
    const hasPrefill = Object.keys(item.prefillInputs).length > 0;
    navigateTo(item.calc.slug, false, hasPrefill ? { prefill: item.prefillInputs } : {});
  };

  const bindResultClicks = () => {
    const currentResults = getCommandResults();
    resultsEl?.querySelectorAll<HTMLButtonElement>('[data-cmd-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cmdIndex);
        launchCommandResult(currentResults[idx]);
      });
    });
  };

  bindResultClicks();

  document.getElementById('close-cmd-palette')?.addEventListener('click', () => {
    isCommandPaletteOpen = false;
    render();
  });

  backdrop?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      isCommandPaletteOpen = false;
      render();
    }
  });

  input?.addEventListener('input', () => {
    commandQuery = input.value;
    commandActiveIndex = 0;
    if (resultsEl) {
      resultsEl.innerHTML = renderCommandPaletteResults(getCommandResults());
      bindResultClicks();
    }
  });

  input?.addEventListener('keydown', (e) => {
    const currentResults = getCommandResults();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentResults.length > 0) {
        commandActiveIndex = (commandActiveIndex + 1) % currentResults.length;
        if (resultsEl) {
          resultsEl.innerHTML = renderCommandPaletteResults(currentResults);
          bindResultClicks();
        }
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentResults.length > 0) {
        commandActiveIndex = (commandActiveIndex - 1 + currentResults.length) % currentResults.length;
        if (resultsEl) {
          resultsEl.innerHTML = renderCommandPaletteResults(currentResults);
          bindResultClicks();
        }
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = currentResults[Math.min(commandActiveIndex, Math.max(0, currentResults.length - 1))];
      launchCommandResult(chosen);
    }
  });
}

function attachNavAndChromeEvents(): void {
  attachCommandPaletteEvents();

  document.getElementById('open-theme-modal')?.addEventListener('click', () => {
    isThemeModalOpen = true;
    render();
  });

  document.getElementById('close-theme-modal')?.addEventListener('click', () => {
    isThemeModalOpen = false;
    render();
  });

  document.getElementById('theme-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      isThemeModalOpen = false;
      render();
    }
  });

  const searchEl = document.getElementById('catalog-search') as HTMLInputElement | null;
  const searchDrop = document.getElementById('topbar-search-dropdown');

  const updateSearchDropdown = () => {
    if (!searchDrop || !searchEl) return;
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      searchDrop.hidden = true;
      searchDrop.innerHTML = '';
      return;
    }
    const matches = calculators
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
      )
      .slice(0, 6);

    if (matches.length === 0) {
      searchDrop.innerHTML = `<div class="search-drop-empty">No calculators match "${escapeHtml(searchQuery)}"</div>`;
      searchDrop.hidden = false;
      return;
    }

    searchDrop.innerHTML = matches
      .map(
        (c) => `
          <a href="${BASE_URL}${c.slug}" class="search-drop-item" data-search-slug="${c.slug}">
            ${renderCalculatorOrb(c.slug, c.category, 30)}
            <div class="search-drop-meta">
              <strong>${escapeHtml(c.name)}</strong>
              <span>${escapeHtml(c.subtitle)}</span>
            </div>
            <span class="card-arrow" aria-hidden="true">↗</span>
          </a>
        `
      )
      .join('');
    searchDrop.hidden = false;

    searchDrop.querySelectorAll<HTMLAnchorElement>('[data-search-slug]').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const slug = item.dataset.searchSlug;
        searchQuery = '';
        isMobileSearchOpen = false;
        searchDrop.hidden = true;
        if (slug) navigateTo(slug);
      });
    });
  };

  searchEl?.addEventListener('input', () => {
    searchQuery = searchEl.value;
    const resultsEl = document.getElementById('catalog-results');
    if (resultsEl) {
      resultsEl.innerHTML = renderCatalogCards();
      attachCatalogCardClicks();
    }
    updateSearchDropdown();
  });

  searchEl?.addEventListener('focus', () => {
    if (searchQuery.trim()) updateSearchDropdown();
  });

  document.querySelector<HTMLAnchorElement>('[data-mobile-nav="calculators"]')?.addEventListener('click', (e) => {
    e.preventDefault();
    isMobileSearchOpen = false;
    if (selectedFilter === 'favorites') {
      selectedFilter = 'popular';
    }
    navigateTo(null);
  });

  document.querySelector<HTMLButtonElement>('[data-mobile-nav="search"]')?.addEventListener('click', () => {
    isMobileSearchOpen = !isMobileSearchOpen;
    const topbarWrap = document.getElementById('topbar-wrap');
    const searchNavBtn = document.querySelector<HTMLButtonElement>('[data-mobile-nav="search"]');
    topbarWrap?.classList.toggle('mobile-search-open', isMobileSearchOpen);
    searchNavBtn?.classList.toggle('active', isMobileSearchOpen);
    searchNavBtn?.setAttribute('aria-expanded', String(isMobileSearchOpen));
    if (isMobileSearchOpen) {
      requestAnimationFrame(() => {
        searchEl?.focus();
        if (searchQuery.trim()) updateSearchDropdown();
      });
    } else if (searchDrop) {
      searchDrop.hidden = true;
    }
  });

  document.querySelector<HTMLButtonElement>('[data-mobile-nav="favorites"]')?.addEventListener('click', () => {
    isMobileSearchOpen = false;
    selectedFilter = 'favorites';
    searchQuery = '';
    navigateTo(null);
    requestAnimationFrame(() => {
      document.getElementById('controls-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.querySelector<HTMLAnchorElement>('[data-mobile-nav="learn"]')?.addEventListener('click', (e) => {
    e.preventDefault();
    isMobileSearchOpen = false;
    navigateTo('learn');
  });

  document.querySelector<HTMLAnchorElement>('[data-mobile-nav="about"]')?.addEventListener('click', (e) => {
    e.preventDefault();
    isMobileSearchOpen = false;
    navigateTo('about');
  });

  document.querySelectorAll<HTMLElement>('[data-open-get-app]').forEach((btn) => {
    btn.addEventListener('click', () => {
      isInstallModalOpen = true;
      trackGetAppOpen(detectClientPlatform());
      render();
    });
  });

  document.getElementById('close-install-modal')?.addEventListener('click', () => {
    isInstallModalOpen = false;
    render();
  });

  document.getElementById('install-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      isInstallModalOpen = false;
      render();
    }
  });

  document.getElementById('modal-trigger-install')?.addEventListener('click', async () => {
    const installed = await triggerPwaInstall();
    if (installed) {
      trackPwaInstalled(detectClientPlatform());
      isInstallModalOpen = false;
      render();
    }
  });

  document.getElementById('consent-allow-btn')?.addEventListener('click', () => {
    setAnalyticsConsent('granted');
    trackPageView(window.location.pathname, document.title);
    render();
  });

  document.getElementById('consent-deny-btn')?.addEventListener('click', () => {
    setAnalyticsConsent('denied');
    render();
  });

  document.getElementById('consent-learn-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('about');
    requestAnimationFrame(() => {
      const details = document.getElementById('privacy-breakdown-details') as HTMLDetailsElement | null;
      if (details) details.open = true;
      document.getElementById('privacy-analytics')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.getElementById('close-lightbox')?.addEventListener('click', () => {
    lightboxImage = null;
    render();
  });

  document.getElementById('lightbox-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      lightboxImage = null;
      render();
    }
  });

  document.getElementById('reload-pwa-update')?.addEventListener('click', () => {
    void applyPwaUpdate();
  });

  document.getElementById('dismiss-pwa-update')?.addEventListener('click', () => {
    dismissPwaUpdate();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-skin-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = { ...themeSettings, skin: btn.dataset.skinOption as CalcHubSkin };
      applyTheme(next);
      trackThemeChange(next.skin, next.polarity);
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-polarity-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = { ...themeSettings, polarity: btn.dataset.polarityOption as ThemePolarity };
      applyTheme(next);
      trackThemeChange(next.skin, next.polarity);
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-gradient-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme({ ...themeSettings, gradientMode: btn.dataset.gradientOption as GradientMode });
      render();
    });
  });

  document.querySelectorAll<HTMLAnchorElement>('a[data-nav]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      if (link.dataset.resetFilter === 'true') {
        selectedFilter = 'all';
        searchQuery = '';
      }
      const target = link.dataset.nav;
      navigateTo(target === 'home' ? null : target ?? null);
    });
  });

  document.querySelectorAll<HTMLAnchorElement>('a[data-nav-category]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const cat = link.dataset.navCategory as Category | undefined;
      if (cat) {
        selectedFilter = cat;
        searchQuery = '';
      }
      navigateTo(null);
      requestAnimationFrame(() => {
        document.getElementById('controls-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  });
}

function attachHomeHeroSimulator(): void {
  const monthlyEl = document.getElementById('hero-sip-monthly') as HTMLInputElement | null;
  const rateEl = document.getElementById('hero-sip-rate') as HTMLInputElement | null;
  const yearsEl = document.getElementById('hero-sip-years') as HTMLInputElement | null;

  syncSliderFill(monthlyEl);
  syncSliderFill(rateEl);
  syncSliderFill(yearsEl);

  const updateSim = () => {
    const out = calculateSip(heroSip.monthly, heroSip.rate, heroSip.years);
    const mult = out.investedAmount > 0 ? (out.totalValue / out.investedAmount).toFixed(2) : '1.00';
    const totalEl = document.getElementById('hero-sip-total');
    const gainEl = document.getElementById('hero-sip-gain');
    const investedEl = document.getElementById('hero-sip-invested');
    const monthlyValEl = document.getElementById('hero-sip-monthly-val');
    const rateValEl = document.getElementById('hero-sip-rate-val');
    const yearsValEl = document.getElementById('hero-sip-years-val');
    const chartBox = document.getElementById('hero-sip-chart');

    if (totalEl) totalEl.textContent = fmtCurrency(out.totalValue);
    if (gainEl) gainEl.textContent = `+${fmtCurrency(out.estimatedReturns)} (${mult}x)`;
    if (investedEl) investedEl.textContent = `Invested: ${fmtCurrency(out.investedAmount)}`;
    if (monthlyValEl) monthlyValEl.textContent = fmtCurrency(heroSip.monthly);
    if (rateValEl) rateValEl.textContent = `${heroSip.rate.toFixed(1)}%`;
    if (yearsValEl) yearsValEl.textContent = `${heroSip.years} Years`;
    if (chartBox) chartBox.innerHTML = buildHeroSipChartHtml(heroSip.monthly, heroSip.rate, heroSip.years);

    document.querySelectorAll<HTMLButtonElement>('[data-hero-preset]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.heroPreset) === heroSip.monthly);
    });
  };

  monthlyEl?.addEventListener('input', () => {
    heroSip.monthly = Number(monthlyEl.value) || 1000;
    syncSliderFill(monthlyEl);
    updateSim();
  });

  rateEl?.addEventListener('input', () => {
    heroSip.rate = Number(rateEl.value) || 4;
    syncSliderFill(rateEl);
    updateSim();
  });

  yearsEl?.addEventListener('input', () => {
    heroSip.years = Number(yearsEl.value) || 1;
    syncSliderFill(yearsEl);
    updateSim();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-hero-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.heroPreset);
      if (!Number.isFinite(val)) return;
      heroSip.monthly = val;
      if (monthlyEl) {
        monthlyEl.value = String(val);
        syncSliderFill(monthlyEl);
      }
      updateSim();
    });
  });

  document.getElementById('hero-explore-btn')?.addEventListener('click', () => {
    document.getElementById('controls-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function attachCatalogCardClicks(): void {
  document.querySelectorAll<HTMLAnchorElement>('#catalog-results a.calc-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-fav-slug]')) return;
      e.preventDefault();
      const slug = card.dataset.slug;
      if (slug) navigateTo(slug);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('#catalog-results [data-fav-slug]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const slug = btn.dataset.favSlug;
      if (!slug) return;
      if (favorites.has(slug)) favorites.delete(slug);
      else favorites.add(slug);
      saveFavorites(favorites);
      render();
    });
  });
}

function attachCatalogEvents(): void {
  attachCatalogCardClicks();

  const refreshGrid = () => {
    const resultsEl = document.getElementById('catalog-results');
    if (resultsEl) {
      resultsEl.innerHTML = renderCatalogCards();
      attachCatalogCardClicks();
    }
  };

  const sortEl = document.getElementById('catalog-sort') as HTMLSelectElement | null;
  const sortLabelEl = document.getElementById('catalog-sort-label');
  sortEl?.addEventListener('change', () => {
    sortMode = sortEl.value as typeof sortMode;
    if (sortLabelEl) sortLabelEl.textContent = SORT_LABELS[sortMode];
    refreshGrid();
  });

  const chipRow = document.getElementById('filter-chip-row');
  syncSlidingPill(chipRow);

  document.querySelectorAll<HTMLButtonElement>('#filter-chip-row [data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const next = chip.dataset.filter as typeof selectedFilter;
      if (!next) return;
      selectedFilter = next;
      document
        .querySelectorAll('#filter-chip-row [data-filter]')
        .forEach((c) => c.classList.toggle('active', c === chip));
      syncSlidingPill(chipRow);
      refreshGrid();
    });
  });
}

function attachWorkspaceEvents(calc: CalculatorMeta): void {
  document.querySelectorAll<HTMLButtonElement>('[data-fav-slug]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.favSlug;
      if (!slug) return;
      if (favorites.has(slug)) favorites.delete(slug);
      else favorites.add(slug);
      saveFavorites(favorites);
      render();
    });
  });

  const spec = CALCULATOR_SPECS[calc.slug];

  const values = getCalcValues(calc.slug, spec);

  document.getElementById('workspace-save-vault-btn')?.addEventListener('click', () => {
    const saveBtn = document.getElementById('workspace-save-vault-btn');
    const evaluated = spec.evaluate(values);
    const headline = buildVerdictHeadline(calc.slug, calc.name, values, evaluated);
    const shortSummary = headline.length > 72 ? `${headline.slice(0, 69)}...` : headline;
    savedScenarios = saveScenario({
      id: `${calc.slug}_${Date.now()}`,
      slug: calc.slug,
      title: `${calc.name} · ${evaluated.primaryFormatted}`,
      summary: shortSummary,
      resultFormatted: evaluated.primaryFormatted,
      inputs: { ...values },
      savedAt: Date.now()
    });
    if (saveBtn) {
      saveBtn.textContent = '✓ Saved';
      window.setTimeout(() => {
        const currentBtn = document.getElementById('workspace-save-vault-btn');
        if (currentBtn) currentBtn.textContent = '🔖 Save';
      }, 1800);
    }
  });

  document.getElementById('workspace-share-link-btn')?.addEventListener('click', async () => {
    const shareBtn = document.getElementById('workspace-share-link-btn');
    const qs = encodeScenarioParams(spec, values);
    const nextPath = qs ? `${BASE_URL}${calc.slug}?${qs}` : `${BASE_URL}${calc.slug}`;
    lastHydratedUrlKey = `${calc.slug}|${qs ? `?${qs}` : ''}`;
    window.history.replaceState({}, '', nextPath);
    const shareUrl = buildShareableScenarioUrl(window.location.origin, BASE_URL, calc.slug, spec, values);
    const copied = await copyTextToClipboard(shareUrl);
    if (shareBtn) {
      shareBtn.textContent = copied ? '✓ Copied Link' : '✓ URL Updated';
      window.setTimeout(() => {
        const currentBtn = document.getElementById('workspace-share-link-btn');
        if (currentBtn) currentBtn.textContent = '🔗 Copy Link';
      }, 1800);
    }
  });

  document.getElementById('workspace-reset-btn')?.addEventListener('click', () => {
    activeValues[calc.slug] = Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue]));
    lastHydratedUrlKey = '';
    window.history.replaceState({}, '', `${BASE_URL}${calc.slug}`);
    render();
  });
  document.getElementById('milestone-panel')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest('#download-milestone-csv');
    if (!btn) return;
    const evaluated = spec.evaluate(values);
    if (!evaluated.milestoneTable) return;
    const csvCell = (val: string) => `"${val.replaceAll('"', '""')}"`;
    const lines = [
      evaluated.milestoneTable.headers.map(csvCell).join(','),
      ...evaluated.milestoneTable.rows.map((r) => r.map(csvCell).join(','))
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calchub-${calc.slug}-milestones.csv`;
    a.click();
    URL.revokeObjectURL(url);
    trackCsvExport(calc.slug);
  });

  document.getElementById('result-panel')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (target.closest('#download-verdict-card')) {
      const evaluated = spec.evaluate(values);
      downloadVerdictCard({
        slug: calc.slug,
        calculatorName: calc.name,
        category: calc.category,
        verdictHeadline: buildVerdictHeadline(calc.slug, calc.name, values, evaluated),
        evaluated,
        skin: themeSettings.skin
      });
      return;
    }

    const chainBtn = target.closest<HTMLElement>('[data-chain-index]');
    if (chainBtn) {
      const idx = Number(chainBtn.dataset.chainIndex);
      const evaluated = spec.evaluate(values);
      const steps = getChainedNextSteps(calc.slug, values, evaluated);
      const step = steps[idx];
      if (step) {
        navigateTo(step.targetSlug, false, { prefill: step.prefillInputs });
      }
    }
  });

  const updateResults = (animatePrimary: boolean) => {
    const resultPanel = document.getElementById('result-panel');
    if (resultPanel) {
      resultPanel.innerHTML = renderResultPanelHtml(calc, spec, values, animatePrimary);
    }
    const milestonePanel = document.getElementById('milestone-panel');
    if (milestonePanel) {
      milestonePanel.innerHTML = renderMilestonePanelHtml(spec, values);
    }
    const activeMission = getActiveMissionForCalc(calc.slug);
    const missionDock = document.getElementById('mission-dock');
    if (activeMission && missionDock) {
      const evaluated = spec.evaluate(values);
      const status = evaluateMission(activeMission, evaluated);
      if (status.solved && !learnProgress.completedMissions.includes(activeMission.id)) {
        learnProgress.completedMissions.push(activeMission.id);
        saveLearnProgress(learnProgress);
      }
      missionDock.outerHTML = renderMissionDockHtml(activeMission, spec, values);
    }
  };

  document.querySelector('.main-content')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (target.closest('#exit-mission-btn')) {
      activeMissionId = null;
      render();
      return;
    }

    if (target.closest('#apply-mission-hint-btn')) {
      const activeMission = getActiveMissionForCalc(calc.slug);
      if (!activeMission) return;
      applyInputsToWorkspace(calc.slug, spec, values, activeMission.hint.applyInputs);
      updateResults(true);
      return;
    }

    const nextMissionBtn = target.closest<HTMLElement>('[data-next-mission]');
    if (nextMissionBtn?.dataset.nextMission) {
      launchMission(nextMissionBtn.dataset.nextMission);
      return;
    }

    const backLearnBtn = target.closest<HTMLElement>('[data-back-to-learn]');
    if (backLearnBtn) {
      learnTab = (backLearnBtn.dataset.backToLearn as LearnTab) || 'missions';
      navigateTo('learn');
      return;
    }

    const ahaBtn = target.closest<HTMLElement>('[data-apply-aha]');
    if (ahaBtn) {
      const insight = findInsightForSlug(LEARN_CATALOG, calc.slug);
      if (!insight) return;
      applyInputsToWorkspace(calc.slug, spec, values, insight.applyInputs);
      if (!learnProgress.completedInsights.includes(calc.slug)) {
        learnProgress.completedInsights.push(calc.slug);
        saveLearnProgress(learnProgress);
      }
      const ahaStrip = document.getElementById('aha-insight-strip');
      if (ahaStrip) {
        ahaStrip.innerHTML = renderAhaStripHtml(calc.slug, learnProgress);
      }
      updateResults(true);
    }
  });

  spec.fields.forEach((f) => {
    const numEl = document.querySelector<HTMLInputElement>(`[data-field-num="${f.key}"]`);
    const rangeEl = document.querySelector<HTMLInputElement>(`[data-field-range="${f.key}"]`);
    const selectEl = document.querySelector<HTMLSelectElement>(`[data-field-select="${f.key}"]`);
    syncSliderFill(rangeEl);

    numEl?.addEventListener('input', () => {
      const parsed = parseIndianShorthand(numEl.value);
      if (parsed === null) return;
      values[f.key] = parsed;
      if (rangeEl) {
        rangeEl.value = String(values[f.key]);
        syncSliderFill(rangeEl);
      }
      updateResults(false);
    });

    const commitShorthandInput = () => {
      if (!numEl) return;
      const parsed = parseIndianShorthand(numEl.value);
      let next = parsed !== null ? parsed : values[f.key];
      if (typeof f.min === 'number') next = Math.max(f.min, next);
      if (typeof f.max === 'number') next = Math.min(f.max, next);
      values[f.key] = next;
      numEl.value = String(Number(next.toFixed(4)));
      if (rangeEl) {
        rangeEl.value = String(next);
        syncSliderFill(rangeEl);
      }
      updateResults(true);
    };

    numEl?.addEventListener('blur', commitShorthandInput);
    numEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitShorthandInput();
        numEl.blur();
      }
    });

    rangeEl?.addEventListener('input', () => {
      const parsed = Number(rangeEl.value);
      values[f.key] = Number.isFinite(parsed) ? parsed : 0;
      if (numEl) numEl.value = String(values[f.key]);
      syncSliderFill(rangeEl);
      updateResults(false);
    });

    selectEl?.addEventListener('change', () => {
      const parsed = Number(selectEl.value);
      values[f.key] = Number.isFinite(parsed) ? parsed : f.defaultValue;
      updateResults(true);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-toggle-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.toggleKey;
      const val = Number(btn.dataset.toggleVal);
      if (!key || !Number.isFinite(val)) return;
      values[key] = val;
      document
        .querySelectorAll(`[data-toggle-key="${key}"]`)
        .forEach((b) => b.classList.toggle('active', b === btn));
      updateResults(true);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-preset-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.presetKey;
      const val = Number(btn.dataset.presetVal);
      if (!key || !Number.isFinite(val)) return;
      values[key] = val;
      const numEl = document.querySelector<HTMLInputElement>(`[data-field-num="${key}"]`);
      const rangeEl = document.querySelector<HTMLInputElement>(`[data-field-range="${key}"]`);
      if (numEl) numEl.value = String(val);
      if (rangeEl) {
        rangeEl.value = String(val);
        syncSliderFill(rangeEl);
      }
      document
        .querySelectorAll(`[data-preset-key="${key}"]`)
        .forEach((b) => b.classList.toggle('active', b === btn));
      updateResults(true);
    });
  });
}

function attachPrivacyEvents(): void {
  if (window.location.hash === '#privacy-analytics') {
    const details = document.getElementById('privacy-breakdown-details') as HTMLDetailsElement | null;
    if (details) details.open = true;
    requestAnimationFrame(() => {
      document.getElementById('privacy-analytics')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  document.getElementById('analytics-opt-in')?.addEventListener('click', () => {
    setAnalyticsConsent('granted');
    trackPageView(window.location.pathname, document.title);
    render();
  });

  document.getElementById('analytics-opt-out')?.addEventListener('click', () => {
    setAnalyticsConsent('denied');
    render();
  });

  document.getElementById('export-local-json')?.addEventListener('click', () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      themeSettings,
      favorites: [...favorites],
      analyticsConsent: loadAnalyticsConsent(),
      learnProgress
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'calchub-local-preferences.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('clear-local-storage')?.addEventListener('click', () => {
    try {
      window.localStorage.removeItem('calchub.web.themeSettings');
      window.localStorage.removeItem('calchub.web.favorites');
      window.localStorage.removeItem(VAULT_SCENARIOS_KEY);
    } catch {
      // Ignore storage errors.
    }
    favorites.clear();
    clearLearnProgress();
    learnProgress = loadLearnProgress();
    savedScenarios = loadSavedScenarios();
    resetAnalyticsConsent();
    applyTheme({ skin: 'aurora', polarity: 'system', gradientMode: 'auto' });
    render();
  });
}

function attachHomeLearnEvents(): void {
  document.querySelector<HTMLButtonElement>('[data-open-learn-spotlight]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const tab = (btn.dataset.spotlightTab as LearnTab) || 'myths';
    const id = btn.dataset.spotlightId;
    learnTab = tab;
    if (id && tab === 'myths') {
      const idx = LEARN_CATALOG.myths.findIndex((m) => m.id === id);
      if (idx >= 0) learnMythIndex = idx;
    } else if (id && tab === 'guesses') {
      const idx = LEARN_CATALOG.guesses.findIndex((g) => g.id === id);
      if (idx >= 0) learnGuessIndex = idx;
    }
    navigateTo('learn');
  });

  document.getElementById('dismiss-learn-strip')?.addEventListener('click', () => {
    learnProgress.homeStripDismissed = true;
    saveLearnProgress(learnProgress);
    render();
  });
}

function attachLearnEvents(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-learn-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTab = btn.dataset.learnTab as LearnTab | undefined;
      if (!nextTab) return;
      learnTab = nextTab;
      confirmResetLearn = false;
      render();
    });
  });

  document.getElementById('download-money-iq-btn')?.addEventListener('click', () => {
    const summary = computeLearnSummary(LEARN_CATALOG, learnProgress);
    const mastery = computeCategoryMastery(LEARN_CATALOG, learnProgress);
    downloadMoneyIqCard(summary, mastery);
  });

  const resetBtn = document.getElementById('reset-learn-progress-btn') as HTMLButtonElement | null;
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!confirmResetLearn) {
        confirmResetLearn = true;
        resetBtn.textContent = 'Confirm Reset?';
        return;
      }
      confirmResetLearn = false;
      clearLearnProgress();
      learnProgress = loadLearnProgress();
      render();
    });
  }

  // Playbook step launcher
  document.querySelectorAll<HTMLButtonElement>('[data-playbook-step-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.playbookStepKind;
      const refId = btn.dataset.playbookStepRef;
      if (!kind || !refId) return;
      if (kind === 'mission') {
        launchMission(refId);
        return;
      }
      if (kind === 'guess') {
        const idx = LEARN_CATALOG.guesses.findIndex((g) => g.id === refId);
        if (idx >= 0) learnGuessIndex = idx;
        learnTab = 'guesses';
        render();
        return;
      }
      if (kind === 'myth') {
        const idx = LEARN_CATALOG.myths.findIndex((m) => m.id === refId);
        if (idx >= 0) learnMythIndex = idx;
        learnTab = 'myths';
        render();
        return;
      }
      if (kind === 'insight') {
        navigateTo(refId);
      }
    });
  });

  // Guess slider + snap chips + lock + next
  const guessSlider = document.getElementById('guess-range-input') as HTMLInputElement | null;
  if (guessSlider) {
    syncSliderFill(guessSlider);
    const guessId = guessSlider.dataset.guessSlider;
    const guessObj = LEARN_CATALOG.guesses.find((g) => g.id === guessId);
    guessSlider.addEventListener('input', () => {
      if (!guessObj) return;
      const val = Number(guessSlider.value);
      learnGuessDrafts[guessObj.id] = val;
      syncSliderFill(guessSlider);
      const valEl = document.getElementById('guess-live-value');
      if (valEl) {
        valEl.textContent =
          guessObj.unit === 'percent'
            ? fmtPct(val)
            : Math.abs(val) >= 100000
              ? `₹${(val / 100000).toFixed(2)} L`
              : fmtCurrency(val);
      }
      document.querySelectorAll<HTMLButtonElement>('[data-guess-snap]').forEach((chip) => {
        chip.classList.toggle('active', Number(chip.dataset.guessSnapVal) === val);
      });
    });
  }

  document.querySelectorAll<HTMLButtonElement>('[data-guess-snap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const guessId = btn.dataset.guessSnap;
      const val = Number(btn.dataset.guessSnapVal);
      if (!guessId || !Number.isFinite(val)) return;
      learnGuessDrafts[guessId] = val;
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-guess-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.guessJump);
      if (Number.isFinite(idx)) {
        learnGuessIndex = idx;
        render();
      }
    });
  });

  document.querySelector<HTMLButtonElement>('[data-guess-next]')?.addEventListener('click', () => {
    learnGuessIndex = (learnGuessIndex + 1) % LEARN_CATALOG.guesses.length;
    render();
  });

  document.getElementById('lock-guess-btn')?.addEventListener('click', (e) => {
    const guessId = (e.currentTarget as HTMLElement).dataset.lockGuess;
    const guessObj = LEARN_CATALOG.guesses.find((g) => g.id === guessId);
    if (!guessObj) return;
    const userGuess =
      learnGuessDrafts[guessObj.id] ??
      learnProgress.completedGuesses[guessObj.id]?.guess ??
      guessObj.slider.defaultValue;
    const graded = gradeGuess(guessObj, userGuess);
    learnProgress.completedGuesses[guessObj.id] = {
      guess: userGuess,
      accuracyPct: graded.accuracyPct,
      grade: graded.grade
    };
    saveLearnProgress(learnProgress);
    render();
  });

  // Myth deck
  document.querySelectorAll<HTMLButtonElement>('[data-myth-answer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mythId = btn.dataset.mythAnswer;
      const choiceId = btn.dataset.mythChoice;
      const myth = LEARN_CATALOG.myths.find((m) => m.id === mythId);
      if (!myth || !choiceId) return;
      learnProgress.answeredMyths[myth.id] = {
        choiceId,
        correct: myth.correctChoiceId === choiceId
      };
      saveLearnProgress(learnProgress);
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-myth-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.mythJump);
      if (Number.isFinite(idx)) {
        learnMythIndex = idx;
        render();
      }
    });
  });

  document.querySelector<HTMLButtonElement>('[data-myth-next]')?.addEventListener('click', () => {
    learnMythIndex = (learnMythIndex + 1) % LEARN_CATALOG.myths.length;
    render();
  });

  // Missions tab filters & launch
  document.querySelectorAll<HTMLButtonElement>('[data-mission-status-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      learnMissionFilter = (btn.dataset.missionStatusFilter as MissionFilter) || 'all';
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-mission-cat-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      learnMissionCategory = (btn.dataset.missionCatFilter as 'all' | LearnCategory) || 'all';
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-launch-mission]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.launchMission;
      if (id) launchMission(id);
    });
  });

  // Open calculator with preloaded Guess/Myth inputs
  document.querySelectorAll<HTMLButtonElement>('[data-open-calc-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.openCalcPreset;
      const source = btn.dataset.presetSource;
      const id = btn.dataset.presetId;
      if (!slug || !CALCULATOR_SPECS[slug]) return;
      const spec = CALCULATOR_SPECS[slug];
      let presetInputs: Record<string, number> = {};
      if (source === 'guess') {
        presetInputs = LEARN_CATALOG.guesses.find((g) => g.id === id)?.inputs ?? {};
      } else if (source === 'myth') {
        presetInputs = LEARN_CATALOG.myths.find((m) => m.id === id)?.proofInputs ?? {};
      }
      activeValues[slug] = {
        ...Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue])),
        ...presetInputs
      };
      navigateTo(slug);
    });
  });
}

function buildToolsPageState() {
  return {
    baseUrl: BASE_URL,
    activeTab: toolsTab,
    amountInr: toolsAmount,
    expectedReturn: toolsReturn,
    inflationRate: toolsInflation,
    monthlySurplus: compareSurplus,
    horizonYears: compareYears,
    sipReturnRate: compareSipRate,
    loanInterestRate: compareLoanRate,
    scenarios: savedScenarios,
    formulaQuery,
    formulaCategory,
    calculators
  };
}

function attachToolsPageEvents(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-tools-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTab = btn.dataset.toolsTab as ToolsTab | undefined;
      if (nextTab) {
        toolsTab = nextTab;
        render();
      }
    });
  });

  const refreshUtilities = () => {
    const el = document.getElementById('tools-utilities-results');
    if (el) {
      el.innerHTML = renderUtilitiesResultsHtml(toolsAmount, toolsReturn, toolsInflation);
    }
  };

  const amountInput = document.getElementById('tools-amount-input') as HTMLInputElement | null;
  amountInput?.addEventListener('input', () => {
    const parsed = parseIndianShorthand(amountInput.value);
    if (parsed !== null && parsed >= 0) {
      toolsAmount = parsed;
      refreshUtilities();
    }
  });
  amountInput?.addEventListener('blur', () => {
    const parsed = parseIndianShorthand(amountInput.value);
    if (parsed !== null && parsed >= 0) {
      toolsAmount = Math.min(1_000_000_000, parsed);
    }
    amountInput.value = String(Math.round(toolsAmount));
    refreshUtilities();
  });

  const returnInput = document.getElementById('tools-return-input') as HTMLInputElement | null;
  returnInput?.addEventListener('input', () => {
    const parsed = Number(returnInput.value);
    if (Number.isFinite(parsed)) {
      toolsReturn = Math.max(0.5, Math.min(30, parsed));
      refreshUtilities();
    }
  });

  const inflationInput = document.getElementById('tools-inflation-input') as HTMLInputElement | null;
  inflationInput?.addEventListener('input', () => {
    const parsed = Number(inflationInput.value);
    if (Number.isFinite(parsed)) {
      toolsInflation = Math.max(0, Math.min(20, parsed));
      refreshUtilities();
    }
  });

  const refreshCompare = () => {
    const el = document.getElementById('tools-compare-results');
    if (el) {
      el.innerHTML = renderCompareResultsHtml(buildToolsPageState());
      bindCompareLaunchButtons();
    }
  };

  const bindCompareLaunchButtons = () => {
    document.querySelector('[data-tools-launch-sip]')?.addEventListener('click', () => {
      navigateTo('sip', false, {
        prefill: { monthly: compareSurplus, rate: compareSipRate, years: compareYears }
      });
    });
    document.querySelector('[data-tools-launch-loan]')?.addEventListener('click', () => {
      navigateTo('home-loan-emi', false, {
        prefill: { rate: compareLoanRate, years: compareYears }
      });
    });
  };
  bindCompareLaunchButtons();

  const surplusEl = document.getElementById('tools-compare-surplus') as HTMLInputElement | null;
  surplusEl?.addEventListener('input', () => {
    const parsed = parseIndianShorthand(surplusEl.value);
    if (parsed !== null && parsed >= 0) {
      compareSurplus = parsed;
      refreshCompare();
    }
  });
  const cmpYearsEl = document.getElementById('tools-compare-years') as HTMLInputElement | null;
  cmpYearsEl?.addEventListener('input', () => {
    const parsed = Number(cmpYearsEl.value);
    if (Number.isFinite(parsed) && parsed >= 1) {
      compareYears = Math.min(40, parsed);
      refreshCompare();
    }
  });
  const cmpSipRateEl = document.getElementById('tools-compare-sip-rate') as HTMLInputElement | null;
  cmpSipRateEl?.addEventListener('input', () => {
    const parsed = Number(cmpSipRateEl.value);
    if (Number.isFinite(parsed) && parsed > 0) {
      compareSipRate = Math.min(30, parsed);
      refreshCompare();
    }
  });
  const cmpLoanRateEl = document.getElementById('tools-compare-loan-rate') as HTMLInputElement | null;
  cmpLoanRateEl?.addEventListener('input', () => {
    const parsed = Number(cmpLoanRateEl.value);
    if (Number.isFinite(parsed) && parsed > 0) {
      compareLoanRate = Math.min(24, parsed);
      refreshCompare();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-vault-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.vaultOpen;
      const scenario = savedScenarios.find((s) => s.id === id);
      if (scenario) {
        navigateTo(scenario.slug, false, { prefill: scenario.inputs });
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-vault-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.vaultDelete;
      if (id) {
        savedScenarios = removeSavedScenario(id);
        render();
      }
    });
  });

  const handleVaultReset = () => {
    savedScenarios = resetDefaultScenarios();
    render();
  };
  document.getElementById('tools-vault-reset')?.addEventListener('click', handleVaultReset);
  document.getElementById('tools-vault-empty-restore')?.addEventListener('click', handleVaultReset);

  const bindFormulaClicks = () => {
    document.querySelectorAll<HTMLAnchorElement>('[data-formula-slug]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const slug = link.dataset.formulaSlug;
        if (slug) navigateTo(slug);
      });
    });
  };
  bindFormulaClicks();

  const formulaSearchEl = document.getElementById('tools-formula-search') as HTMLInputElement | null;
  if (formulaSearchEl) {
    formulaSearchEl.value = formulaQuery;
  }
  formulaSearchEl?.addEventListener('input', () => {
    formulaQuery = formulaSearchEl.value;
    const container = document.getElementById('tools-formulas-results');
    if (container) {
      container.innerHTML = renderFormulasGridHtml(buildToolsPageState());
      bindFormulaClicks();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-formula-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.formulaCat as FormulaCategoryFilter | undefined;
      if (cat) {
        formulaCategory = cat;
        render();
      }
    });
  });
}

function attachAndroidPageEvents(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-lightbox-src]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const src = btn.dataset.lightboxSrc;
      const title = btn.dataset.lightboxTitle ?? 'CalcHub Android Screenshot';
      if (src) {
        lightboxImage = { src, title };
        render();
      }
    });
  });
}

function render(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const route = resolveRoute();

  let pageHtml = '';
  if (route.kind === 'learn') {
    document.title = 'Learn & Financial Lab — CalcHub Web';
    pageHtml = renderLearnPage({
      baseUrl: BASE_URL,
      progress: learnProgress,
      activeTab: learnTab,
      guessIndex: learnGuessIndex,
      guessDraftValues: learnGuessDrafts,
      mythIndex: learnMythIndex,
      missionFilter: learnMissionFilter,
      missionCategory: learnMissionCategory,
      calcNamesBySlug
    });
  } else if (route.kind === 'tools') {
    document.title = 'Tools Lab & Scenario Vault — CalcHub Web';
    pageHtml = renderToolsPage(buildToolsPageState());
  } else if (route.kind === 'about') {
    document.title = 'About & Privacy — CalcHub Web';
    let keysCount = 0;
    try {
      keysCount = window.localStorage.length;
    } catch {
      keysCount = 0;
    }
    pageHtml = renderAboutPage({
      baseUrl: BASE_URL,
      playStoreUrl: PLAY_STORE_URL,
      githubRepoUrl: GITHUB_REPO_URL,
      githubBugReportUrl: GITHUB_BUG_REPORT_URL,
      githubFeatureRequestUrl: GITHUB_FEATURE_REQUEST_URL,
      portfolioUrl: PORTFOLIO_URL,
      storageKeysCount: keysCount,
      analyticsStatus: getAnalyticsStatus()
    });
  } else if (route.kind === 'android') {
    document.title = 'Download CalcHub Android App — CalcHub Web';
    pageHtml = renderAndroidPage({
      baseUrl: BASE_URL,
      playStoreUrl: PLAY_STORE_URL,
      githubIssuesUrl: GITHUB_ISSUES_CHOOSE_URL
    });
  } else if (route.kind === 'calc') {
    pageHtml = renderCalculatorView(route.calc);
  } else {
    document.title = 'CalcHub — Financial Calculators (Offline PWA)';
    pageHtml = renderHomeView();
  }

  const currentPath = window.location.pathname;
  if (currentPath !== lastTrackedPath) {
    lastTrackedPath = currentPath;
    trackPageView(currentPath, document.title);
    if (route.kind === 'calc') {
      trackCalculatorOpen(route.calc.slug, route.calc.category);
    }
  }

  root.innerHTML = `
    <div class="app-shell">
      ${renderAmbientCanvas()}
      ${renderHeader(route)}
      <main class="main-content">
        <div class="container">
          ${pageHtml}
        </div>
      </main>
      ${renderFooter()}
      ${renderMobileBottomNav(route)}
      ${renderThemeModal()}
      ${renderGetAppModal()}
      ${renderCommandPaletteModal()}
      ${renderLightboxModal()}
      ${renderAnalyticsConsentBar()}
      ${renderPwaUpdateToast()}
    </div>
  `;

  attachNavAndChromeEvents();
  if (route.kind === 'home') {
    attachHomeHeroSimulator();
    attachCatalogEvents();
    attachHomeLearnEvents();
  }
  if (route.kind === 'learn') attachLearnEvents();
  if (route.kind === 'tools') attachToolsPageEvents();
  if (route.kind === 'calc') attachWorkspaceEvents(route.calc);
  if (route.kind === 'about') attachPrivacyEvents();
  if (route.kind === 'android') attachAndroidPageEvents();
}

applyTheme(themeSettings);
attachSpotlightCards(document);
attachCardTilt(document);
attachChartScrubbers(document);
systemDarkQuery.addEventListener('change', () => {
  if (themeSettings.polarity === 'system') {
    applyTheme(themeSettings);
    render();
  }
});
document.addEventListener('click', (e) => {
  const target = e.target as Node | null;
  const searchWrap = document.getElementById('topbar-search-wrap');
  const searchDrop = document.getElementById('topbar-search-dropdown');
  const searchNavBtn = document.querySelector<HTMLButtonElement>('[data-mobile-nav="search"]');
  if (searchDrop && searchWrap && target && !searchWrap.contains(target)) {
    searchDrop.hidden = true;
  }
  if (
    isMobileSearchOpen &&
    target &&
    searchWrap &&
    !searchWrap.contains(target) &&
    (!searchNavBtn || !searchNavBtn.contains(target))
  ) {
    isMobileSearchOpen = false;
    document.getElementById('topbar-wrap')?.classList.remove('mobile-search-open');
    searchNavBtn?.classList.remove('active');
    searchNavBtn?.setAttribute('aria-expanded', 'false');
  }
});
window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openCommandPalette();
    return;
  }
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const active = document.activeElement as HTMLElement | null;
    const tag = active?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !active?.isContentEditable) {
      e.preventDefault();
      openCommandPalette();
      return;
    }
  }
  if (e.key === 'Escape') {
    if (isCommandPaletteOpen) {
      isCommandPaletteOpen = false;
      render();
      return;
    }
    const searchDrop = document.getElementById('topbar-search-dropdown');
    if (searchDrop && !searchDrop.hidden) {
      searchDrop.hidden = true;
      return;
    }
    if (isMobileSearchOpen) {
      isMobileSearchOpen = false;
      document.getElementById('topbar-wrap')?.classList.remove('mobile-search-open');
      const searchNavBtn = document.querySelector<HTMLButtonElement>('[data-mobile-nav="search"]');
      searchNavBtn?.classList.remove('active');
      searchNavBtn?.setAttribute('aria-expanded', 'false');
      return;
    }
    if (lightboxImage) {
      lightboxImage = null;
      render();
    } else if (isInstallModalOpen) {
      isInstallModalOpen = false;
      render();
    } else if (isThemeModalOpen) {
      isThemeModalOpen = false;
      render();
    }
  }
});
window.addEventListener('resize', () => {
  syncSlidingPill(document.getElementById('filter-chip-row'));
});
initAnalytics();
initPwaInstall();
initPwaUpdater();
onInstallAvailabilityChange(() => render());
onPwaCacheStateChange(() => render());
window.addEventListener('popstate', () => render());
render();
