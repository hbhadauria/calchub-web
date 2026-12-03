import { describe, expect, it } from 'vitest';
import calculatorsJson from '../shared/calculators.json';
import learnJsonRaw from '../shared/learn.json?raw';
import { CALCULATOR_SPECS, type FieldConfig } from '../src/data/calculatorSpecs';
import {
  computeCategoryMastery,
  computeLearnSummary,
  evaluateMission,
  extractMetricValue,
  getPlaybookProgress,
  gradeGuess,
  LEARN_CATALOG,
  LEARN_CATEGORIES,
  pickDailySpotlight
} from '../src/logic/learnEngine';
import learnEngineRaw from '../src/logic/learnEngine.ts?raw';
import learnPageRaw from '../src/pages/learnPage.ts?raw';
import {
  cloneDefaultLearnProgress,
  loadLearnProgress,
  saveLearnProgress,
  clearLearnProgress,
  LEARN_PROGRESS_KEY,
  type LearnProgress
} from '../src/storage/localStore';

function assertInputsMatchSpec(calcSlug: string, inputs: Record<string, number>, context: string): void {
  const spec = CALCULATOR_SPECS[calcSlug];
  expect(spec, `${context}: unknown calculator slug ${calcSlug}`).toBeDefined();
  const fieldsByKey = new Map<string, FieldConfig>(spec.fields.map((f) => [f.key, f]));

  for (const [key, val] of Object.entries(inputs)) {
    const field = fieldsByKey.get(key);
    expect(field, `${context}: unknown field '${key}' on ${calcSlug}`).toBeDefined();
    if (!field) continue;

    if (field.type === 'toggle') {
      expect([0, 1], `${context}: toggle '${key}' must be 0 or 1`).toContain(val);
    } else if (field.type === 'select' && field.options) {
      const allowed = field.options.map((o) => o.value);
      expect(allowed, `${context}: select '${key}'=${val} not in ${allowed.join(',')}`).toContain(val);
    } else {
      if (field.min !== undefined) {
        expect(val, `${context}: '${key}'=${val} below min ${field.min}`).toBeGreaterThanOrEqual(field.min);
      }
      if (field.max !== undefined) {
        expect(val, `${context}: '${key}'=${val} above max ${field.max}`).toBeLessThanOrEqual(field.max);
      }
    }
  }
}

function buildEvaluatedInputs(calcSlug: string, override: Record<string, number>): Record<string, number> {
  const spec = CALCULATOR_SPECS[calcSlug];
  return {
    ...Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue])),
    ...override
  };
}

