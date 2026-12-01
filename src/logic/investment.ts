export interface InvestmentBreakdown {
  investedAmount: number;
  estimatedReturns: number;
  totalValue: number;
}

export interface StepUpProjection extends InvestmentBreakdown {
  yearlyPoints: { year: number; invested: number; total: number }[];
  finalMonthlySip: number;
}

export interface SwpResult {
  initialInvestment: number;
  totalWithdrawn: number;
  finalBalance: number;
  yearlyPoints: { year: number; withdrawn: number; balance: number }[];
}

export interface GoalSipResult {
  requiredMonthlySip: number;
  inflationAdjustedTarget: number;
  totalInvested: number;
  wealthGain: number;
}

export interface SpendVsInvestResult {
  totalSpent: number;
  futureValueIfInvested: number;
  opportunityCostGain: number;
  inflationAdjustedValue: number;
}

function allFinite(...values: number[]): boolean {
  return values.every((v) => Number.isFinite(v));
}

/**
 * Systematic Investment Plan (SIP) — matches Android SipCalculator.kt.
 */
export function calculateSip(
  monthlyInvestment: number,
  expectedReturnRate: number,
  timePeriodYears: number
): InvestmentBreakdown {
  if (
    !allFinite(monthlyInvestment, expectedReturnRate, timePeriodYears) ||
    monthlyInvestment <= 0 ||
    timePeriodYears <= 0 ||
    expectedReturnRate < 0
  ) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }

  const n = timePeriodYears * 12;
  const investedAmount = monthlyInvestment * n;
  const totalValue =
    expectedReturnRate === 0
      ? investedAmount
      : (() => {
          const i = expectedReturnRate / 12 / 100;
          return monthlyInvestment * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
        })();

  return {
    investedAmount,
    estimatedReturns: totalValue - investedAmount,
    totalValue
  };
}

/**
 * Step-Up SIP with annual contribution increase — matches Android StepUpSipCalculator.kt.
 */
export function calculateStepUpSip(
  initialMonthly: number,
  annualStepUpPct: number,
  annualReturnPct: number,
  years: number
): StepUpProjection {
  const wholeYears = Math.floor(years);
  if (
    !allFinite(initialMonthly, annualStepUpPct, annualReturnPct, years) ||
    initialMonthly <= 0 ||
    wholeYears <= 0
  ) {
    return {
      investedAmount: 0,
      estimatedReturns: 0,
      totalValue: 0,
      yearlyPoints: [{ year: 0, invested: 0, total: 0 }],
      finalMonthlySip: 0
    };
  }

  const monthlyRate = Math.max(0, annualReturnPct / 12 / 100);
  const stepUpMultiplier = 1 + Math.max(0, annualStepUpPct) / 100;
  let currentMonthly = initialMonthly;
  let totalInvested = 0;
  let corpus = 0;
  const yearlyPoints: { year: number; invested: number; total: number }[] = [
    { year: 0, invested: 0, total: 0 }
  ];

  for (let yr = 1; yr <= wholeYears; yr++) {
    for (let m = 1; m <= 12; m++) {
      totalInvested += currentMonthly;
      corpus = (corpus + currentMonthly) * (1 + monthlyRate);
    }
    yearlyPoints.push({ year: yr, invested: totalInvested, total: corpus });
    if (yr < wholeYears) {
      currentMonthly *= stepUpMultiplier;
    }
  }

  const gain = Math.max(0, corpus - totalInvested);
  return {
    investedAmount: totalInvested,
    estimatedReturns: gain,
    totalValue: corpus,
    yearlyPoints,
    finalMonthlySip: currentMonthly
  };
}

/**
 * Lumpsum / Mutual Fund returns — matches Android LumpsumCalculator.kt.
 */
export function calculateLumpsum(
  totalInvestment: number,
  expectedReturnRate: number,
  timePeriodYears: number
): InvestmentBreakdown {
  if (
    !allFinite(totalInvestment, expectedReturnRate, timePeriodYears) ||
    totalInvestment <= 0 ||
    expectedReturnRate < 0 ||
    timePeriodYears < 0
  ) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }

  const totalValue = totalInvestment * Math.pow(1 + expectedReturnRate / 100, timePeriodYears);
  return {
    investedAmount: totalInvestment,
    estimatedReturns: totalValue - totalInvestment,
    totalValue
  };
}

/**
 * Mutual Fund Returns (Absolute & CAGR breakdown) — matches MfReturnsCalculatorScreen + Lumpsum.
 */
export function calculateMfReturns(
  totalInvestment: number,
  expectedReturnRate: number,
  timePeriodYears: number
): InvestmentBreakdown & { absoluteReturnPct: number } {
  const base = calculateLumpsum(totalInvestment, expectedReturnRate, timePeriodYears);
  const absoluteReturnPct =
    base.investedAmount > 0 ? (base.estimatedReturns / base.investedAmount) * 100 : 0;
  return { ...base, absoluteReturnPct };
}

/**
 * Fixed Deposit (FD) — matches Android FdCalculator.kt.
 */
