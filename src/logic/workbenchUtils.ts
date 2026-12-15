import type { CalculatorSpec, FieldConfig } from '../data/calculatorSpecs';

export interface CommandCalcMeta {
  id: string;
  slug: string;
  name: string;
  category: string;
  isPopular: boolean;
  subtitle: string;
  formula: string;
}

export interface CommandIntentResult {
  calc: CommandCalcMeta;
  score: number;
  prefillInputs: Record<string, number>;
  previewSummary: string;
}

const SHORTHAND_RE = /^(-?\d+(?:\.\d+)?)\s*(k|l|lac|lakh|lakhs|cr|crore|crores)?$/i;

const MULTIPLIERS: Record<string, number> = {
  k: 1e3,
  l: 1e5,
  lac: 1e5,
  lakh: 1e5,
  lakhs: 1e5,
  cr: 1e7,
  crore: 1e7,
  crores: 1e7
};

const CALC_ALIASES: Record<string, string[]> = {
  sip: ['sip', 'systematic', 'mutual fund monthly'],
  'step-up-sip': ['stepup', 'step up', 'topup', 'top up'],
  lumpsum: ['lump', 'lumpsum', 'one time'],
  fd: ['fd', 'fixed deposit'],
  ppf: ['ppf', 'public provident'],
  rd: ['rd', 'recurring deposit'],
  ssy: ['ssy', 'sukanya', 'samriddhi'],
  epf: ['epf', 'pf', 'provident fund'],
  nsc: ['nsc', 'national savings'],
  swp: ['swp', 'withdrawal', 'pension draw'],
  'mf-returns': ['mf', 'mutual fund', 'absolute return'],
  'goal-sip': ['goal', 'target corpus', 'crorepati'],
  'spend-vs-invest': ['spend', 'opportunity cost', 'coffee'],
  emi: ['emi', 'loan'],
  'home-loan-emi': ['home', 'housing', 'mortgage', 'home loan'],
  'car-loan-emi': ['car', 'auto', 'vehicle'],
  'flat-vs-reducing': ['flat', 'reducing'],
  'loan-prepayment': ['prepay', 'prepayment', 'extra emi', 'foreclose'],
  'credit-card-emi': ['cc', 'credit card', 'min due'],
  'buy-vs-rent': ['buy', 'rent', 'property'],
  'income-tax': ['itr', 'income tax', 'new regime', 'old regime', 'tax'],
  gst: ['gst', 'goods and services'],
  hra: ['hra', 'house rent'],
  tds: ['tds', 'tax deducted'],
  'capital-gains': ['cg', 'ltcg', 'stcg', 'capital gains'],
  'freelance-tax': ['44ada', 'freelance', 'presumptive', 'consultant'],
  nps: ['nps', 'national pension'],
  retirement: ['retire', 'retirement', 'corpus'],
  gratuity: ['gratuity'],
  apy: ['apy', 'atal pension'],
  fire: ['fire', 'coast fire', 'early retirement'],
  brokerage: ['brokerage', 'stt', 'intraday', 'delivery'],
  'stock-average': ['avg', 'stock average', 'average down'],
  cagr: ['cagr', 'annualized'],
  xirr: ['xirr', 'cashflow', 'irr'],
  margin: ['margin', 'leverage'],
  'simple-interest': ['si', 'simple interest'],
  'compound-interest': ['ci', 'compound interest'],
  salary: ['ctc', 'salary', 'in hand', 'take home', 'paycheck'],
  inflation: ['inflation', 'purchasing power'],
  'post-office-mis': ['mis', 'post office'],
  scss: ['scss', 'senior citizen']
};

const AMOUNT_KEYS = new Set([
  'monthly',
  'principal',
  'yearly',
  'target',
  'balance',
  'price',
  'income',
  'amount',
  'basic',
  'gross',
  'buy',
  'receipts',
  'expense',
  'salary',
  'value',
  'initial',
  'ctc'
]);

/**
 * Parses numeric input with optional Indian shorthand suffixes (`k`, `L`/`lac`/`lakh`, `Cr`/`crore`),
 * rupee symbol (`₹`), and thousands commas. Returns `null` when invalid or empty.
 */
export function parseIndianShorthand(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replaceAll('₹', '')
    .replaceAll(',', '')
    .replace(/\s+/g, '');
  if (!cleaned) return null;

  const match = cleaned.match(SHORTHAND_RE);
  if (!match) return null;

  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;

  const suffix = match[2]?.toLowerCase();
  const multiplier = suffix ? (MULTIPLIERS[suffix] ?? 1) : 1;
  const result = base * multiplier;
  return Number.isFinite(result) ? result : null;
}

