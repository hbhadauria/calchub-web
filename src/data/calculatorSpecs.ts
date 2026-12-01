import {
  calculateApy,
  calculateBrokerage,
  calculateBuyVsRent,
  calculateCagr,
  calculateCapitalGains,
  calculateCompoundInterest,
  calculateCreditCardPayoff,
  calculateEmi,
  calculateEpf,
  calculateFd,
  calculateFire,
  calculateFlatVsReducing,
  calculateFreelanceTax,
  calculateGoalSip,
  calculateGratuity,
  calculateGst,
  calculateHra,
  calculateIncomeTaxNewFy26,
  calculateIncomeTaxOld,
  calculateInflation,
  calculateLoanPrepayment,
  calculateLumpsum,
  calculateMargin,
  calculateMfReturns,
  calculateNps,
  calculateNsc,
  calculatePostOfficeMis,
  calculatePpf,
  calculateRd,
  calculateRetirement,
  calculateSalaryFromCtc,
  calculateScss,
  calculateSimpleInterest,
  calculateSip,
  calculateSpendVsInvest,
  calculateSsy,
  calculateStepUpSip,
  calculateStockAverage,
  calculateSwp,
  calculateTds,
  calculateXirr,
  computeAmortizationSchedule
} from '../logic/calculators';
import type {
  GrowthSeriesPoint,
  SecondaryChartData,
  StackedBarPoint
} from '../ui/charts';

export type { SecondaryChartData };

export interface FieldConfig {
  key: string;
  label: string;
  type?: 'number' | 'toggle' | 'select';
  min?: number;
  max?: number;
  step?: number;
  defaultValue: number;
  presets?: { label: string; value: number }[];
  options?: { label: string; value: number }[];
  toggleLabels?: [string, string];
}

export interface EvaluatedCalculator {
  primaryLabel: string;
  primaryNumeric: number;
  primaryFormatted: string;
  kpis: { label: string; value: string; gain?: boolean }[];
  donut: {
    primaryLabel: string;
    primaryValue: number;
    secondaryLabel: string;
    secondaryValue: number;
    centerLabel: string;
  };
  secondaryChart: SecondaryChartData;
  milestoneTable?: { headers: string[]; rows: string[][] };
}

export interface CalculatorSpec {
  primaryUnit: 'currency' | 'percent' | 'number' | 'months';
  fields: FieldConfig[];
  evaluate: (values: Record<string, number>) => EvaluatedCalculator;
}

const currencyFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
});

export function fmtCurrency(value: number): string {
  return currencyFmt.format(Number.isFinite(value) ? value : 0);
}

export function fmtPct(value: number): string {
  return `${(Number.isFinite(value) ? value : 0).toFixed(2)}%`;
}

export function fmtCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e7) return `₹${(value / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(value / 1e5).toFixed(2)} L`;
  return fmtCurrency(value);
}

function sampleYears(totalYears: number): number[] {
  const maxY = Math.max(1, Math.round(totalYears));
  const set = new Set<number>([1]);
  const step = Math.max(1, Math.floor(maxY / 5));
  for (let y = step; y < maxY; y += step) set.add(y);
  set.add(maxY);
  return [...set].sort((a, b) => a - b);
}

function buildGrowthSpec(
  yearsKey: string,
  computeAtYear: (v: Record<string, number>, yr: number) => { invested: number; total: number; returns: number },
  chartTitle: string,
  baseLabel = 'Invested',
  totalLabel = 'Total Value'
) {
  return (v: Record<string, number>): Pick<EvaluatedCalculator, 'secondaryChart' | 'milestoneTable'> => {
    const yrs = Math.max(1, Math.min(40, Math.round(v[yearsKey] || 1)));
    const points: GrowthSeriesPoint[] = [{ label: 'Y0', base: 0, total: 0 }];
    for (let y = 1; y <= yrs; y++) {
      const r = computeAtYear(v, y);
      points.push({ label: `Y${y}`, base: r.invested, total: r.total });
    }
    const rows = sampleYears(yrs).map((y) => {
      const r = computeAtYear(v, y);
      return [`Year ${y}`, fmtCompact(r.invested), fmtCompact(r.returns), fmtCompact(r.total)];
    });
    return {
      secondaryChart: {
        kind: 'growthArea',
        title: chartTitle,
        baseLabel,
        totalLabel,
        points
      },
      milestoneTable: {
        headers: ['Year', baseLabel, 'Returns', totalLabel],
        rows
      }
    };
  };
}

function makeEmiSpec(defaults: { loan: number; rate: number; years: number; maxLoan: number }): CalculatorSpec {
  return {
    primaryUnit: 'currency',
    fields: [
      {
        key: 'principal',
        label: 'Loan Amount (₹)',
        min: 50000,
        max: defaults.maxLoan,
        step: 50000,
        defaultValue: defaults.loan,
        presets: [
          { label: '₹5L', value: 500000 },
          { label: '₹25L', value: 2500000 },
          { label: '₹50L', value: 5000000 }
        ]
      },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 1, max: 24, step: 0.25, defaultValue: defaults.rate },
      { key: 'years', label: 'Tenure (Years)', min: 1, max: 30, step: 1, defaultValue: defaults.years }
    ],
    evaluate: (v) => {
      const res = calculateEmi(v.principal, v.rate, v.years);
      const schedule = computeAmortizationSchedule(v.principal, v.rate, v.years);
      const intPct = res.totalPayable > 0 ? Math.round((res.totalInterest / res.totalPayable) * 100) : 0;
      const bars: StackedBarPoint[] = schedule.map((s) => ({
        label: `Y${s.year}`,
        primary: s.principalPaid,
        secondary: s.interestPaid
      }));
      const milestoneRows = sampleYears(Math.max(1, schedule.length)).map((y) => {
        const row = schedule[y - 1];
        return row
          ? [`Year ${y}`, fmtCompact(row.principalPaid), fmtCompact(row.interestPaid), fmtCompact(row.remainingBalance)]
          : [`Year ${y}`, '₹0', '₹0', '₹0'];
      });

      return {
        primaryLabel: 'Monthly EMI',
        primaryNumeric: res.monthlyEmi,
        primaryFormatted: fmtCurrency(res.monthlyEmi),
        kpis: [
          { label: 'Principal', value: fmtCurrency(v.principal) },
          { label: 'Total Interest', value: fmtCurrency(res.totalInterest) },
          { label: 'Total Payable', value: fmtCurrency(res.totalPayable) }
        ],
        donut: {
          primaryLabel: 'Principal',
          primaryValue: v.principal,
          secondaryLabel: 'Interest',
          secondaryValue: res.totalInterest,
          centerLabel: `${intPct}% int.`
        },
        secondaryChart: {
          kind: 'stackedBar',
          title: 'Yearly Principal vs. Interest Schedule',
          primaryLabel: 'Principal',
          secondaryLabel: 'Interest',
          bars
        },
        milestoneTable: {
          headers: ['Year', 'Principal Paid', 'Interest Paid', 'Balance'],
          rows: milestoneRows
        }
      };
    }
  };
}