export function calculateFd(
  totalInvestment: number,
  rateOfInterest: number,
  timePeriodYears: number,
  compoundingFrequency = 4
): InvestmentBreakdown {
  if (
    !allFinite(totalInvestment, rateOfInterest, timePeriodYears, compoundingFrequency) ||
    totalInvestment <= 0 ||
    rateOfInterest < 0 ||
    timePeriodYears < 0
  ) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }

  const r = rateOfInterest / 100;
  const n = Math.max(1, Math.floor(compoundingFrequency));
  const totalValue = totalInvestment * Math.pow(1 + r / n, n * timePeriodYears);

  return {
    investedAmount: totalInvestment,
    estimatedReturns: totalValue - totalInvestment,
    totalValue
  };
}

/**
 * Public Provident Fund (PPF) — matches Android PpfCalculator.kt.
 */
export function calculatePpf(
  yearlyInvestment: number,
  interestRate: number,
  timePeriodYears = 15
): InvestmentBreakdown {
  if (
    !allFinite(yearlyInvestment, interestRate, timePeriodYears) ||
    yearlyInvestment <= 0 ||
    timePeriodYears <= 0 ||
    interestRate < 0
  ) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }

  const n = timePeriodYears;
  const investedAmount = yearlyInvestment * n;
  const totalValue =
    interestRate === 0
      ? investedAmount
      : (() => {
          const i = interestRate / 100;
          return yearlyInvestment * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
        })();

  return {
    investedAmount,
    estimatedReturns: totalValue - investedAmount,
    totalValue
  };
}

/**
 * Recurring Deposit (RD) — matches Android RdCalculator.kt (quarterly compounded monthly RD).
 */
export function calculateRd(
  monthlyDeposit: number,
  interestRate: number,
  timePeriodYears: number
): InvestmentBreakdown {
  if (
    !allFinite(monthlyDeposit, interestRate, timePeriodYears) ||
    monthlyDeposit <= 0 ||
    timePeriodYears <= 0 ||
    interestRate < 0
  ) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }

  const months = Math.max(0, Math.round(timePeriodYears * 12));
  if (months === 0) return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };

  const investedAmount = monthlyDeposit * months;
  let totalValue = investedAmount;
  if (interestRate > 0) {
    const r = interestRate / 100;
    totalValue = 0;
    for (let k = 1; k <= months; k++) {
      totalValue += monthlyDeposit * Math.pow(1 + r / 4, (4 * k) / 12);
    }
  }

  return {
    investedAmount,
    estimatedReturns: totalValue - investedAmount,
    totalValue
  };
}

/**
 * Sukanya Samriddhi Yojana (SSY) — matches Android SsyCalculator.kt.
 */
export function calculateSsy(
  yearlyDeposit: number,
  interestRate = 8.2,
  timePeriodYears = 21
): InvestmentBreakdown {
  if (
    !allFinite(yearlyDeposit, interestRate, timePeriodYears) ||
    yearlyDeposit <= 0 ||
    timePeriodYears <= 0 ||
    interestRate < 0
  ) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }

  const depositYears = Math.min(timePeriodYears, 15);
  const extraYears = Math.max(0, timePeriodYears - depositYears);
  const investedAmount = yearlyDeposit * depositYears;

  let totalValue = investedAmount;
  if (interestRate > 0) {
    const i = interestRate / 100;
    const afterDeposits = yearlyDeposit * ((Math.pow(1 + i, depositYears) - 1) / i) * (1 + i);
    totalValue = afterDeposits * Math.pow(1 + i, extraYears);
  }

  return {
    investedAmount,
    estimatedReturns: totalValue - investedAmount,
    totalValue
  };
}

/**
 * Employee Provident Fund (EPF) — matches Android EpfCalculator.kt.
 */
export function calculateEpf(
  monthlyContribution: number,
  interestRate = 8.25,
  timePeriodYears: number
): InvestmentBreakdown {
  if (
    !allFinite(monthlyContribution, interestRate, timePeriodYears) ||
    monthlyContribution <= 0 ||
    timePeriodYears <= 0 ||
    interestRate < 0
  ) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }

  const totalMonths = Math.max(0, Math.round(timePeriodYears * 12));
  if (totalMonths === 0) return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };

  const investedAmount = monthlyContribution * totalMonths;
  if (interestRate === 0) {
    return { investedAmount, estimatedReturns: 0, totalValue: investedAmount };
  }

  const monthlyRate = interestRate / 100 / 12;
  let balance = 0;
  let accruedYearInterest = 0;

  for (let m = 1; m <= totalMonths; m++) {
    balance += monthlyContribution;
    accruedYearInterest += balance * monthlyRate;
    if (m % 12 === 0) {
      balance += accruedYearInterest;
      accruedYearInterest = 0;
    }
  }
  balance += accruedYearInterest;

  return {
    investedAmount,
    estimatedReturns: balance - investedAmount,
    totalValue: balance
  };
}