describe('shared/learn.json foundation & schema parity', () => {
  it('follows schemaVersion 1 with unique IDs and zero guarantee copy', () => {
    expect(LEARN_CATALOG.schemaVersion).toBe(1);
    expect(learnJsonRaw).not.toMatch(/guarant/i);
    expect(learnEngineRaw).not.toMatch(/guarant/i);
    expect(learnPageRaw).not.toMatch(/guarant/i);

    const allIds = [
      ...LEARN_CATALOG.ranks.map((r) => r.id),
      ...LEARN_CATALOG.medals.map((m) => m.id),
      ...LEARN_CATALOG.playbooks.map((p) => p.id),
      ...LEARN_CATALOG.guesses.map((g) => g.id),
      ...LEARN_CATALOG.myths.map((m) => m.id),
      ...LEARN_CATALOG.missions.map((m) => m.id),
      ...LEARN_CATALOG.insights.map((i) => i.id)
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('provides exactly one valid inline Aha! insight for every calculator (42/42)', () => {
    expect(calculatorsJson).toHaveLength(42);
    expect(LEARN_CATALOG.insights).toHaveLength(42);

    const insightBySlug = new Map(LEARN_CATALOG.insights.map((i) => [i.calcSlug, i]));
    for (const calc of calculatorsJson) {
      const ins = insightBySlug.get(calc.slug);
      expect(ins, `Missing insight for ${calc.slug}`).toBeDefined();
      if (!ins) continue;
      expect(ins.category).toBe(calc.category);
      assertInputsMatchSpec(ins.calcSlug, ins.applyInputs, `insight:${ins.id}`);
    }
  });

  it('validates all 10 Guess First challenges against real CALCULATOR_SPECS math', () => {
    expect(LEARN_CATALOG.guesses).toHaveLength(10);
    const categoriesSeen = new Set(LEARN_CATALOG.guesses.map((g) => g.category));
    for (const cat of LEARN_CATEGORIES) {
      expect(categoriesSeen.has(cat), `Missing guess category ${cat}`).toBe(true);
    }

    for (const guess of LEARN_CATALOG.guesses) {
      assertInputsMatchSpec(guess.calcSlug, guess.inputs, `guess:${guess.id}`);
      const evaluated = CALCULATOR_SPECS[guess.calcSlug].evaluate(
        buildEvaluatedInputs(guess.calcSlug, guess.inputs)
      );
      const exactRounded = Math.round(extractMetricValue(evaluated, guess.metric));
      expect(guess.actualValue, `Guess actualValue mismatch on ${guess.id}`).toBe(exactRounded);
      expect(guess.actualValue).toBeGreaterThanOrEqual(guess.slider.min);
      expect(guess.actualValue).toBeLessThanOrEqual(guess.slider.max);
      expect(guess.slider.snapPills.length).toBeGreaterThanOrEqual(3);
      for (const pill of guess.slider.snapPills) {
        expect(pill.value).toBeGreaterThanOrEqual(guess.slider.min);
        expect(pill.value).toBeLessThanOrEqual(guess.slider.max);
      }
    }
  });

  it('validates all 12 Myth vs. Math cards across all 6 categories', () => {
    expect(LEARN_CATALOG.myths).toHaveLength(12);
    for (const cat of LEARN_CATEGORIES) {
      const count = LEARN_CATALOG.myths.filter((m) => m.category === cat).length;
      expect(count, `Expected 2 myths for ${cat}`).toBe(2);
    }

    for (const myth of LEARN_CATALOG.myths) {
      const choiceIds = myth.choices.map((c) => c.id);
      expect(choiceIds).toContain(myth.correctChoiceId);
      assertInputsMatchSpec(myth.calcSlug, myth.proofInputs, `myth:${myth.id}`);
    }
  });

  it('validates all 12 Sandbox Missions start unsolved and solve under hint inputs', () => {
    expect(LEARN_CATALOG.missions).toHaveLength(12);
    const categoriesSeen = new Set(LEARN_CATALOG.missions.map((m) => m.category));
    for (const cat of LEARN_CATEGORIES) {
      expect(categoriesSeen.has(cat), `Missing mission category ${cat}`).toBe(true);
    }

    for (const mission of LEARN_CATALOG.missions) {
      const spec = CALCULATOR_SPECS[mission.calcSlug];
      expect(spec).toBeDefined();
      assertInputsMatchSpec(mission.calcSlug, mission.startInputs, `mission-start:${mission.id}`);
      assertInputsMatchSpec(mission.calcSlug, mission.hint.applyInputs, `mission-hint:${mission.id}`);

      const fieldKeys = spec.fields.map((f) => f.key);
      for (const fKey of mission.focusFields) {
        expect(fieldKeys, `Unknown focusField ${fKey} in ${mission.id}`).toContain(fKey);
      }

      const startOut = spec.evaluate(buildEvaluatedInputs(mission.calcSlug, mission.startInputs));
      expect(evaluateMission(mission, startOut).solved, `${mission.id} should start unsolved`).toBe(false);

      const hintOut = spec.evaluate(buildEvaluatedInputs(mission.calcSlug, mission.hint.applyInputs));
      expect(evaluateMission(mission, hintOut).solved, `${mission.id} hint should solve`).toBe(true);
    }
  });

  it('validates all 5 Playbooks resolve every step reference', () => {
    expect(LEARN_CATALOG.playbooks).toHaveLength(5);
    const insightSlugs = new Set(LEARN_CATALOG.insights.map((i) => i.calcSlug));
    const missionIds = new Set(LEARN_CATALOG.missions.map((m) => m.id));
    const guessIds = new Set(LEARN_CATALOG.guesses.map((g) => g.id));
    const mythIds = new Set(LEARN_CATALOG.myths.map((m) => m.id));

    for (const pb of LEARN_CATALOG.playbooks) {
      expect(pb.steps).toHaveLength(4);
      expect(pb.cheatSheet.length).toBeGreaterThanOrEqual(3);
      for (const step of pb.steps) {
        if (step.kind === 'insight') expect(insightSlugs.has(step.refId)).toBe(true);
        if (step.kind === 'mission') expect(missionIds.has(step.refId)).toBe(true);
        if (step.kind === 'guess') expect(guessIds.has(step.refId)).toBe(true);
        if (step.kind === 'myth') expect(mythIds.has(step.refId)).toBe(true);
      }
    }
  });
});

describe('learnEngine & localStore progression', () => {
  it('grades guesses accurately into bullseye, close, and surprise buckets', () => {
    const guess = LEARN_CATALOG.guesses[0];
    const exact = gradeGuess(guess, guess.actualValue);
    expect(exact.grade).toBe('bullseye');
    expect(exact.accuracyPct).toBe(100);

    const closeVal = Math.round(guess.actualValue * 1.09);
    const close = gradeGuess(guess, closeVal);
    expect(close.grade).toBe('close');

    const farVal = Math.round(guess.actualValue * 0.25);
    const far = gradeGuess(guess, farVal);
    expect(far.grade).toBe('surprise');
  });

  it('computes XP, ranks, 6 category mastery rings, medals, and playbook completion', () => {
    const progress: LearnProgress = cloneDefaultLearnProgress();
    const emptySummary = computeLearnSummary(LEARN_CATALOG, progress);
    expect(emptySummary.totalXp).toBe(0);
    expect(emptySummary.rank.id).toBe('curious_explorer');
    expect(emptySummary.overallPct).toBe(0);

    // Complete Steady Family playbook (insights: fd, ppf, ssy, scss + myth: myth-ppf-extension)
    progress.completedInsights.push('fd', 'ppf', 'ssy', 'scss');
    progress.answeredMyths['myth-ppf-extension'] = { choiceId: 'b', correct: true };
    progress.completedMissions.push('mission-sip-crore', 'mission-stepup-boost', 'mission-goal-sip', 'mission-spend-invest', 'mission-home-loan');
    progress.completedGuesses['guess-sip-20y'] = { guess: 10000000, accuracyPct: 99, grade: 'bullseye' };

    const steadyPb = LEARN_CATALOG.playbooks.find((p) => p.id === 'steady-family')!;
    const pbProg = getPlaybookProgress(steadyPb, progress);
    expect(pbProg.completed).toBe(4);
    expect(pbProg.done).toBe(true);

    const summary = computeLearnSummary(LEARN_CATALOG, progress);
    expect(summary.totalXp).toBe(4 * 10 + 15 + 5 * 30 + 25); // 230 XP
    expect(summary.rank.id).toBe('compounding_scout');
    expect(summary.playbooksDone).toBe(1);
    expect(summary.medals.find((m) => m.medal.id === 'first-aha')?.unlocked).toBe(true);
    expect(summary.medals.find((m) => m.medal.id === 'mission-ace')?.unlocked).toBe(true);
    expect(summary.medals.find((m) => m.medal.id === 'playbook-finisher')?.unlocked).toBe(true);

    const mastery = computeCategoryMastery(LEARN_CATALOG, progress);
    expect(mastery).toHaveLength(6);
    const inv = mastery.find((m) => m.category === 'investment')!;
    expect(inv.completed).toBeGreaterThan(0);
    expect(inv.pct).toBeGreaterThan(0);

    const spotlight = pickDailySpotlight(LEARN_CATALOG, progress);
    expect(spotlight.id).not.toBe('myth-ppf-extension');
  });

  it('handles malformed localStorage gracefully in loadLearnProgress', () => {
    const store: Record<string, string> = {};
    const mockStorage = {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: (k: string) => {
        delete store[k];
      }
    };
    const origWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = { localStorage: mockStorage };

    try {
      store[LEARN_PROGRESS_KEY] = '{bad json';
      expect(loadLearnProgress()).toEqual(cloneDefaultLearnProgress());

      const valid: LearnProgress = {
        completedInsights: ['sip', 'sip', 'emi'],
        completedMissions: ['mission-sip-crore'],
        answeredMyths: { 'myth-cc-mindue': { choiceId: 'myth', correct: true } },
        completedGuesses: { 'guess-sip-20y': { guess: 10000000, accuracyPct: 99, grade: 'bullseye' } },
        homeStripDismissed: true
      };
      saveLearnProgress(valid);
      const reloaded = loadLearnProgress();
      expect(reloaded.completedInsights).toEqual(['sip', 'emi']);
      expect(reloaded.homeStripDismissed).toBe(true);

      clearLearnProgress();
      expect(loadLearnProgress()).toEqual(cloneDefaultLearnProgress());
    } finally {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  });
});