export const CALCULATOR_SPECS: Record<string, CalculatorSpec> = {
  // ======================= INVESTMENT (13) =======================
  sip: {
    primaryUnit: 'currency',
    fields: [
      {
        key: 'monthly',
        label: 'Monthly Investment (₹)',
        min: 500,
        max: 200000,
        step: 500,
        defaultValue: 10000,
        presets: [
          { label: '₹5k', value: 5000 },
          { label: '₹10k', value: 10000 },
          { label: '₹25k', value: 25000 },
          { label: '₹50k', value: 50000 }
        ]
      },
      {
        key: 'rate',
        label: 'Expected Return (% p.a.)',
        min: 1,
        max: 30,
        step: 0.5,
        defaultValue: 12,
        presets: [
          { label: '8%', value: 8 },
          { label: '12%', value: 12 },
          { label: '15%', value: 15 }
        ]
      },
      { key: 'years', label: 'Time Period (Years)', min: 1, max: 40, step: 1, defaultValue: 10 }
    ],
    evaluate: (v) => {
      const res = calculateSip(v.monthly, v.rate, v.years);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateSip(vals.monthly, vals.rate, y);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'SIP Corpus Growth Curve'
      )(v);
      return {
        primaryLabel: 'Projected Maturity Corpus',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Invested Amount', value: fmtCurrency(res.investedAmount) },
          { label: 'Estimated Returns', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Invested',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Returns',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% gain`
        },
        ...growth
      };
    }
  },

  'step-up-sip': {
    primaryUnit: 'currency',
    fields: [
      { key: 'monthly', label: 'Starting Monthly SIP (₹)', min: 500, max: 200000, step: 500, defaultValue: 10000 },
      { key: 'stepUp', label: 'Annual Step-Up (%)', min: 0, max: 30, step: 1, defaultValue: 10 },
      { key: 'rate', label: 'Expected Return (% p.a.)', min: 1, max: 30, step: 0.5, defaultValue: 12 },
      { key: 'years', label: 'Time Period (Years)', min: 1, max: 40, step: 1, defaultValue: 15 }
    ],
    evaluate: (v) => {
      const res = calculateStepUpSip(v.monthly, v.stepUp, v.rate, v.years);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const points: GrowthSeriesPoint[] = res.yearlyPoints.map((pt) => ({
        label: `Y${pt.year}`,
        base: pt.invested,
        total: pt.total
      }));
      const rows = sampleYears(Math.max(1, v.years)).map((y) => {
        const pt = res.yearlyPoints[y] ?? res.yearlyPoints[res.yearlyPoints.length - 1];
        return [`Year ${y}`, fmtCompact(pt.invested), fmtCompact(pt.total - pt.invested), fmtCompact(pt.total)];
      });
      return {
        primaryLabel: 'Step-Up Maturity Corpus',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Total Invested', value: fmtCurrency(res.investedAmount) },
          { label: 'Wealth Gain', value: fmtCurrency(res.estimatedReturns), gain: true },
          { label: 'Final Monthly SIP', value: fmtCurrency(res.finalMonthlySip) }
        ],
        donut: {
          primaryLabel: 'Invested',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Returns',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% gain`
        },
        secondaryChart: {
          kind: 'growthArea',
          title: 'Step-Up SIP Growth Trajectory',
          baseLabel: 'Invested',
          totalLabel: 'Corpus',
          points
        },
        milestoneTable: {
          headers: ['Year', 'Invested', 'Gain', 'Corpus'],
          rows
        }
      };
    }
  },

  lumpsum: {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'Total Investment (₹)', min: 5000, max: 5000000, step: 5000, defaultValue: 100000 },
      { key: 'rate', label: 'Expected Return (% p.a.)', min: 1, max: 30, step: 0.5, defaultValue: 12 },
      { key: 'years', label: 'Time Period (Years)', min: 1, max: 40, step: 1, defaultValue: 10 }
    ],
    evaluate: (v) => {
      const res = calculateLumpsum(v.principal, v.rate, v.years);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateLumpsum(vals.principal, vals.rate, y);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'Lumpsum Compounding Curve'
      )(v);
      return {
        primaryLabel: 'Total Value',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Invested Amount', value: fmtCurrency(res.investedAmount) },
          { label: 'Estimated Returns', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Invested',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Returns',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% gain`
        },
        ...growth
      };
    }
  },

  fd: {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'Deposit Amount (₹)', min: 5000, max: 5000000, step: 5000, defaultValue: 100000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 1, max: 15, step: 0.1, defaultValue: 7 },
      { key: 'years', label: 'Tenure (Years)', min: 1, max: 20, step: 1, defaultValue: 5 },
      {
        key: 'freq',
        label: 'Compounding',
        type: 'select',
        defaultValue: 4,
        options: [
          { label: 'Quarterly (4x/yr)', value: 4 },
          { label: 'Half-Yearly (2x/yr)', value: 2 },
          { label: 'Annually (1x/yr)', value: 1 },
          { label: 'Monthly (12x/yr)', value: 12 }
        ]
      }
    ],
    evaluate: (v) => {
      const res = calculateFd(v.principal, v.rate, v.years, v.freq);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateFd(vals.principal, vals.rate, y, vals.freq);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'Fixed Deposit Maturity Curve',
        'Principal',
        'Maturity'
      )(v);
      return {
        primaryLabel: 'Maturity Amount',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Principal', value: fmtCurrency(res.investedAmount) },
          { label: 'Interest Earned', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Principal',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Interest',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% int.`
        },
        ...growth
      };
    }
  },

  ppf: {
    primaryUnit: 'currency',
    fields: [
      { key: 'yearly', label: 'Yearly Investment (₹)', min: 500, max: 150000, step: 5000, defaultValue: 150000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 5, max: 12, step: 0.1, defaultValue: 7.1 },
      { key: 'years', label: 'Duration (Years)', min: 15, max: 35, step: 5, defaultValue: 15 }
    ],
    evaluate: (v) => {
      const res = calculatePpf(v.yearly, v.rate, v.years);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculatePpf(vals.yearly, vals.rate, y);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'PPF Tax-Free Corpus Growth'
      )(v);
      return {
        primaryLabel: 'PPF Maturity Value',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Total Invested', value: fmtCurrency(res.investedAmount) },
          { label: 'Tax-Free Interest', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Invested',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Interest',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% int.`
        },
        ...growth
      };
    }
  },

  rd: {
    primaryUnit: 'currency',
    fields: [
      { key: 'monthly', label: 'Monthly Deposit (₹)', min: 500, max: 100000, step: 500, defaultValue: 10000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 1, max: 15, step: 0.1, defaultValue: 7 },
      { key: 'years', label: 'Tenure (Years)', min: 1, max: 10, step: 1, defaultValue: 5 }
    ],
    evaluate: (v) => {
      const res = calculateRd(v.monthly, v.rate, v.years);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateRd(vals.monthly, vals.rate, y);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'Recurring Deposit Growth'
      )(v);
      return {
        primaryLabel: 'RD Maturity Value',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Total Deposited', value: fmtCurrency(res.investedAmount) },
          { label: 'Interest Earned', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Deposited',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Interest',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% int.`
        },
        ...growth
      };
    }
  },

  ssy: {
    primaryUnit: 'currency',
    fields: [
      { key: 'yearly', label: 'Yearly Deposit (₹)', min: 1000, max: 150000, step: 5000, defaultValue: 150000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 6, max: 11, step: 0.1, defaultValue: 8.2 },
      { key: 'years', label: 'Maturity Horizon (Years)', min: 15, max: 21, step: 1, defaultValue: 21 }
    ],
    evaluate: (v) => {
      const res = calculateSsy(v.yearly, v.rate, v.years);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateSsy(vals.yearly, vals.rate, y);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'SSY 15-Year Deposit · 21-Year Maturity'
      )(v);
      return {
        primaryLabel: 'SSY Maturity Corpus',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Total Deposited (15y)', value: fmtCurrency(res.investedAmount) },
          { label: 'Interest Earned', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Deposited',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Interest',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% int.`
        },
        ...growth
      };
    }
  },

  epf: {
    primaryUnit: 'currency',
    fields: [
      { key: 'monthly', label: 'Monthly Contribution (₹)', min: 1000, max: 100000, step: 500, defaultValue: 15000 },
      { key: 'rate', label: 'EPF Interest Rate (% p.a.)', min: 6, max: 11, step: 0.05, defaultValue: 8.25 },
      { key: 'years', label: 'Service Tenure (Years)', min: 1, max: 40, step: 1, defaultValue: 20 }
    ],
    evaluate: (v) => {
      const res = calculateEpf(v.monthly, v.rate, v.years);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateEpf(vals.monthly, vals.rate, y);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'EPF Corpus Compounding'
      )(v);
      return {
        primaryLabel: 'EPF Maturity Corpus',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Total Contribution', value: fmtCurrency(res.investedAmount) },
          { label: 'Interest Earned', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Contribution',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Interest',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% int.`
        },
        ...growth
      };
    }
  },

  nsc: {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'NSC Investment (₹)', min: 1000, max: 2000000, step: 5000, defaultValue: 100000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 5, max: 11, step: 0.1, defaultValue: 7.7 }
    ],
    evaluate: (v) => {
      const res = calculateNsc(v.principal, v.rate);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const points: GrowthSeriesPoint[] = [{ label: 'Y0', base: v.principal, total: v.principal }];
      for (let y = 1; y <= 5; y++) {
        const val = v.principal * Math.pow(1 + v.rate / 100, y);
        points.push({ label: `Y${y}`, base: v.principal, total: val });
      }
      return {
        primaryLabel: '5-Year NSC Maturity',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Principal', value: fmtCurrency(res.investedAmount) },
          { label: 'Interest Earned', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Principal',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Interest',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% int.`
        },
        secondaryChart: {
          kind: 'growthArea',
          title: '5-Year NSC Growth',
          baseLabel: 'Principal',
          totalLabel: 'Maturity',
          points
        }
      };
    }
  },

  swp: {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'Initial Corpus (₹)', min: 100000, max: 20000000, step: 100000, defaultValue: 2000000 },
      { key: 'withdrawal', label: 'Monthly Withdrawal (₹)', min: 1000, max: 200000, step: 1000, defaultValue: 15000 },
      { key: 'rate', label: 'Expected Return (% p.a.)', min: 1, max: 20, step: 0.5, defaultValue: 8 },
      { key: 'years', label: 'Duration (Years)', min: 1, max: 35, step: 1, defaultValue: 10 }
    ],
    evaluate: (v) => {
      const res = calculateSwp(v.principal, v.withdrawal, v.rate, v.years);
      const totalOut = res.totalWithdrawn + res.finalBalance;
      const withdrawnPct = totalOut > 0 ? Math.round((res.totalWithdrawn / totalOut) * 100) : 0;
      const points: GrowthSeriesPoint[] = res.yearlyPoints.map((pt) => ({
        label: `Y${pt.year}`,
        base: pt.withdrawn,
        total: pt.balance
      }));
      return {
        primaryLabel: 'Remaining Final Balance',
        primaryNumeric: res.finalBalance,
        primaryFormatted: fmtCurrency(res.finalBalance),
        kpis: [
          { label: 'Initial Corpus', value: fmtCurrency(res.initialInvestment) },
          { label: 'Total Withdrawn', value: fmtCurrency(res.totalWithdrawn), gain: true }
        ],
        donut: {
          primaryLabel: 'Final Balance',
          primaryValue: res.finalBalance,
          secondaryLabel: 'Withdrawn',
          secondaryValue: res.totalWithdrawn,
          centerLabel: `${withdrawnPct}% paid`
        },
        secondaryChart: {
          kind: 'growthArea',
          title: 'Remaining Corpus vs. Cumulative Payout',
          baseLabel: 'Withdrawn',
          totalLabel: 'Balance',
          points
        }
      };
    }
  },

  'mf-returns': {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'Invested Amount (₹)', min: 5000, max: 5000000, step: 5000, defaultValue: 100000 },
      { key: 'rate', label: 'Expected CAGR (% p.a.)', min: 1, max: 35, step: 0.2, defaultValue: 14.8 },
      { key: 'years', label: 'Holding Period (Years)', min: 1, max: 35, step: 1, defaultValue: 5 }
    ],
    evaluate: (v) => {
      const res = calculateMfReturns(v.principal, v.rate, v.years);
      const gainPct = res.totalValue > 0 ? Math.round((res.estimatedReturns / res.totalValue) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateLumpsum(vals.principal, vals.rate, y);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'Mutual Fund Value Over Time'
      )(v);
      return {
        primaryLabel: 'Total Fund Value',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: 'Absolute Return', value: fmtPct(res.absoluteReturnPct), gain: true },
          { label: 'Estimated Gain', value: fmtCurrency(res.estimatedReturns), gain: true }
        ],
        donut: {
          primaryLabel: 'Invested',
          primaryValue: res.investedAmount,
          secondaryLabel: 'Gain',
          secondaryValue: res.estimatedReturns,
          centerLabel: `${gainPct}% gain`
        },
        ...growth
      };
    }
  },

  'goal-sip': {
    primaryUnit: 'currency',
    fields: [
      { key: 'target', label: 'Target Corpus (₹)', min: 100000, max: 100000000, step: 100000, defaultValue: 5000000 },
      { key: 'rate', label: 'Expected Return (% p.a.)', min: 1, max: 30, step: 0.5, defaultValue: 12 },
      { key: 'years', label: 'Years to Goal', min: 1, max: 40, step: 1, defaultValue: 10 },
      { key: 'inflation', label: 'Inflation (% p.a.)', min: 0, max: 12, step: 0.5, defaultValue: 0 }
    ],
    evaluate: (v) => {
      const res = calculateGoalSip(v.target, v.rate, v.years, v.inflation);
      const gainPct = res.inflationAdjustedTarget > 0 ? Math.round((res.wealthGain / res.inflationAdjustedTarget) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (_vals, y) => {
          const r = calculateSip(res.requiredMonthlySip, v.rate, y);
          return { invested: r.investedAmount, total: r.totalValue, returns: r.estimatedReturns };
        },
        'Goal Corpus Accumulation Path'
      )(v);
      return {
        primaryLabel: 'Required Monthly SIP',
        primaryNumeric: res.requiredMonthlySip,
        primaryFormatted: fmtCurrency(res.requiredMonthlySip),
        kpis: [
          { label: 'Target Corpus', value: fmtCurrency(res.inflationAdjustedTarget) },
          { label: 'Total Invested', value: fmtCurrency(res.totalInvested) },
          { label: 'Wealth Gain', value: fmtCurrency(res.wealthGain), gain: true }
        ],
        donut: {
          primaryLabel: 'Invested',
          primaryValue: res.totalInvested,
          secondaryLabel: 'Gain',
          secondaryValue: res.wealthGain,
          centerLabel: `${gainPct}% gain`
        },
        ...growth
      };
    }
  },

  'spend-vs-invest': {
    primaryUnit: 'currency',
    fields: [
      { key: 'monthly', label: 'Monthly Discretionary Spend (₹)', min: 500, max: 100000, step: 500, defaultValue: 5000 },
      { key: 'rate', label: 'SIP Return (% p.a.)', min: 4, max: 25, step: 0.5, defaultValue: 12 },
      { key: 'years', label: 'Time Horizon (Years)', min: 1, max: 35, step: 1, defaultValue: 15 },
      { key: 'inflation', label: 'Inflation (% p.a.)', min: 0, max: 10, step: 0.5, defaultValue: 6 }
    ],
    evaluate: (v) => {
      const res = calculateSpendVsInvest(v.monthly, v.rate, v.years, v.inflation);
      const gainPct = res.futureValueIfInvested > 0 ? Math.round((res.opportunityCostGain / res.futureValueIfInvested) * 100) : 0;
      return {
        primaryLabel: 'Opportunity Cost (If Invested)',
        primaryNumeric: res.futureValueIfInvested,
        primaryFormatted: fmtCurrency(res.futureValueIfInvested),
        kpis: [
          { label: 'Total Spent', value: fmtCurrency(res.totalSpent) },
          { label: 'Forfeited Gain', value: fmtCurrency(res.opportunityCostGain), gain: true },
          { label: "Today's Purchasing Power", value: fmtCurrency(res.inflationAdjustedValue) }
        ],
        donut: {
          primaryLabel: 'Total Spent',
          primaryValue: res.totalSpent,
          secondaryLabel: 'Missed Gain',
          secondaryValue: res.opportunityCostGain,
          centerLabel: `${gainPct}% gain`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Total Cash Spent vs. Future SIP Value',
          items: [
            { label: 'Cumulative Spend', value: res.totalSpent, formattedValue: fmtCompact(res.totalSpent) },
            { label: 'Real Value (Inflation Adj.)', value: res.inflationAdjustedValue, formattedValue: fmtCompact(res.inflationAdjustedValue) },
            { label: 'Nominal SIP Wealth', value: res.futureValueIfInvested, formattedValue: fmtCompact(res.futureValueIfInvested), highlight: true }
          ]
        }
      };
    }
  },

  // ======================= LOAN (7) =======================
  emi: makeEmiSpec({ loan: 1000000, rate: 10, years: 5, maxLoan: 20000000 }),
  'home-loan-emi': makeEmiSpec({ loan: 5000000, rate: 8.5, years: 20, maxLoan: 50000000 }),
  'car-loan-emi': makeEmiSpec({ loan: 800000, rate: 9.2, years: 5, maxLoan: 10000000 }),

  'flat-vs-reducing': {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'Loan Amount (₹)', min: 50000, max: 10000000, step: 50000, defaultValue: 500000 },
      { key: 'rate', label: 'Quoted Rate (% p.a.)', min: 1, max: 25, step: 0.5, defaultValue: 10 },
      { key: 'years', label: 'Tenure (Years)', min: 1, max: 15, step: 1, defaultValue: 5 }
    ],
    evaluate: (v) => {
      const res = calculateFlatVsReducing(v.principal, v.rate, v.years);
      return {
        primaryLabel: 'Monthly EMI Savings (Reducing vs. Flat)',
        primaryNumeric: res.monthlyDifference,
        primaryFormatted: fmtCurrency(res.monthlyDifference),
        kpis: [
          { label: 'Flat Rate EMI', value: fmtCurrency(res.flatEmi) },
          { label: 'Reducing EMI', value: fmtCurrency(res.reducingEmi), gain: true },
          { label: 'Total Saved Over Tenure', value: fmtCurrency(res.totalSaved), gain: true }
        ],
        donut: {
          primaryLabel: 'Flat EMI',
          primaryValue: res.flatEmi,
          secondaryLabel: 'Reducing EMI',
          secondaryValue: res.reducingEmi,
          centerLabel: fmtCurrency(res.monthlyDifference)
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Monthly EMI: Flat Rate vs. Reducing Balance',
          items: [
            { label: 'Flat Rate EMI', value: res.flatEmi, formattedValue: fmtCurrency(res.flatEmi) },
            { label: 'Reducing Balance EMI', value: res.reducingEmi, formattedValue: fmtCurrency(res.reducingEmi), highlight: true }
          ]
        }
      };
    }
  },

  'loan-prepayment': {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'Loan Amount (₹)', min: 100000, max: 30000000, step: 100000, defaultValue: 5000000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 5, max: 18, step: 0.25, defaultValue: 8.5 },
      { key: 'years', label: 'Tenure (Years)', min: 2, max: 30, step: 1, defaultValue: 20 },
      { key: 'extra', label: 'Extra Monthly Payment (₹)', min: 0, max: 100000, step: 1000, defaultValue: 5000 },
      { key: 'lump', label: 'One-Time Lump Sum (₹)', min: 0, max: 2000000, step: 25000, defaultValue: 200000 }
    ],
    evaluate: (v) => {
      const res = calculateLoanPrepayment(v.principal, v.rate, v.years, v.extra, v.lump, 12);
      const savedPct = res.baseTotalInterest > 0 ? Math.round((res.interestSaved / res.baseTotalInterest) * 100) : 0;
      return {
        primaryLabel: 'Total Interest Saved',
        primaryNumeric: res.interestSaved,
        primaryFormatted: fmtCurrency(res.interestSaved),
        kpis: [
          { label: 'Base EMI', value: fmtCurrency(res.baseEmi) },
          { label: 'Months Cut', value: `${res.monthsSaved} mo`, gain: true },
          { label: 'New Interest Outgo', value: fmtCurrency(res.newTotalInterest) }
        ],
        donut: {
          primaryLabel: 'Remaining Interest',
          primaryValue: res.newTotalInterest,
          secondaryLabel: 'Interest Saved',
          secondaryValue: res.interestSaved,
          centerLabel: `${savedPct}% saved`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Total Interest: Standard vs. Accelerated',
          items: [
            { label: `Standard (${res.baseMonths} mo)`, value: res.baseTotalInterest, formattedValue: fmtCompact(res.baseTotalInterest) },
            { label: `With Prepayment (${res.newMonths} mo)`, value: res.newTotalInterest, formattedValue: fmtCompact(res.newTotalInterest), highlight: true }
          ]
        }
      };
    }
  },

  'credit-card-emi': {
    primaryUnit: 'currency',
    fields: [
      { key: 'balance', label: 'Card Balance (₹)', min: 5000, max: 1000000, step: 5000, defaultValue: 100000 },
      { key: 'rate', label: 'APR (% p.a.)', min: 12, max: 48, step: 1, defaultValue: 36 },
      { key: 'payment', label: 'Fixed Monthly Payment (₹)', min: 1000, max: 100000, step: 500, defaultValue: 10000 }
    ],
    evaluate: (v) => {
      const res = calculateCreditCardPayoff(v.balance, v.rate, v.payment, 5);
      return {
        primaryLabel: 'Interest Saved vs. 5% Min-Due',
        primaryNumeric: res.interestSaved,
        primaryFormatted: fmtCurrency(res.interestSaved),
        kpis: [
          { label: 'Fixed Payoff Time', value: res.willPayOffFixed ? `${res.fixedMonths} mo` : 'Exceeds cap', gain: res.willPayOffFixed },
          { label: 'Min-Due Payoff Time', value: `${res.minDueMonths} mo` },
          { label: 'Fixed Interest', value: fmtCurrency(res.fixedTotalInterest) }
        ],
        donut: {
          primaryLabel: 'Fixed Interest',
          primaryValue: res.fixedTotalInterest,
          secondaryLabel: 'Interest Saved',
          secondaryValue: res.interestSaved,
          centerLabel: `${res.fixedMonths} mo`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Total Interest Paid: Fixed vs. 5% Minimum Due',
          items: [
            { label: `5% Min-Due (${res.minDueMonths} mo)`, value: res.minDueTotalInterest, formattedValue: fmtCompact(res.minDueTotalInterest) },
            { label: `Fixed Payment (${res.fixedMonths} mo)`, value: res.fixedTotalInterest, formattedValue: fmtCompact(res.fixedTotalInterest), highlight: true }
          ]
        }
      };
    }
  },

  'buy-vs-rent': {
    primaryUnit: 'currency',
    fields: [
      { key: 'price', label: 'Property Price (₹)', min: 1000000, max: 50000000, step: 500000, defaultValue: 10000000 },
      { key: 'rent', label: 'Monthly Rent (₹)', min: 5000, max: 250000, step: 2500, defaultValue: 30000 },
      { key: 'loanRate', label: 'Home Loan Rate (% p.a.)', min: 6, max: 14, step: 0.25, defaultValue: 8.5 },
      { key: 'appreciation', label: 'Property Appreciation (% p.a.)', min: 1, max: 15, step: 0.5, defaultValue: 6 },
      { key: 'sipRate', label: 'Surplus SIP Return (% p.a.)', min: 4, max: 20, step: 0.5, defaultValue: 12 },
      { key: 'years', label: 'Horizon (Years)', min: 5, max: 30, step: 1, defaultValue: 20 }
    ],
    evaluate: (v) => {
      const res = calculateBuyVsRent({
        propertyPrice: v.price,
        downPaymentPct: 20,
        loanRatePct: v.loanRate,
        tenureYears: v.years,
        monthlyRent: v.rent,
        rentEscalationPct: 5,
        propertyAppreciationPct: v.appreciation,
        sipReturnPct: v.sipRate
      });
      return {
        primaryLabel: res.isBuyingBetter ? 'Buying Advantage' : 'Rent + SIP Advantage',
        primaryNumeric: res.wealthDifference,
        primaryFormatted: fmtCurrency(res.wealthDifference),
        kpis: [
          { label: 'Buy Net Equity', value: fmtCompact(res.buyNetWealth), gain: res.isBuyingBetter },
          { label: 'Rent + SIP Corpus', value: fmtCompact(res.rentInvestNetWealth), gain: !res.isBuyingBetter },
          { label: 'Monthly EMI (80% Loan)', value: fmtCurrency(res.monthlyEmi) }
        ],
        donut: {
          primaryLabel: 'Buy Net Wealth',
          primaryValue: res.buyNetWealth,
          secondaryLabel: 'Rent + SIP',
          secondaryValue: res.rentInvestNetWealth,
          centerLabel: res.isBuyingBetter ? 'Buy wins' : 'Rent wins'
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: `${v.years}-Year Projected Net Wealth`,
          items: [
            { label: 'Buy Home Equity', value: res.buyNetWealth, formattedValue: fmtCompact(res.buyNetWealth), highlight: res.isBuyingBetter },
            { label: 'Rent & Invest Surplus', value: res.rentInvestNetWealth, formattedValue: fmtCompact(res.rentInvestNetWealth), highlight: !res.isBuyingBetter }
          ]
        }
      };
    }
  },

  // ======================= TAX (6) =======================
  'income-tax': {
    primaryUnit: 'currency',
    fields: [
      { key: 'income', label: 'Annual Gross Income (₹)', min: 300000, max: 10000000, step: 50000, defaultValue: 1500000 },
      { key: 'deductions', label: 'Old Regime Deductions (₹)', min: 0, max: 1000000, step: 25000, defaultValue: 200000 }
    ],
    evaluate: (v) => {
      const newReg = calculateIncomeTaxNewFy26(v.income);
      const oldReg = calculateIncomeTaxOld(v.income, v.deductions);
      const bestTax = Math.min(newReg.taxPayable, oldReg.taxPayable);
      const savings = Math.abs(oldReg.taxPayable - newReg.taxPayable);
      const newIsBetter = newReg.taxPayable <= oldReg.taxPayable;
      return {
        primaryLabel: newIsBetter ? 'FY26 New Regime Tax (Better)' : 'Old Regime Tax (Better)',
        primaryNumeric: bestTax,
        primaryFormatted: fmtCurrency(bestTax),
        kpis: [
          { label: 'New Regime Tax', value: fmtCurrency(newReg.taxPayable), gain: newIsBetter },
          { label: 'Old Regime Tax', value: fmtCurrency(oldReg.taxPayable), gain: !newIsBetter },
          { label: 'Regime Savings', value: fmtCurrency(savings), gain: true }
        ],
        donut: {
          primaryLabel: 'Net Take-Home',
          primaryValue: Math.max(0, v.income - bestTax),
          secondaryLabel: 'Tax Payable',
          secondaryValue: bestTax,
          centerLabel: fmtCompact(bestTax)
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Old Regime vs. FY26 New Regime Tax',
          items: [
            { label: 'FY26 New Regime', value: newReg.taxPayable, formattedValue: fmtCurrency(newReg.taxPayable), highlight: newIsBetter },
            { label: 'Old Regime', value: oldReg.taxPayable, formattedValue: fmtCurrency(oldReg.taxPayable), highlight: !newIsBetter }
          ]
        }
      };
    }
  },

  gst: {
    primaryUnit: 'currency',
    fields: [
      { key: 'amount', label: 'Amount (₹)', min: 100, max: 5000000, step: 500, defaultValue: 10000 },
      {
        key: 'rate',
        label: 'GST Slab (%)',
        type: 'select',
        defaultValue: 18,
        options: [
          { label: '5% Slab', value: 5 },
          { label: '12% Slab', value: 12 },
          { label: '18% Slab', value: 18 },
          { label: '28% Slab', value: 28 }
        ]
      },
      { key: 'inclusive', label: 'Calculation Mode', type: 'toggle', defaultValue: 0, toggleLabels: ['Exclusive (+GST)', 'Inclusive'] }
    ],
    evaluate: (v) => {
      const res = calculateGst(v.amount, v.rate, v.inclusive === 1);
      const halfGst = res.gstAmount / 2;
      return {
        primaryLabel: 'Total Invoice Value',
        primaryNumeric: res.totalAmount,
        primaryFormatted: fmtCurrency(res.totalAmount),
        kpis: [
          { label: 'Base Price', value: fmtCurrency(res.baseAmount) },
          { label: 'Total GST', value: fmtCurrency(res.gstAmount), gain: true },
          { label: 'CGST + SGST (each)', value: fmtCurrency(halfGst) }
        ],
        donut: {
          primaryLabel: 'Base Price',
          primaryValue: res.baseAmount,
          secondaryLabel: 'GST',
          secondaryValue: res.gstAmount,
          centerLabel: `${v.rate}%`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'GST Price Breakdown',
          items: [
            { label: 'Base Amount', value: res.baseAmount, formattedValue: fmtCurrency(res.baseAmount) },
            { label: 'CGST', value: halfGst, formattedValue: fmtCurrency(halfGst), highlight: true },
            { label: 'SGST', value: halfGst, formattedValue: fmtCurrency(halfGst), highlight: true }
          ]
        }
      };
    }
  },

  hra: {
    primaryUnit: 'currency',
    fields: [
      { key: 'basic', label: 'Annual Basic + DA (₹)', min: 100000, max: 5000000, step: 25000, defaultValue: 600000 },
      { key: 'hra', label: 'Annual HRA Received (₹)', min: 0, max: 2000000, step: 10000, defaultValue: 240000 },
      { key: 'rent', label: 'Annual Rent Paid (₹)', min: 0, max: 2000000, step: 10000, defaultValue: 300000 },
      { key: 'metro', label: 'City Type', type: 'toggle', defaultValue: 1, toggleLabels: ['Non-Metro (40%)', 'Metro (50%)'] }
    ],
    evaluate: (v) => {
      const res = calculateHra(v.basic, v.hra, v.rent, v.metro === 1);
      const pct = res.hraReceived > 0 ? Math.round((res.exemptAmount / res.hraReceived) * 100) : 0;
      return {
        primaryLabel: 'Tax-Exempt HRA',
        primaryNumeric: res.exemptAmount,
        primaryFormatted: fmtCurrency(res.exemptAmount),
        kpis: [
          { label: 'HRA Received', value: fmtCurrency(res.hraReceived) },
          { label: 'Taxable HRA', value: fmtCurrency(res.taxableHra) }
        ],
        donut: {
          primaryLabel: 'Taxable HRA',
          primaryValue: res.taxableHra,
          secondaryLabel: 'Exempt HRA',
          secondaryValue: res.exemptAmount,
          centerLabel: `${pct}% free`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'HRA Exemption Rules Comparison',
          items: [
            { label: 'Actual HRA Received', value: res.hraReceived, formattedValue: fmtCurrency(res.hraReceived) },
            { label: 'Exempt Amount', value: res.exemptAmount, formattedValue: fmtCurrency(res.exemptAmount), highlight: true },
            { label: 'Taxable Balance', value: res.taxableHra, formattedValue: fmtCurrency(res.taxableHra) }
          ]
        }
      };
    }
  },

  tds: {
    primaryUnit: 'currency',
    fields: [
      { key: 'gross', label: 'Gross Payment (₹)', min: 1000, max: 5000000, step: 5000, defaultValue: 100000 },
      { key: 'rate', label: 'TDS Rate (%)', min: 1, max: 30, step: 1, defaultValue: 10 }
    ],
    evaluate: (v) => {
      const res = calculateTds(v.gross, v.rate);
      return {
        primaryLabel: 'Net Receivable Amount',
        primaryNumeric: res.netAmount,
        primaryFormatted: fmtCurrency(res.netAmount),
        kpis: [
          { label: 'Gross Amount', value: fmtCurrency(res.grossAmount) },
          { label: 'TDS Deducted', value: fmtCurrency(res.tdsDeducted) }
        ],
        donut: {
          primaryLabel: 'Net Receivable',
          primaryValue: res.netAmount,
          secondaryLabel: 'TDS Deducted',
          secondaryValue: res.tdsDeducted,
          centerLabel: `${v.rate}% TDS`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Gross Payment Split',
          items: [
            { label: 'Net Receivable', value: res.netAmount, formattedValue: fmtCurrency(res.netAmount), highlight: true },
            { label: 'TDS Deducted', value: res.tdsDeducted, formattedValue: fmtCurrency(res.tdsDeducted) }
          ]
        }
      };
    }
  },

  'capital-gains': {
    primaryUnit: 'currency',
    fields: [
      { key: 'buy', label: 'Purchase Value (₹)', min: 10000, max: 10000000, step: 10000, defaultValue: 500000 },
      { key: 'sell', label: 'Sale Value (₹)', min: 10000, max: 20000000, step: 10000, defaultValue: 800000 },
      { key: 'months', label: 'Holding Period (Months)', min: 1, max: 120, step: 1, defaultValue: 18 },
      { key: 'equity', label: 'Asset Class', type: 'toggle', defaultValue: 1, toggleLabels: ['Debt / Other', 'Listed Equity'] }
    ],
    evaluate: (v) => {
      const res = calculateCapitalGains(v.buy, v.sell, v.months, v.equity === 1);
      return {
        primaryLabel: 'Estimated Capital Gains Tax',
        primaryNumeric: res.totalTax,
        primaryFormatted: fmtCurrency(res.totalTax),
        kpis: [
          { label: res.isLongTerm ? 'LTCG Classification' : 'STCG Classification', value: `${res.baseRatePercent}% + 4% cess` },
          { label: 'Capital Gain', value: fmtCurrency(res.capitalGain), gain: res.capitalGain > 0 },
          { label: 'Net Post-Tax Proceeds', value: fmtCurrency(res.netProceeds) }
        ],
        donut: {
          primaryLabel: 'Net Proceeds',
          primaryValue: res.netProceeds,
          secondaryLabel: 'Tax Outgo',
          secondaryValue: res.totalTax,
          centerLabel: res.isLongTerm ? 'LTCG' : 'STCG'
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Gain vs. Taxable Gain vs. Tax',
          items: [
            { label: 'Total Capital Gain', value: Math.max(0, res.capitalGain), formattedValue: fmtCurrency(res.capitalGain), highlight: true },
            { label: 'Taxable Gain (After Exemption)', value: res.taxableGain, formattedValue: fmtCurrency(res.taxableGain) },
            { label: 'Total Tax (incl. 4% Cess)', value: res.totalTax, formattedValue: fmtCurrency(res.totalTax) }
          ]
        }
      };
    }
  },

  'freelance-tax': {
    primaryUnit: 'currency',
    fields: [
      { key: 'receipts', label: 'Annual Gross Receipts (₹)', min: 100000, max: 10000000, step: 50000, defaultValue: 2400000 },
      { key: 'hours', label: 'Billable Hours / Week', min: 5, max: 60, step: 1, defaultValue: 30 },
      { key: 'weeks', label: 'Working Weeks / Year', min: 10, max: 52, step: 1, defaultValue: 48 }
    ],
    evaluate: (v) => {
      const res = calculateFreelanceTax(v.receipts, v.hours, v.weeks);
      return {
        primaryLabel: 'Monthly Post-Tax Take-Home',
        primaryNumeric: res.monthlyTakeHome,
        primaryFormatted: fmtCurrency(res.monthlyTakeHome),
        kpis: [
          { label: '50% Presumptive Income', value: fmtCurrency(res.presumptiveTaxableIncome) },
          { label: 'Estimated Tax', value: fmtCurrency(res.estimatedTax) },
          { label: 'Post-Tax Hourly Rate', value: fmtCurrency(res.postTaxHourlyRate), gain: true }
        ],
        donut: {
          primaryLabel: 'Annual Take-Home',
          primaryValue: res.annualTakeHome,
          secondaryLabel: 'Sec 44ADA Tax',
          secondaryValue: res.estimatedTax,
          centerLabel: fmtPct(res.effectiveTaxRatePct)
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Sec 44ADA Tax vs. Regular Slab Tax',
          items: [
            { label: 'Estimated Tax (Sec 44ADA)', value: res.estimatedTax, formattedValue: fmtCurrency(res.estimatedTax), highlight: true },
            { label: 'Tax Saved via 44ADA', value: res.taxSavedVsRegular, formattedValue: fmtCurrency(res.taxSavedVsRegular) }
          ]
        }
      };
    }
  },

  // ======================= RETIREMENT (5) =======================
  nps: {
    primaryUnit: 'currency',
    fields: [
      { key: 'monthly', label: 'Monthly Contribution (₹)', min: 500, max: 100000, step: 500, defaultValue: 10000 },
      { key: 'rate', label: 'Expected Return (% p.a.)', min: 4, max: 16, step: 0.5, defaultValue: 10 },
      { key: 'age', label: 'Current Age', min: 18, max: 55, step: 1, defaultValue: 30 },
      { key: 'retireAge', label: 'Retirement Age', min: 45, max: 70, step: 1, defaultValue: 60 }
    ],
    evaluate: (v) => {
      const res = calculateNps(v.monthly, v.rate, v.age, v.retireAge);
      const lumpSum = res.totalValue * 0.6;
      const annuity = res.totalValue * 0.4;
      const yrs = Math.max(1, v.retireAge - v.age);
      const points: GrowthSeriesPoint[] = [{ label: `Age ${v.age}`, base: 0, total: 0 }];
      for (let y = 1; y <= yrs; y++) {
        const r = calculateNps(v.monthly, v.rate, v.age, v.age + y);
        points.push({ label: `Age ${v.age + y}`, base: r.investedAmount, total: r.totalValue });
      }
      return {
        primaryLabel: 'Total NPS Corpus at Retirement',
        primaryNumeric: res.totalValue,
        primaryFormatted: fmtCurrency(res.totalValue),
        kpis: [
          { label: '60% Lump Sum Withdrawal', value: fmtCurrency(lumpSum), gain: true },
          { label: '40% Annuity Corpus', value: fmtCurrency(annuity) },
          { label: 'Total Invested', value: fmtCurrency(res.investedAmount) }
        ],
        donut: {
          primaryLabel: '40% Annuity',
          primaryValue: annuity,
          secondaryLabel: '60% Lump Sum',
          secondaryValue: lumpSum,
          centerLabel: '60 / 40'
        },
        secondaryChart: {
          kind: 'growthArea',
          title: 'NPS Corpus Accumulation to Retirement',
          baseLabel: 'Invested',
          totalLabel: 'Corpus',
          points
        }
      };
    }
  },

  retirement: {
    primaryUnit: 'currency',
    fields: [
      { key: 'age', label: 'Current Age', min: 20, max: 55, step: 1, defaultValue: 30 },
      { key: 'retireAge', label: 'Retirement Age', min: 40, max: 70, step: 1, defaultValue: 60 },
      { key: 'expense', label: 'Current Monthly Expense (₹)', min: 10000, max: 500000, step: 5000, defaultValue: 50000 },
      { key: 'inflation', label: 'Inflation (% p.a.)', min: 2, max: 12, step: 0.5, defaultValue: 6 },
      { key: 'rate', label: 'Expected Return (% p.a.)', min: 5, max: 20, step: 0.5, defaultValue: 12 }
    ],
    evaluate: (v) => {
      const res = calculateRetirement(v.age, v.retireAge, v.expense, v.inflation, v.rate);
      const yrs = Math.max(1, v.retireAge - v.age);
      const totalSipInvested = res.monthlySipRequired * yrs * 12;
      const gain = Math.max(0, res.corpusNeeded - totalSipInvested);
      const points: GrowthSeriesPoint[] = [{ label: `Age ${v.age}`, base: 0, total: 0 }];
      for (let y = 1; y <= yrs; y++) {
        const sip = calculateSip(res.monthlySipRequired, v.rate, y);
        points.push({ label: `Age ${v.age + y}`, base: sip.investedAmount, total: sip.totalValue });
      }
      return {
        primaryLabel: 'Monthly SIP Required',
        primaryNumeric: res.monthlySipRequired,
        primaryFormatted: fmtCurrency(res.monthlySipRequired),
        kpis: [
          { label: 'Target Corpus (25×)', value: fmtCompact(res.corpusNeeded), gain: true },
          { label: 'Future Annual Expense', value: fmtCompact(res.futureAnnualExpenses) }
        ],
        donut: {
          primaryLabel: 'SIP Invested',
          primaryValue: totalSipInvested,
          secondaryLabel: 'Compounded Gain',
          secondaryValue: gain,
          centerLabel: `${yrs} yrs`
        },
        secondaryChart: {
          kind: 'growthArea',
          title: 'Retirement Corpus Build-Up',
          baseLabel: 'Invested',
          totalLabel: 'Target',
          points
        }
      };
    }
  },

  gratuity: {
    primaryUnit: 'currency',
    fields: [
      { key: 'salary', label: 'Last Basic + DA (₹/mo)', min: 10000, max: 500000, step: 5000, defaultValue: 100000 },
      { key: 'years', label: 'Years of Service', min: 5, max: 40, step: 1, defaultValue: 15 }
    ],
    evaluate: (v) => {
      const res = calculateGratuity(v.salary, v.years);
      const exemptPct = res.totalGratuity > 0 ? Math.round((res.taxExempt / res.totalGratuity) * 100) : 100;
      return {
        primaryLabel: 'Total Gratuity Payable',
        primaryNumeric: res.totalGratuity,
        primaryFormatted: fmtCurrency(res.totalGratuity),
        kpis: [
          { label: 'Tax-Exempt (up to ₹20L)', value: fmtCurrency(res.taxExempt), gain: true },
          { label: 'Taxable Gratuity', value: fmtCurrency(res.taxable) }
        ],
        donut: {
          primaryLabel: 'Taxable',
          primaryValue: res.taxable,
          secondaryLabel: 'Tax-Exempt',
          secondaryValue: res.taxExempt,
          centerLabel: `${exemptPct}% free`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Gratuity Tax Exemption Breakdown',
          items: [
            { label: 'Total Gratuity', value: res.totalGratuity, formattedValue: fmtCurrency(res.totalGratuity) },
            { label: 'Tax-Exempt Portion', value: res.taxExempt, formattedValue: fmtCurrency(res.taxExempt), highlight: true },
            { label: 'Taxable Portion', value: res.taxable, formattedValue: fmtCurrency(res.taxable) }
          ]
        }
      };
    }
  },

  apy: {
    primaryUnit: 'currency',
    fields: [
      { key: 'age', label: 'Subscriber Age (18–40)', min: 18, max: 40, step: 1, defaultValue: 25 },
      {
        key: 'pension',
        label: 'Monthly Pension Slab',
        type: 'select',
        defaultValue: 5000,
        options: [
          { label: '₹1,000 / mo', value: 1000 },
          { label: '₹2,000 / mo', value: 2000 },
          { label: '₹3,000 / mo', value: 3000 },
          { label: '₹4,000 / mo', value: 4000 },
          { label: '₹5,000 / mo', value: 5000 }
        ]
      }
    ],
    evaluate: (v) => {
      const res = calculateApy(v.age, v.pension);
      const yrs = Math.max(0, 60 - Math.round(v.age));
      const indicativeCorpus = res.snappedPension * 170; // Standard PFRDA indicative corpus (~₹8.5L for ₹5k)
      return {
        primaryLabel: 'Monthly APY Contribution',
        primaryNumeric: res.monthlyContribution,
        primaryFormatted: fmtCurrency(res.monthlyContribution),
        kpis: [
          { label: 'Monthly Pension @ 60', value: fmtCurrency(res.snappedPension), gain: true },
          { label: `Total Paid (${yrs} yrs)`, value: fmtCurrency(res.totalContribution) }
        ],
        donut: {
          primaryLabel: 'Your Contribution',
          primaryValue: res.totalContribution,
          secondaryLabel: 'Indicative Nominee Corpus',
          secondaryValue: indicativeCorpus,
          centerLabel: `${yrs} yrs`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Total Contribution vs. Indicative Nominee Corpus',
          items: [
            { label: 'Total Paid Until 60', value: res.totalContribution, formattedValue: fmtCurrency(res.totalContribution) },
            { label: 'Indicative Corpus to Nominee', value: indicativeCorpus, formattedValue: fmtCurrency(indicativeCorpus), highlight: true }
          ]
        }
      };
    }
  },

  fire: {
    primaryUnit: 'currency',
    fields: [
      { key: 'age', label: 'Current Age', min: 20, max: 60, step: 1, defaultValue: 30 },
      { key: 'expense', label: 'Monthly Expenses (₹)', min: 15000, max: 500000, step: 5000, defaultValue: 60000 },
      { key: 'corpus', label: 'Current Invested Corpus (₹)', min: 0, max: 50000000, step: 100000, defaultValue: 2000000 },
      { key: 'sip', label: 'Monthly SIP (₹)', min: 5000, max: 500000, step: 5000, defaultValue: 50000 },
      { key: 'rate', label: 'Expected Return (% p.a.)', min: 4, max: 20, step: 0.5, defaultValue: 12 },
      { key: 'inflation', label: 'Inflation (% p.a.)', min: 2, max: 10, step: 0.5, defaultValue: 6 }
    ],
    evaluate: (v) => {
      const res = calculateFire({
        currentAge: v.age,
        monthlyExpenses: v.expense,
        currentCorpus: v.corpus,
        monthlySip: v.sip,
        expectedReturnPct: v.rate,
        inflationPct: v.inflation
      });
      const progressPct = res.fireNumber > 0 ? Math.min(100, Math.round((v.corpus / res.fireNumber) * 100)) : 0;
      return {
        primaryLabel: 'FIRE Number (Today’s Value)',
        primaryNumeric: res.fireNumber,
        primaryFormatted: fmtCurrency(res.fireNumber),
        kpis: [
          { label: 'FIRE Age', value: `Age ${res.fireAge} (${res.yearsToFire}y)`, gain: true },
          { label: 'Coast-FIRE Target', value: fmtCompact(res.coastFireNumber) },
          { label: 'Coast-FIRE Status', value: res.isCoastFireReached ? 'Reached ✓' : `Gap ${fmtCompact(res.coastFireGap)}`, gain: res.isCoastFireReached }
        ],
        donut: {
          primaryLabel: 'Remaining Gap',
          primaryValue: Math.max(0, res.fireNumber - v.corpus),
          secondaryLabel: 'Current Corpus',
          secondaryValue: v.corpus,
          centerLabel: `${progressPct}%`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Current Corpus vs. Coast-FIRE vs. Full FIRE',
          items: [
            { label: 'Current Corpus', value: v.corpus, formattedValue: fmtCompact(v.corpus) },
            { label: 'Coast-FIRE Threshold', value: res.coastFireNumber, formattedValue: fmtCompact(res.coastFireNumber), highlight: res.isCoastFireReached },
            { label: 'Full FIRE Target', value: res.fireNumber, formattedValue: fmtCompact(res.fireNumber), highlight: true }
          ]
        }
      };
    }
  },

  // ======================= TRADING (5) =======================
  brokerage: {
    primaryUnit: 'currency',
    fields: [
      { key: 'value', label: 'Trade Value (₹)', min: 1000, max: 10000000, step: 5000, defaultValue: 100000 },
      { key: 'rate', label: 'Brokerage Rate (%)', min: 0, max: 1, step: 0.01, defaultValue: 0.03 },
      { key: 'intraday', label: 'Trade Type', type: 'toggle', defaultValue: 0, toggleLabels: ['Delivery', 'Intraday'] }
    ],
    evaluate: (v) => {
      const res = calculateBrokerage(v.value, v.rate, v.intraday === 1);
      return {
        primaryLabel: 'Total Brokerage & STT',
        primaryNumeric: res.totalCharges,
        primaryFormatted: fmtCurrency(res.totalCharges),
        kpis: [
          { label: 'Brokerage Fee', value: fmtCurrency(res.brokerage) },
          { label: 'STT Charges', value: fmtCurrency(res.stt) },
          { label: 'Net Trade Value', value: fmtCurrency(res.netValue), gain: true }
        ],
        donut: {
          primaryLabel: 'Net Trade Value',
          primaryValue: res.netValue,
          secondaryLabel: 'Total Charges',
          secondaryValue: res.totalCharges,
          centerLabel: fmtCurrency(res.totalCharges)
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Charge Components Breakdown',
          items: [
            { label: 'Brokerage', value: res.brokerage, formattedValue: fmtCurrency(res.brokerage) },
            { label: 'STT', value: res.stt, formattedValue: fmtCurrency(res.stt), highlight: true },
            { label: 'Total Charges', value: res.totalCharges, formattedValue: fmtCurrency(res.totalCharges) }
          ]
        }
      };
    }
  },

  'stock-average': {
    primaryUnit: 'currency',
    fields: [
      { key: 'q1', label: 'First Buy Quantity', min: 1, max: 10000, step: 1, defaultValue: 50 },
      { key: 'p1', label: 'First Buy Price (₹)', min: 1, max: 50000, step: 10, defaultValue: 500 },
      { key: 'q2', label: 'Second Buy Quantity', min: 0, max: 10000, step: 1, defaultValue: 50 },
      { key: 'p2', label: 'Second Buy Price (₹)', min: 1, max: 50000, step: 10, defaultValue: 325 }
    ],
    evaluate: (v) => {
      const res = calculateStockAverage(v.q1, v.p1, v.q2, v.p2);
      const t1 = v.q1 * v.p1;
      const t2 = v.q2 * v.p2;
      return {
        primaryLabel: 'Average Cost Per Share',
        primaryNumeric: res.averagePrice,
        primaryFormatted: fmtCurrency(res.averagePrice),
        kpis: [
          { label: 'Total Shares', value: `${Math.round(res.totalQuantity)} qty` },
          { label: 'Total Capital', value: fmtCurrency(res.totalInvestment), gain: true }
        ],
        donut: {
          primaryLabel: 'Tranche 1 Capital',
          primaryValue: t1,
          secondaryLabel: 'Tranche 2 Capital',
          secondaryValue: t2,
          centerLabel: `${Math.round(res.totalQuantity)} qty`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Buy Price Comparison',
          items: [
            { label: 'Tranche 1 Price', value: v.p1, formattedValue: fmtCurrency(v.p1) },
            { label: 'Blended Average', value: res.averagePrice, formattedValue: fmtCurrency(res.averagePrice), highlight: true },
            { label: 'Tranche 2 Price', value: v.p2, formattedValue: fmtCurrency(v.p2) }
          ]
        }
      };
    }
  },

  cagr: {
    primaryUnit: 'percent',
    fields: [
      { key: 'initial', label: 'Initial Value (₹)', min: 1000, max: 5000000, step: 1000, defaultValue: 100000 },
      { key: 'final', label: 'Final Value (₹)', min: 1000, max: 20000000, step: 1000, defaultValue: 200000 },
      { key: 'years', label: 'Duration (Years)', min: 1, max: 40, step: 1, defaultValue: 5 }
    ],
    evaluate: (v) => {
      const res = calculateCagr(v.initial, v.final, v.years);
      const growth = buildGrowthSpec(
        'years',
        (_vals, y) => {
          const val = v.initial * Math.pow(1 + res.cagrPct / 100, y);
          return { invested: v.initial, total: val, returns: val - v.initial };
        },
        'Implied Annual Compounded Path'
      )(v);
      return {
        primaryLabel: 'Annualized CAGR',
        primaryNumeric: res.cagrPct,
        primaryFormatted: fmtPct(res.cagrPct),
        kpis: [
          { label: 'Total Return %', value: fmtPct(res.totalReturnPct), gain: res.totalReturnPct >= 0 },
          { label: 'Absolute Gain', value: fmtCurrency(res.absoluteProfit), gain: res.absoluteProfit >= 0 }
        ],
        donut: {
          primaryLabel: 'Initial',
          primaryValue: v.initial,
          secondaryLabel: 'Profit',
          secondaryValue: Math.max(0, res.absoluteProfit),
          centerLabel: fmtPct(res.cagrPct)
        },
        ...growth
      };
    }
  },

  xirr: {
    primaryUnit: 'percent',
    fields: [
      { key: 'inv1', label: 'Cashflow 1 Invested (₹)', min: 0, max: 5000000, step: 5000, defaultValue: 50000 },
      { key: 'inv2', label: 'Cashflow 2 Invested (₹)', min: 0, max: 5000000, step: 5000, defaultValue: 75000 },
      { key: 'inv3', label: 'Cashflow 3 Invested (₹)', min: 0, max: 5000000, step: 5000, defaultValue: 75000 },
      { key: 'current', label: 'Current Value (₹)', min: 0, max: 20000000, step: 5000, defaultValue: 265000 }
    ],
    evaluate: (v) => {
      const res = calculateXirr([v.inv1, v.inv2, v.inv3], v.current);
      return {
        primaryLabel: 'Overall Cashflow Return',
        primaryNumeric: res.returnPct,
        primaryFormatted: fmtPct(res.returnPct),
        kpis: [
          { label: 'Total Invested', value: fmtCurrency(res.totalInvested) },
          { label: 'Net Profit / Loss', value: fmtCurrency(res.profit), gain: res.profit >= 0 }
        ],
        donut: {
          primaryLabel: 'Invested',
          primaryValue: res.totalInvested,
          secondaryLabel: 'Profit',
          secondaryValue: Math.max(0, res.profit),
          centerLabel: fmtPct(res.returnPct)
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Cashflow Tranches vs. Current Value',
          items: [
            { label: 'Total Invested', value: res.totalInvested, formattedValue: fmtCurrency(res.totalInvested) },
            { label: 'Current Value', value: v.current, formattedValue: fmtCurrency(v.current), highlight: res.profit >= 0 }
          ]
        }
      };
    }
  },

  margin: {
    primaryUnit: 'currency',
    fields: [
      { key: 'qty', label: 'Quantity (Shares)', min: 1, max: 10000, step: 10, defaultValue: 100 },
      { key: 'price', label: 'Price per Share (₹)', min: 1, max: 50000, step: 10, defaultValue: 500 },
      { key: 'leverage', label: 'Broker Leverage (×)', min: 1, max: 20, step: 1, defaultValue: 5 }
    ],
    evaluate: (v) => {
      const res = calculateMargin(v.qty, v.price, v.leverage);
      const borrowed = Math.max(0, res.totalExposure - res.marginRequired);
      return {
        primaryLabel: 'Margin Capital Required',
        primaryNumeric: res.marginRequired,
        primaryFormatted: fmtCurrency(res.marginRequired),
        kpis: [
          { label: 'Total Buying Exposure', value: fmtCurrency(res.totalExposure), gain: true },
          { label: 'Broker Funded Portion', value: fmtCurrency(borrowed) }
        ],
        donut: {
          primaryLabel: 'Broker Exposure',
          primaryValue: borrowed,
          secondaryLabel: 'Your Margin',
          secondaryValue: res.marginRequired,
          centerLabel: `${v.leverage}×`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Margin Capital vs. Total Position Exposure',
          items: [
            { label: 'Your Margin Required', value: res.marginRequired, formattedValue: fmtCurrency(res.marginRequired), highlight: true },
            { label: 'Total Market Exposure', value: res.totalExposure, formattedValue: fmtCurrency(res.totalExposure) }
          ]
        }
      };
    }
  },

  // ======================= OTHER (6) =======================
  'simple-interest': {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'Principal Amount (₹)', min: 1000, max: 5000000, step: 1000, defaultValue: 100000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 1, max: 25, step: 0.5, defaultValue: 6 },
      { key: 'years', label: 'Time Period (Years)', min: 1, max: 30, step: 1, defaultValue: 5 }
    ],
    evaluate: (v) => {
      const res = calculateSimpleInterest(v.principal, v.rate, v.years);
      const intPct = res.totalAmount > 0 ? Math.round((res.interest / res.totalAmount) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateSimpleInterest(vals.principal, vals.rate, y);
          return { invested: r.principal, total: r.totalAmount, returns: r.interest };
        },
        'Linear Simple Interest Growth',
        'Principal',
        'Total'
      )(v);
      return {
        primaryLabel: 'Total Amount',
        primaryNumeric: res.totalAmount,
        primaryFormatted: fmtCurrency(res.totalAmount),
        kpis: [
          { label: 'Principal', value: fmtCurrency(res.principal) },
          { label: 'Simple Interest', value: fmtCurrency(res.interest), gain: true }
        ],
        donut: {
          primaryLabel: 'Principal',
          primaryValue: res.principal,
          secondaryLabel: 'Interest',
          secondaryValue: res.interest,
          centerLabel: `${intPct}% int.`
        },
        ...growth
      };
    }
  },

  'compound-interest': {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'Principal Amount (₹)', min: 1000, max: 5000000, step: 1000, defaultValue: 100000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 1, max: 25, step: 0.5, defaultValue: 10 },
      { key: 'years', label: 'Time Period (Years)', min: 1, max: 30, step: 1, defaultValue: 5 },
      {
        key: 'freq',
        label: 'Compounding',
        type: 'select',
        defaultValue: 1,
        options: [
          { label: 'Annually (1x/yr)', value: 1 },
          { label: 'Half-Yearly (2x/yr)', value: 2 },
          { label: 'Quarterly (4x/yr)', value: 4 },
          { label: 'Monthly (12x/yr)', value: 12 }
        ]
      }
    ],
    evaluate: (v) => {
      const res = calculateCompoundInterest(v.principal, v.rate, v.years, v.freq);
      const intPct = res.totalAmount > 0 ? Math.round((res.interest / res.totalAmount) * 100) : 0;
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateCompoundInterest(vals.principal, vals.rate, y, vals.freq);
          return { invested: r.principal, total: r.totalAmount, returns: r.interest };
        },
        'Exponential Compounding Curve',
        'Principal',
        'Total'
      )(v);
      return {
        primaryLabel: 'Total Maturity Amount',
        primaryNumeric: res.totalAmount,
        primaryFormatted: fmtCurrency(res.totalAmount),
        kpis: [
          { label: 'Principal', value: fmtCurrency(res.principal) },
          { label: 'Compound Interest', value: fmtCurrency(res.interest), gain: true }
        ],
        donut: {
          primaryLabel: 'Principal',
          primaryValue: res.principal,
          secondaryLabel: 'Interest',
          secondaryValue: res.interest,
          centerLabel: `${intPct}% int.`
        },
        ...growth
      };
    }
  },

  salary: {
    primaryUnit: 'currency',
    fields: [
      { key: 'ctc', label: 'Annual CTC (₹)', min: 300000, max: 15000000, step: 50000, defaultValue: 1800000 },
      { key: 'bonus', label: 'Variable Bonus (%)', min: 0, max: 40, step: 5, defaultValue: 10 },
      { key: 'pfCap', label: 'Monthly PF Cap (₹)', min: 0, max: 15000, step: 600, defaultValue: 1800 }
    ],
    evaluate: (v) => {
      const res = calculateSalaryFromCtc(v.ctc, v.bonus, 40, v.pfCap, 200);
      const deductions = res.monthlyPf + res.monthlyProfTax + res.monthlyIncomeTax;
      const pct = res.monthlyGross > 0 ? Math.round((res.monthlyInHand / res.monthlyGross) * 100) : 0;
      return {
        primaryLabel: 'Monthly In-Hand Salary',
        primaryNumeric: res.monthlyInHand,
        primaryFormatted: fmtCurrency(res.monthlyInHand),
        kpis: [
          { label: 'Annual In-Hand', value: fmtCompact(res.annualInHand), gain: true },
          { label: 'Monthly Income Tax', value: fmtCurrency(res.monthlyIncomeTax) },
          { label: 'Monthly PF + PT', value: fmtCurrency(res.monthlyPf + res.monthlyProfTax) }
        ],
        donut: {
          primaryLabel: 'Monthly Deductions',
          primaryValue: deductions,
          secondaryLabel: 'In-Hand Pay',
          secondaryValue: res.monthlyInHand,
          centerLabel: `${pct}% net`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'Monthly CTC Paycheck Breakdown',
          items: [
            { label: 'Monthly In-Hand', value: res.monthlyInHand, formattedValue: fmtCurrency(res.monthlyInHand), highlight: true },
            { label: 'Monthly Income Tax', value: res.monthlyIncomeTax, formattedValue: fmtCurrency(res.monthlyIncomeTax) },
            { label: 'Employee PF + Prof Tax', value: res.monthlyPf + res.monthlyProfTax, formattedValue: fmtCurrency(res.monthlyPf + res.monthlyProfTax) }
          ]
        }
      };
    }
  },

  inflation: {
    primaryUnit: 'currency',
    fields: [
      { key: 'price', label: 'Current Cost (₹)', min: 1000, max: 5000000, step: 5000, defaultValue: 100000 },
      { key: 'rate', label: 'Annual Inflation (%)', min: 1, max: 15, step: 0.5, defaultValue: 6 },
      { key: 'years', label: 'Years Ahead', min: 1, max: 40, step: 1, defaultValue: 10 }
    ],
    evaluate: (v) => {
      const res = calculateInflation(v.price, v.rate, v.years);
      const growth = buildGrowthSpec(
        'years',
        (vals, y) => {
          const r = calculateInflation(vals.price, vals.rate, y);
          return { invested: r.currentPrice, total: r.futurePrice, returns: r.costIncrease };
        },
        'Cost Escalation Over Time',
        'Today Cost',
        'Future Cost'
      )(v);
      return {
        primaryLabel: 'Future Inflation-Adjusted Cost',
        primaryNumeric: res.futurePrice,
        primaryFormatted: fmtCurrency(res.futurePrice),
        kpis: [
          { label: 'Current Cost', value: fmtCurrency(res.currentPrice) },
          { label: 'Inflation Impact', value: fmtCurrency(res.costIncrease) }
        ],
        donut: {
          primaryLabel: 'Base Cost',
          primaryValue: res.currentPrice,
          secondaryLabel: 'Price Increase',
          secondaryValue: res.costIncrease,
          centerLabel: `+${v.rate}%/y`
        },
        ...growth
      };
    }
  },

  'post-office-mis': {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'MIS Deposit (₹)', min: 10000, max: 1500000, step: 10000, defaultValue: 900000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 4, max: 11, step: 0.1, defaultValue: 7.4 }
    ],
    evaluate: (v) => {
      const res = calculatePostOfficeMis(v.principal, v.rate);
      return {
        primaryLabel: 'Monthly Government Payout',
        primaryNumeric: res.monthlyIncome,
        primaryFormatted: fmtCurrency(res.monthlyIncome),
        kpis: [
          { label: 'Deposit Principal', value: fmtCurrency(res.investment) },
          { label: '5-Year Total Interest', value: fmtCurrency(res.totalIncome5Years), gain: true }
        ],
        donut: {
          primaryLabel: 'Principal Returned',
          primaryValue: res.investment,
          secondaryLabel: '5-Yr Interest Paid',
          secondaryValue: res.totalIncome5Years,
          centerLabel: `${v.rate}%`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'MIS Payout Horizon',
          items: [
            { label: 'Annual Payout', value: res.monthlyIncome * 12, formattedValue: fmtCurrency(res.monthlyIncome * 12) },
            { label: '5-Year Total Interest', value: res.totalIncome5Years, formattedValue: fmtCurrency(res.totalIncome5Years), highlight: true }
          ]
        }
      };
    }
  },

  scss: {
    primaryUnit: 'currency',
    fields: [
      { key: 'principal', label: 'SCSS Deposit (₹)', min: 10000, max: 3000000, step: 50000, defaultValue: 3000000 },
      { key: 'rate', label: 'Interest Rate (% p.a.)', min: 5, max: 11, step: 0.1, defaultValue: 8.2 }
    ],
    evaluate: (v) => {
      const res = calculateScss(v.principal, v.rate);
      return {
        primaryLabel: 'Quarterly Payout',
        primaryNumeric: res.quarterlyInterest,
        primaryFormatted: fmtCurrency(res.quarterlyInterest),
        kpis: [
          { label: '5-Yr Total Interest', value: fmtCurrency(res.totalInterest5Years), gain: true },
          { label: 'Principal + Interest', value: fmtCurrency(res.maturityValue) }
        ],
        donut: {
          primaryLabel: 'Deposit Principal',
          primaryValue: res.investment,
          secondaryLabel: '5-Yr Interest',
          secondaryValue: res.totalInterest5Years,
          centerLabel: `${v.rate}%`
        },
        secondaryChart: {
          kind: 'comparisonBar',
          title: 'SCSS Payout Schedule Summary',
          items: [
            { label: 'Quarterly Interest', value: res.quarterlyInterest, formattedValue: fmtCurrency(res.quarterlyInterest) },
            { label: 'Annual Interest', value: res.quarterlyInterest * 4, formattedValue: fmtCurrency(res.quarterlyInterest * 4) },
            { label: '5-Year Total Interest', value: res.totalInterest5Years, formattedValue: fmtCurrency(res.totalInterest5Years), highlight: true }
          ]
        }
      };
    }
  }
};