/**
 * National Savings Certificate (NSC) — matches Android NscCalculator.kt (5-year lock).
 */
export function calculateNsc(investment: number, interestRate = 7.7): InvestmentBreakdown {
  if (!allFinite(investment, interestRate) || investment <= 0 || interestRate < 0) {
    return { investedAmount: 0, estimatedReturns: 0, totalValue: 0 };
  }
  const totalValue = investment * Math.pow(1 + interestRate / 100, 5);
  return {
    investedAmount: investment,
    estimatedReturns: totalValue - investment,
    totalValue
  };
}

/**
 * Systematic Withdrawal Plan (SWP) — matches Android SwpCalculator.kt.
 */
export function calculateSwp(
  totalInvestment: number,
  withdrawalPerMonth: number,
  expectedReturnRate: number,
  timePeriodYears: number
): SwpResult {
  const safeInvestment = Number.isFinite(totalInvestment) ? Math.max(0, totalInvestment) : 0;
  if (
    safeInvestment <= 0 ||
    !allFinite(withdrawalPerMonth, expectedReturnRate, timePeriodYears) ||
    timePeriodYears <= 0 ||
    withdrawalPerMonth < 0 ||
    expectedReturnRate < 0
  ) {
    return {
      initialInvestment: safeInvestment,
      totalWithdrawn: 0,
      finalBalance: safeInvestment,
      yearlyPoints: [{ year: 0, withdrawn: 0, balance: safeInvestment }]
    };
  }

  const r = expectedReturnRate / 12 / 100;
  const months = Math.max(0, Math.round(timePeriodYears * 12));
  let balance = safeInvestment;
  let totalWithdrawn = 0;
  const yearlyPoints: { year: number; withdrawn: number; balance: number }[] = [
    { year: 0, withdrawn: 0, balance: safeInvestment }
  ];

  for (let month = 1; month <= months; month++) {
    if (balance > 0) {
      balance *= 1 + r;
      const actualWithdrawal = Math.min(withdrawalPerMonth, balance);
      balance -= actualWithdrawal;
      totalWithdrawn += actualWithdrawal;
    }
    if (month % 12 === 0 || month === months) {
      yearlyPoints.push({
        year: Math.ceil(month / 12),
        withdrawn: totalWithdrawn,
        balance: Math.max(0, balance)
      });
    }
  }

  return {
    initialInvestment: safeInvestment,
    totalWithdrawn,
    finalBalance: Math.max(0, balance),
    yearlyPoints
  };
}

/**
 * Goal-Based SIP — matches Android GoalSipCalculator.kt.
 */
export function calculateGoalSip(
  targetCorpus: number,
  expectedReturnRate: number,
  timePeriodYears: number,
  inflationRate = 0
): GoalSipResult {
  if (
    !allFinite(targetCorpus, expectedReturnRate, timePeriodYears, inflationRate) ||
    targetCorpus <= 0 ||
    timePeriodYears <= 0 ||
    expectedReturnRate < 0 ||
    inflationRate < 0
  ) {
    return {
      requiredMonthlySip: 0,
      inflationAdjustedTarget: 0,
      totalInvested: 0,
      wealthGain: 0
    };
  }

  const adjustedTarget =
    inflationRate > 0
      ? targetCorpus * Math.pow(1 + inflationRate / 100, timePeriodYears)
      : targetCorpus;

  const n = timePeriodYears * 12;
  const requiredMonthlySip =
    expectedReturnRate === 0
      ? adjustedTarget / n
      : (() => {
          const i = expectedReturnRate / 12 / 100;
          return adjustedTarget / (((Math.pow(1 + i, n) - 1) / i) * (1 + i));
        })();

  const totalInvested = requiredMonthlySip * n;
  const wealthGain = Math.max(0, adjustedTarget - totalInvested);

  return {
    requiredMonthlySip,
    inflationAdjustedTarget: adjustedTarget,
    totalInvested,
    wealthGain
  };
}

/**
 * Spend vs. Invest opportunity cost — matches Android SpendVsInvestCalculator.kt.
 */
export function calculateSpendVsInvest(
  monthlySpend: number,
  expectedReturnPct: number,
  years: number,
  inflationPct = 0
): SpendVsInvestResult {
  if (
    !allFinite(monthlySpend, expectedReturnPct, years, inflationPct) ||
    monthlySpend <= 0 ||
    years <= 0 ||
    expectedReturnPct < 0 ||
    inflationPct < 0
  ) {
    return {
      totalSpent: 0,
      futureValueIfInvested: 0,
      opportunityCostGain: 0,
      inflationAdjustedValue: 0
    };
  }

  const sip = calculateSip(monthlySpend, expectedReturnPct, years);
  const inflationAdjustedValue =
    inflationPct > 0
      ? sip.totalValue / Math.pow(1 + inflationPct / 100, years)
      : sip.totalValue;

  return {
    totalSpent: sip.investedAmount,
    futureValueIfInvested: sip.totalValue,
    opportunityCostGain: sip.estimatedReturns,
    inflationAdjustedValue
  };
}
