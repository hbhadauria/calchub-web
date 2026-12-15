import { describe, expect, it } from 'vitest';
import calculators from '../shared/calculators.json';
import { CALCULATOR_SPECS } from '../src/data/calculatorSpecs';
import { buildVerdictHeadline, getChainedNextSteps } from '../src/logic/verdictAndChaining';

describe('Outcome verdicts & calculator chaining (X2)', () => {
  it('generates clean non-empty verdict headlines for all 42 calculators with zero guarantee wording', () => {
    for (const calc of calculators) {
      const spec = CALCULATOR_SPECS[calc.slug];
      const defaults = Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue]));
      const evaluated = spec.evaluate(defaults);
      const headline = buildVerdictHeadline(calc.slug, calc.name, defaults, evaluated);

      expect(headline.length, calc.slug).toBeGreaterThan(10);
      expect(headline).not.toMatch(/guarant/i);
    }
  });

  it('produces valid chained next steps targeting existing specs with finite positive prefill values', () => {
    const slugsWithChains = ['income-tax', 'salary', 'home-loan-emi', 'sip', 'fire', 'loan-prepayment', 'freelance-tax', 'spend-vs-invest'];
    for (const slug of slugsWithChains) {
      const spec = CALCULATOR_SPECS[slug];
      const defaults = Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue]));
      const evaluated = spec.evaluate(defaults);
      const steps = getChainedNextSteps(slug, defaults, evaluated);

      expect(steps.length, `${slug} should have chained steps`).toBeGreaterThan(0);
      for (const step of steps) {
        expect(CALCULATOR_SPECS[step.targetSlug], `Invalid target ${step.targetSlug}`).toBeDefined();
        expect(step.title).not.toMatch(/guarant/i);
        for (const [k, v] of Object.entries(step.prefillInputs)) {
          expect(Number.isFinite(v), `${slug}->${step.targetSlug}.${k}`).toBe(true);
          expect(v, `${slug}->${step.targetSlug}.${k}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
