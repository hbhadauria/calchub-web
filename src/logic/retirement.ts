import type { InvestmentBreakdown } from './investment';

export interface RetirementResult {
  monthlySipRequired: number;
  corpusNeeded: number;
  futureAnnualExpenses: number;
}

export interface GratuityResult {
  totalGratuity: number;
  taxExempt: number;
  taxable: number;
}

export interface ApyResult {
  monthlyContribution: number;
  totalContribution: number;
  snappedPension: number;
}

export interface FireInput {
  currentAge: number;
  monthlyExpenses: number;
  currentCorpus: number;
  monthlySip: number;
  expectedReturnPct: number;
  inflationPct: number;
  safeWithdrawalRatePct?: number;
  targetRetirementAge?: number;
}

export interface FireResult {
  fireNumber: number;
  yearsToFire: number;
  fireAge: number;
  coastFireNumber: number;
  isCoastFireReached: boolean;
  coastFireGap: number;
  projectedCorpusAtFire: number;
}

const APY_PENSION_SLABS = [1000, 2000, 3000, 4000, 5000] as const;

const APY_CHART: Record<number, readonly [number, number, number, number, number]> = {
  18: [42, 84, 126, 168, 210],
  19: [46, 92, 138, 183, 228],
  20: [50, 100, 150, 198, 248],
  21: [54, 108, 162, 215, 269],
  22: [59, 117, 177, 234, 292],
  23: [64, 127, 192, 254, 318],
  24: [70, 139, 208, 277, 346],
  25: [76, 151, 226, 301, 376],
  26: [82, 164, 246, 327, 409],
  27: [90, 178, 268, 356, 446],
  28: [97, 194, 292, 388, 485],
  29: [106, 212, 318, 423, 529],
  30: [116, 231, 347, 462, 577],
  31: [126, 252, 379, 504, 630],
  32: [138, 276, 414, 551, 689],
  33: [151, 302, 453, 602, 752],
  34: [165, 330, 495, 659, 824],
  35: [181, 362, 543, 722, 902],
  36: [198, 396, 594, 792, 990],
  37: [218, 436, 654, 870, 1087],
  38: [240, 480, 720, 960, 1196],
  39: [264, 528, 792, 1054, 1318],
  40: [291, 582, 873, 1164, 1454]
};

function allFinite(...values: number[]): boolean {
  return values.every((v) => Number.isFinite(v));
}

/**
 * National Pension System (NPS) — matches Android NpsCalculator.kt.
 */
export function calculateNps(
  monthlyContribution: number,
  expectedReturnRate: number,
  currentAge: number,
  retirementAge = 60
): InvestmentBreakdown {
  if (
    !allFinite(monthlyContribution, expectedReturnRate, currentAge, retirementAge) ||
    monthlyContribution <= 0 ||
    retirementAge <= currentAge ||
    expectedReturnRate < 0
  ) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }

  const timePeriodYears = retirementAge - currentAge;
  const n = timePeriodYears * 12;
  const investedAmount = monthlyContribution * n;
  const totalValue =
    expectedReturnRate === 0
      ? investedAmount
      : (() => {
          const i = expectedReturnRate / 12 / 100;
          return monthlyContribution * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
        })();

  return {
    investedAmount,
    estimatedReturns: totalValue - investedAmount,
    totalValue
  };
}

/**
 * Retirement Planner — matches Android RetirementCalculator.kt.
 */
export function calculateRetirement(
  currentAge: number,
  retirementAge: number,
  monthlyExpenses: number,
  inflationRate = 6,
  expectedReturn = 12
): RetirementResult {
  if (
    !allFinite(currentAge, retirementAge, monthlyExpenses, inflationRate, expectedReturn) ||
    retirementAge <= currentAge ||
    monthlyExpenses <= 0 ||
    inflationRate < 0 ||
    expectedReturn < 0
  ) {
    return { monthlySipRequired: 0, corpusNeeded: 0, futureAnnualExpenses: 0 };
  }

  const yearsToRetirement = retirementAge - currentAge;
  const futureMonthlyExpenses = monthlyExpenses * Math.pow(1 + inflationRate / 100, yearsToRetirement);
  const futureAnnualExpenses = futureMonthlyExpenses * 12;
  const corpusNeeded = futureAnnualExpenses * 25;
  const n = yearsToRetirement * 12;
  const monthlySipRequired =
    expectedReturn === 0
      ? corpusNeeded / n
      : (() => {
          const i = expectedReturn / 12 / 100;
          return corpusNeeded / (((Math.pow(1 + i, n) - 1) / i) * (1 + i));
        })();

  return { monthlySipRequired, corpusNeeded, futureAnnualExpenses };
}

/**
 * Gratuity — matches Android GratuityCalculator.kt.
 */
