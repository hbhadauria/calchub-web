import { describe, expect, it, beforeEach } from 'vitest';
import {
  compareSipVsPrepay,
  computeInrConversions,
  computeWealthRules,
  formatIndianWords
} from '../src/logic/toolsLab';
import {
  DEFAULT_VAULT_SCENARIOS,
  VAULT_SCENARIOS_KEY,
  loadSavedScenarios,
  removeSavedScenario,
  resetDefaultScenarios,
  saveScenario
} from '../src/storage/localStore';

function installMockStorage(): void {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (idx: number) => [...store.keys()][idx] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, v);
    }
  };
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: mockStorage },
    configurable: true
  });
}

describe('Tools Lab math & local Scenario Vault', () => {
  beforeEach(() => {
    installMockStorage();
  });

  it('formats INR words and conversions accurately', () => {
    expect(formatIndianWords(0)).toBe('Zero Rupees');
    expect(formatIndianWords(2500000)).toBe('25 Lakh Rupees');
    expect(formatIndianWords(12500000)).toBe('1 Crore 25 Lakh Rupees');
    const conv = computeInrConversions(10_000_000);
    expect(conv.lakhs).toBeCloseTo(100, 6);
    expect(conv.crores).toBeCloseTo(1, 6);
    expect(conv.millions).toBeCloseTo(10, 6);
  });

  it('computes Rule of 72 / 114 / 144, real returns, and SIP vs Prepay comparison', () => {
    const rules = computeWealthRules(12, 6);
    expect(rules.years2x).toBeCloseTo(6, 6);
    expect(rules.years3x).toBeCloseTo(9.5, 6);
    expect(rules.years4x).toBeCloseTo(12, 6);
    expect(rules.realReturnPct).toBeCloseTo((1.12 / 1.06 - 1) * 100, 5);

    const cmp = compareSipVsPrepay(15000, 15, 12, 8.5);
    expect(cmp.sipWins).toBe(true);
    expect(cmp.delta).toBeGreaterThan(0);
    expect(cmp.sipFinal).toBeGreaterThan(cmp.loanTotalAvoided);
  });

  it('loads starter scenarios, persists saved inputs, recovers from bad JSON, and deletes/resets locally', () => {
    const defaults = loadSavedScenarios();
    expect(defaults).toHaveLength(DEFAULT_VAULT_SCENARIOS.length);

    saveScenario({
      id: 'sip_custom',
      slug: 'sip',
      title: 'Custom SIP',
      summary: '₹25,000/mo · 12 yrs',
      resultFormatted: '₹80.00 L',
      inputs: { monthly: 25000, rate: 12, years: 12, bad: Number.NaN },
      savedAt: 100
    });

    const loaded = loadSavedScenarios();
    expect(loaded[0].id).toBe('sip_custom');
    expect(loaded[0].inputs).toEqual({ monthly: 25000, rate: 12, years: 12 });

    window.localStorage.setItem(VAULT_SCENARIOS_KEY, '{corrupt json');
    expect(loadSavedScenarios()).toHaveLength(DEFAULT_VAULT_SCENARIOS.length);

    saveScenario({
      id: 'temp_row',
      slug: 'emi',
      title: 'Temp',
      summary: 'Test',
      resultFormatted: '₹10,000/mo',
      inputs: { principal: 500000 },
      savedAt: 200
    });
    const afterRemove = removeSavedScenario('temp_row');
    expect(afterRemove.some((s) => s.id === 'temp_row')).toBe(false);

    const reset = resetDefaultScenarios();
    expect(reset).toHaveLength(DEFAULT_VAULT_SCENARIOS.length);
  });
});
