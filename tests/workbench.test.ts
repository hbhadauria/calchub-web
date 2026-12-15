import { describe, expect, it } from 'vitest';
import calculators from '../shared/calculators.json';
import { sanitizePath } from '../src/analytics/ga4';
import { CALCULATOR_SPECS } from '../src/data/calculatorSpecs';
import {
  buildShareableScenarioUrl,
  decodeScenarioParams,
  encodeScenarioParams,
  parseCommandIntent,
  parseIndianShorthand
} from '../src/logic/workbenchUtils';

describe('Indian shorthand parsing (W3)', () => {
  it('parses k, L/lac/lakh, Cr/crore, rupee symbols, and commas cleanly', () => {
    expect(parseIndianShorthand('50k')).toBe(50_000);
    expect(parseIndianShorthand('1.5L')).toBe(150_000);
    expect(parseIndianShorthand('2.5Cr')).toBe(25_000_000);
    expect(parseIndianShorthand('₹1,25,000')).toBe(125_000);
    expect(parseIndianShorthand('12 lakh')).toBe(1_200_000);
    expect(parseIndianShorthand('0')).toBe(0);
    expect(parseIndianShorthand('8.5')).toBe(8.5);
  });

  it('returns null for empty or non-numeric strings', () => {
    expect(parseIndianShorthand('')).toBeNull();
    expect(parseIndianShorthand('   ')).toBeNull();
    expect(parseIndianShorthand('abc')).toBeNull();
    expect(parseIndianShorthand('50m')).toBeNull();
  });
});

describe('Zero-backend shareable scenario URLs (W2)', () => {
  it('encodes, decodes, clamps, and builds full scenario links without touching analytics path sanitization', () => {
    const sipSpec = CALCULATOR_SPECS.sip;
    const qs = encodeScenarioParams(sipSpec, { monthly: 25000, rate: 12, years: 15 });
    expect(qs).toBe('monthly=25000&rate=12&years=15');

    const decoded = decodeScenarioParams(sipSpec, '?monthly=25k&rate=12&years=999&unknown=1');
    expect(decoded.monthly).toBe(25_000);
    expect(decoded.rate).toBe(12);
    expect(decoded.years).toBe(sipSpec.fields.find((f) => f.key === 'years')?.max);
    expect(decoded.unknown).toBeUndefined();

    const fullUrl = buildShareableScenarioUrl(
      'https://hbhadauria.github.io',
      '/calchub-web/',
      'sip',
      sipSpec,
      { monthly: 25000, rate: 12, years: 15 }
    );
    expect(fullUrl).toBe('https://hbhadauria.github.io/calchub-web/sip?monthly=25000&rate=12&years=15');
    expect(sanitizePath('/calchub-web/sip?monthly=25000&rate=12')).toBe('/calchub-web/sip');
  });

  it('validates toggle and select fields when decoding URL parameters', () => {
    const gstSpec = CALCULATOR_SPECS.gst;
    const decoded = decodeScenarioParams(gstSpec, '?amount=1.5L&rate=18&inclusive=1');
    expect(decoded).toEqual({ amount: 150_000, rate: 18, inclusive: 1 });

    const fdSpec = CALCULATOR_SPECS.fd;
    const invalidFreq = decodeScenarioParams(fdSpec, '?principal=1L&freq=99');
    expect(invalidFreq.principal).toBe(100_000);
    expect(invalidFreq.freq).toBe(fdSpec.fields.find((f) => f.key === 'freq')?.defaultValue);
  });
});

describe('Intent-aware command palette (W4)', () => {
  it('parses natural shorthand intents into matching calculators with prefilled fields', () => {
    const sipHits = parseCommandIntent('sip 25k 12% 15y', calculators, CALCULATOR_SPECS);
    expect(sipHits[0]?.calc.slug).toBe('sip');
    expect(sipHits[0]?.prefillInputs).toEqual({ monthly: 25_000, rate: 12, years: 15 });

    const loanHits = parseCommandIntent('50L 8.5% 20y', calculators, CALCULATOR_SPECS);
    expect(loanHits[0]?.calc.slug).toBe('home-loan-emi');
    expect(loanHits[0]?.prefillInputs).toEqual({ principal: 5_000_000, rate: 8.5, years: 20 });

    const adaHits = parseCommandIntent('44ada 30L', calculators, CALCULATOR_SPECS);
    expect(adaHits[0]?.calc.slug).toBe('freelance-tax');
    expect(adaHits[0]?.prefillInputs).toEqual({ receipts: 3_000_000 });

    const taxHits = parseCommandIntent('tax 18L', calculators, CALCULATOR_SPECS);
    expect(taxHits[0]?.calc.slug).toBe('income-tax');
    expect(taxHits[0]?.prefillInputs).toEqual({ income: 1_800_000 });
  });

  it('returns popular calculators when query is empty', () => {
    const emptyHits = parseCommandIntent('', calculators, CALCULATOR_SPECS);
    expect(emptyHits.length).toBe(8);
    expect(emptyHits.every((r) => r.calc.isPopular)).toBe(true);
  });
});