export function calculateGratuity(lastSalary: number, yearsOfService: number): GratuityResult {
  if (!allFinite(lastSalary, yearsOfService) || lastSalary <= 0 || yearsOfService <= 0) {
    return { totalGratuity: 0, taxExempt: 0, taxable: 0 };
  }
  const totalGratuity = (lastSalary * yearsOfService * 15) / 26;
  const taxFreeLimit = 2_000_000;
  return {
    totalGratuity,
    taxExempt: Math.min(taxFreeLimit, totalGratuity),
    taxable: Math.max(0, totalGratuity - taxFreeLimit)
  };
}

/**
 * Atal Pension Yojana (APY) — matches Android ApyCalculator.kt.
 */
export function calculateApy(currentAge: number, pensionAmount = 5000): ApyResult {
  if (
    !allFinite(currentAge, pensionAmount) ||
    currentAge <= 0 ||
    currentAge >= 60 ||
    pensionAmount <= 0
  ) {
    return { monthlyContribution: 0, totalContribution: 0, snappedPension: 0 };
  }

  const age = Math.min(40, Math.max(18, Math.round(currentAge)));
  let bestIdx = 4;
  let bestDiff = Infinity;
  APY_PENSION_SLABS.forEach((slab, idx) => {
    const diff = Math.abs(slab - pensionAmount);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = idx;
    }
  });

  const snappedPension = APY_PENSION_SLABS[bestIdx];
  const monthlyContribution = APY_CHART[age][bestIdx];
  const yearsToRetirement = Math.max(0, 60 - age);
  return {
    monthlyContribution,
    totalContribution: monthlyContribution * 12 * yearsToRetirement,
    snappedPension
  };
}

/**
 * FIRE & Coast-FIRE — matches Android FireCalculator.kt.
 */
export function calculateFire(input: FireInput): FireResult {
  const {
    currentAge,
    monthlyExpenses,
    currentCorpus,
    monthlySip,
    expectedReturnPct,
    inflationPct,
    safeWithdrawalRatePct = 4,
    targetRetirementAge = 60
  } = input;

  const safeAge = Math.min(80, Math.max(18, Math.round(currentAge)));
  if (
    !allFinite(
      currentAge,
      monthlyExpenses,
      currentCorpus,
      monthlySip,
      expectedReturnPct,
      inflationPct,
      safeWithdrawalRatePct,
      targetRetirementAge
    ) ||
    monthlyExpenses <= 0 ||
    safeWithdrawalRatePct <= 0 ||
    expectedReturnPct < 0 ||
    inflationPct < 0
  ) {
    return {
      fireNumber: 0,
      yearsToFire: 0,
      fireAge: safeAge,
      coastFireNumber: 0,
      isCoastFireReached: false,
      coastFireGap: 0,
      projectedCorpusAtFire: 0
    };
  }

  const safeCorpus = Math.max(0, currentCorpus);
  const safeSip = Math.max(0, monthlySip);
  const safeTargetAge = Math.max(safeAge + 1, Math.round(targetRetirementAge));

  const realAnnualRate = (1 + expectedReturnPct / 100) / (1 + inflationPct / 100) - 1;
  const fireNumber = (monthlyExpenses * 12) / (safeWithdrawalRatePct / 100);
  const yearsToCoast = Math.max(1, safeTargetAge - safeAge);
  const coastFireNumber =
    realAnnualRate > 0 ? fireNumber / Math.pow(1 + realAnnualRate, yearsToCoast) : fireNumber;

  const isCoastFireReached = safeCorpus >= coastFireNumber;
  const coastFireGap = Math.max(0, coastFireNumber - safeCorpus);

  if (safeCorpus >= fireNumber) {
    return {
      fireNumber,
      yearsToFire: 0,
      fireAge: safeAge,
      coastFireNumber,
      isCoastFireReached,
      coastFireGap,
      projectedCorpusAtFire: safeCorpus
    };
  }

  const realMonthlyRate = 1 + realAnnualRate > 0 ? Math.pow(1 + realAnnualRate, 1 / 12) - 1 : 0;
  let corpus = safeCorpus;
  const MAX_YEARS = 60;
  let monthsNeeded = MAX_YEARS * 12;

  for (let month = 1; month <= MAX_YEARS * 12; month++) {
    corpus = Math.max(0, corpus * (1 + realMonthlyRate) + safeSip);
    if (corpus >= fireNumber) {
      monthsNeeded = month;
      break;
    }
  }

  const yearsToFire = Math.min(MAX_YEARS, Math.max(0, Math.ceil(monthsNeeded / 12)));
  return {
    fireNumber,
    yearsToFire,
    fireAge: safeAge + yearsToFire,
    coastFireNumber,
    isCoastFireReached,
    coastFireGap,
    projectedCorpusAtFire: corpus
  };
}