function clampFieldValue(field: FieldConfig, val: number): number {
  if (field.type === 'toggle') {
    return val >= 0.5 ? 1 : 0;
  }
  if (field.type === 'select' && field.options?.length) {
    const allowed = field.options.map((o) => o.value);
    return allowed.includes(val) ? val : field.defaultValue;
  }
  let next = val;
  if (typeof field.min === 'number') next = Math.max(field.min, next);
  if (typeof field.max === 'number') next = Math.min(field.max, next);
  return next;
}

/**
 * Encodes a calculator's active field values into URL query parameters (`key=val`).
 */
export function encodeScenarioParams(spec: CalculatorSpec, values: Record<string, number>): string {
  const params = new URLSearchParams();
  for (const field of spec.fields) {
    const raw = values[field.key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    const clean = Number(raw.toFixed(4));
    params.set(field.key, String(clean));
  }
  return params.toString();
}

/**
 * Decodes URL query parameters against a calculator's `FieldConfig[]` schema,
 * supporting Indian shorthand values and clamping to field bounds.
 */
export function decodeScenarioParams(spec: CalculatorSpec, search: string): Record<string, number> {
  const query = search.startsWith('?') ? search.slice(1) : search;
  if (!query) return {};
  const params = new URLSearchParams(query);
  const out: Record<string, number> = {};

  for (const field of spec.fields) {
    const raw = params.get(field.key);
    if (raw === null) continue;
    const parsed = parseIndianShorthand(raw);
    if (parsed === null) continue;
    out[field.key] = clampFieldValue(field, parsed);
  }
  return out;
}

/**
 * Builds a complete zero-backend shareable URL for a calculator scenario.
 */
export function buildShareableScenarioUrl(
  origin: string,
  baseUrl: string,
  slug: string,
  spec: CalculatorSpec,
  values: Record<string, number>
): string {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const qs = encodeScenarioParams(spec, values);
  return qs ? `${origin}${normalizedBase}${slug}?${qs}` : `${origin}${normalizedBase}${slug}`;
}

interface ParsedTokens {
  amount?: number;
  rate?: number;
  years?: number;
  months?: number;
  textQuery: string;
}

function extractIntentTokens(rawQuery: string): ParsedTokens {
  const parts = rawQuery.trim().split(/\s+/).filter(Boolean);
  let amount: number | undefined;
  let rate: number | undefined;
  let years: number | undefined;
  let months: number | undefined;
  const textWords: string[] = [];

  for (const token of parts) {
    const pctMatch = token.match(/^(\d+(?:\.\d+)?)%$/);
    if (pctMatch && rate === undefined) {
      const n = Number(pctMatch[1]);
      if (Number.isFinite(n)) {
        rate = n;
        continue;
      }
    }

    const yrMatch = token.match(/^(\d+(?:\.\d+)?)(?:y|yr|yrs|year|years)$/i);
    if (yrMatch && years === undefined) {
      const n = Number(yrMatch[1]);
      if (Number.isFinite(n)) {
        years = n;
        continue;
      }
    }

    const moMatch = token.match(/^(\d+(?:\.\d+)?)(?:m|mo|mos|month|months)$/i);
    if (moMatch && months === undefined) {
      const n = Number(moMatch[1]);
      if (Number.isFinite(n)) {
        months = n;
        continue;
      }
    }

    const numVal = parseIndianShorthand(token);
    if (numVal !== null && amount === undefined && !/^\d{2,4}$/.test(token)) {
      amount = numVal;
      continue;
    }
    if (numVal !== null && amount === undefined && (token.includes(',') || token.startsWith('₹') || Number(token) >= 1000)) {
      amount = numVal;
      continue;
    }

    textWords.push(token.toLowerCase());
  }

  return {
    amount,
    rate,
    years,
    months,
    textQuery: textWords.join(' ').trim()
  };
}

function buildPrefillForCalc(
  spec: CalculatorSpec | undefined,
  tokens: ParsedTokens
): { prefillInputs: Record<string, number>; previewSummary: string } {
  if (!spec) return { prefillInputs: {}, previewSummary: '' };
  const prefillInputs: Record<string, number> = {};
  const previewParts: string[] = [];

  if (tokens.amount !== undefined) {
    const amountField =
      spec.fields.find((f) => (!f.type || f.type === 'number') && (f.label.includes('₹') || AMOUNT_KEYS.has(f.key))) ??
      spec.fields.find((f) => !f.type || f.type === 'number');
    if (amountField) {
      const clamped = clampFieldValue(amountField, tokens.amount);
      prefillInputs[amountField.key] = clamped;
      previewParts.push(`₹${clamped.toLocaleString('en-IN')}`);
    }
  }

  if (tokens.rate !== undefined) {
    const rateField = spec.fields.find(
      (f) => (!f.type || f.type === 'number') && (f.label.includes('%') || f.key === 'rate' || f.key === 'loanRate')
    );
    if (rateField) {
      const clamped = clampFieldValue(rateField, tokens.rate);
      prefillInputs[rateField.key] = clamped;
      previewParts.push(`${clamped}%`);
    }
  }

  if (tokens.months !== undefined) {
    const monthField = spec.fields.find((f) => (!f.type || f.type === 'number') && f.key === 'months');
    if (monthField) {
      const clamped = clampFieldValue(monthField, tokens.months);
      prefillInputs[monthField.key] = clamped;
      previewParts.push(`${clamped}m`);
    }
  } else if (tokens.years !== undefined) {
    const yearField = spec.fields.find((f) => (!f.type || f.type === 'number') && f.key === 'years');
    if (yearField) {
      const clamped = clampFieldValue(yearField, tokens.years);
      prefillInputs[yearField.key] = clamped;
      previewParts.push(`${clamped}y`);
    }
  }

  return {
    prefillInputs,
    previewSummary: previewParts.join(' · ')
  };
}

function scoreCalcText(calc: CommandCalcMeta, textQuery: string): number {
  if (!textQuery) return calc.isPopular ? 10 : 1;
  const name = calc.name.toLowerCase();
  const slug = calc.slug.toLowerCase();
  const subtitle = calc.subtitle.toLowerCase();
  const category = calc.category.toLowerCase();
  const aliases = CALC_ALIASES[calc.slug] ?? [];

  if (slug === textQuery || name === textQuery || aliases.includes(textQuery)) return 100;
  if (name.startsWith(textQuery) || slug.startsWith(textQuery)) return 80;
  if (aliases.some((a) => a.includes(textQuery) || textQuery.includes(a))) return 70;
  if (name.includes(textQuery) || slug.includes(textQuery)) return 55;
  if (subtitle.includes(textQuery) || category.includes(textQuery)) return 35;

  const words = textQuery.split(/\s+/).filter(Boolean);
  const haystack = `${name} ${slug} ${subtitle} ${category} ${aliases.join(' ')}`;
  const matched = words.filter((w) => haystack.includes(w)).length;
  return matched > 0 ? matched * 20 : 0;
}

/**
 * Parses natural command-palette queries (e.g. `"sip 25k 12% 15y"`, `"50L 8.5% 20y"`, `"44ada"`)
 * into ranked calculator destinations with pre-filled inputs.
 */
export function parseCommandIntent(
  query: string,
  calculators: CommandCalcMeta[],
  specs: Record<string, CalculatorSpec>
): CommandIntentResult[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return calculators
      .filter((c) => c.isPopular)
      .slice(0, 8)
      .map((calc) => ({ calc, score: 10, prefillInputs: {}, previewSummary: '' }));
  }

  const tokens = extractIntentTokens(trimmed);
  const hasNumericTokens =
    tokens.amount !== undefined ||
    tokens.rate !== undefined ||
    tokens.years !== undefined ||
    tokens.months !== undefined;

  const scored = calculators
    .map((calc) => {
      let score = scoreCalcText(calc, tokens.textQuery);
      if (tokens.textQuery && score === 0) return null;

      if (!tokens.textQuery && hasNumericTokens) {
        const isLargeLoan = (tokens.amount ?? 0) >= 500_000;
        if (isLargeLoan && calc.slug === 'home-loan-emi') score += 45;
        else if (!isLargeLoan && calc.slug === 'sip') score += 45;
        else if (calc.slug === 'emi' || calc.slug === 'lumpsum' || calc.slug === 'fd') score += 25;
      }

      const { prefillInputs, previewSummary } = buildPrefillForCalc(specs[calc.slug], tokens);
      if (Object.keys(prefillInputs).length > 0) {
        score += Object.keys(prefillInputs).length * 4;
      }
      return { calc, score, prefillInputs, previewSummary };
    })
    .filter((item): item is CommandIntentResult => item !== null)
    .sort((a, b) => b.score - a.score || Number(b.calc.isPopular) - Number(a.calc.isPopular));

  return scored.slice(0, 8);
}
