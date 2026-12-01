export type SemanticIconKey =
  | 'growth'
  | 'bars'
  | 'shield'
  | 'home'
  | 'car'
  | 'card'
  | 'compare'
  | 'tax'
  | 'flame'
  | 'bolt'
  | 'wallet'
  | 'percent';

/**
 * 12 curated, instantly recognizable 24x24 inline stroke SVG glyphs.
 */
export const SEMANTIC_ICON_PATHS: Record<SemanticIconKey, string> = {
  growth: '<path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/>',
  bars: '<path d="M4 20h16"/><path d="M6 20v-5h3v5"/><path d="M11 20v-9h3v9"/><path d="M16 20V6h3v14"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9.5 12l2 2 3.5-4"/>',
  home: '<path d="M3 10.5L12 4l9 6.5V20H3v-9.5z"/><path d="M9.5 20v-5.5h5V20"/>',
  car: '<path d="M5 11l2-5h10l2 5"/><rect x="3" y="11" width="18" height="6" rx="2"/><circle cx="7" cy="17" r="1.8"/><circle cx="17" cy="17" r="1.8"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M7 15h4"/>',
  compare: '<path d="M7 7h12M15 3l4 4-4 4"/><path d="M17 17H5M9 13l-4 4 4 4"/>',
  tax: '<path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21V3z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  flame: '<path d="M12 3c2 3 5 5.2 5 9a5 5 0 0 1-10 0c0-2 1-3.8 2.2-5 .3 1.7 1.4 2.5 2.3 2.5-.6-2.2-.2-4.6.5-6.5z"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 9-12h-6l0-6z"/>',
  wallet: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M15 10h6v4h-6a2 2 0 0 1 0-4z"/><circle cx="16.5" cy="12" r="0.8"/>',
  percent: '<line x1="18" y1="6" x2="6" y2="18"/><circle cx="7.5" cy="7.5" r="2.2"/><circle cx="16.5" cy="16.5" r="2.2"/>'
};

/**
 * Semantic mapping from each of the 42 calculators to one of the 12 curated glyphs.
 */
export const CALCULATOR_ICON_MAP: Record<string, SemanticIconKey> = {
  sip: 'growth',
  'step-up-sip': 'bars',
  lumpsum: 'wallet',
  fd: 'shield',
  ppf: 'shield',
  rd: 'shield',
  ssy: 'shield',
  epf: 'shield',
  nsc: 'shield',
  swp: 'growth',
  'mf-returns': 'growth',
  'goal-sip': 'growth',
  'spend-vs-invest': 'compare',

  emi: 'card',
  'home-loan-emi': 'home',
  'car-loan-emi': 'car',
  'flat-vs-reducing': 'compare',
  'loan-prepayment': 'card',
  'credit-card-emi': 'card',
  'buy-vs-rent': 'compare',

  'income-tax': 'tax',
  gst: 'tax',
  hra: 'home',
  tds: 'tax',
  'capital-gains': 'bars',
  'freelance-tax': 'tax',

  nps: 'shield',
  retirement: 'flame',
  gratuity: 'flame',
  apy: 'shield',
  fire: 'flame',

  brokerage: 'bolt',
  'stock-average': 'bars',
  cagr: 'growth',
  xirr: 'growth',
  margin: 'bolt',

  'simple-interest': 'percent',
  'compound-interest': 'percent',
  salary: 'wallet',
  inflation: 'percent',
  'post-office-mis': 'shield',
  scss: 'shield'
};

/**
 * Renders Stitch-aligned rounded-square translucent icon tile.
 */
export function renderCalculatorOrb(slug: string, category: string, size = 36): string {
  const key = CALCULATOR_ICON_MAP[slug] ?? 'growth';
  const path = SEMANTIC_ICON_PATHS[key];
  const iconSize = Math.max(15, Math.round(size * 0.5));
  const sizeStyle = size === 36 ? '' : ` style="width:${size}px;height:${size}px;"`;

  return `
    <span class="icon-tile tile-${category}"${sizeStyle} aria-hidden="true">
      <svg width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        ${path}
      </svg>
    </span>
  `;
}
