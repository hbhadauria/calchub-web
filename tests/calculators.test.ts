import { describe, expect, it } from 'vitest';
import calculatorsJson from '../shared/calculators.json';
import testVectors from '../shared/test-vectors.json';
import { CALCULATOR_SPECS } from '../src/data/calculatorSpecs';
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
} from '../src/logic/calculators';

const tolerance = testVectors.tolerance;

type VectorCase = {
  name: string;
  input: Record<string, unknown>;
  expected: Record<string, number | boolean>;
};

function num(input: Record<string, unknown>, key: string): number {
  return Number(input[key]);
}

function bool(input: Record<string, unknown>, key: string): boolean {
  return Boolean(input[key]);
}

function evaluateSharedVector(slug: string, input: Record<string, unknown>): Record<string, number | boolean> {
  switch (slug) {
    case 'sip':
      return { ...calculateSip(num(input, 'monthlyInvestment'), num(input, 'expectedReturnRate'), num(input, 'timePeriodYears')) };
    case 'step-up-sip': {
      const r = calculateStepUpSip(num(input, 'initialMonthly'), num(input, 'annualStepUpPct'), num(input, 'annualReturnPct'), num(input, 'years'));
      return { investedAmount: r.investedAmount, estimatedReturns: r.estimatedReturns, totalValue: r.totalValue, finalMonthlySip: r.finalMonthlySip };
    }
    case 'lumpsum':
      return { ...calculateLumpsum(num(input, 'totalInvestment'), num(input, 'expectedReturnRate'), num(input, 'timePeriodYears')) };
    case 'fd':
      return { ...calculateFd(num(input, 'totalInvestment'), num(input, 'rateOfInterest'), num(input, 'timePeriodYears'), num(input, 'compoundingFrequency')) };
    case 'ppf':
      return { ...calculatePpf(num(input, 'yearlyInvestment'), num(input, 'interestRate'), num(input, 'timePeriodYears')) };
    case 'rd':
      return { ...calculateRd(num(input, 'monthlyDeposit'), num(input, 'interestRate'), num(input, 'timePeriodYears')) };
    case 'ssy':
      return { ...calculateSsy(num(input, 'yearlyDeposit'), num(input, 'interestRate'), num(input, 'timePeriodYears')) };
    case 'epf':
      return { ...calculateEpf(num(input, 'monthlyContribution'), num(input, 'interestRate'), num(input, 'timePeriodYears')) };
    case 'nsc':
      return { ...calculateNsc(num(input, 'investment'), num(input, 'interestRate')) };
    case 'swp': {
      const r = calculateSwp(num(input, 'totalInvestment'), num(input, 'withdrawalPerMonth'), num(input, 'expectedReturnRate'), num(input, 'timePeriodYears'));
      return { initialInvestment: r.initialInvestment, totalWithdrawn: r.totalWithdrawn, finalBalance: r.finalBalance };
    }
    case 'mf-returns':
      return { ...calculateMfReturns(num(input, 'totalInvestment'), num(input, 'expectedReturnRate'), num(input, 'timePeriodYears')) };
    case 'goal-sip':
      return { ...calculateGoalSip(num(input, 'targetCorpus'), num(input, 'expectedReturnRate'), num(input, 'timePeriodYears'), num(input, 'inflationRate')) };
    case 'spend-vs-invest':
      return { ...calculateSpendVsInvest(num(input, 'monthlySpend'), num(input, 'expectedReturnPct'), num(input, 'years'), num(input, 'inflationPct')) };
    case 'emi':
    case 'home-loan-emi':
    case 'car-loan-emi':
      return { ...calculateEmi(num(input, 'loanAmount'), num(input, 'interestRate'), num(input, 'tenureYears')) };
    case 'flat-vs-reducing':
      return { ...calculateFlatVsReducing(num(input, 'loanAmount'), num(input, 'flatRate'), num(input, 'tenureYears')) };
    case 'loan-prepayment':
      return { ...calculateLoanPrepayment(num(input, 'loanAmount'), num(input, 'interestRate'), num(input, 'tenureYears'), num(input, 'extraMonthlyPayment'), num(input, 'lumpSumPrepayment'), num(input, 'lumpSumAtMonth')) };
    case 'credit-card-emi':
      return { ...calculateCreditCardPayoff(num(input, 'balance'), num(input, 'annualInterestRate'), num(input, 'monthlyPayment'), num(input, 'minDuePercent')) };
    case 'buy-vs-rent':
      return {
        ...calculateBuyVsRent({
          propertyPrice: num(input, 'propertyPrice'),
          downPaymentPct: num(input, 'downPaymentPct'),
          loanRatePct: num(input, 'loanRatePct'),
          tenureYears: num(input, 'tenureYears'),
          monthlyRent: num(input, 'monthlyRent'),
          rentEscalationPct: num(input, 'rentEscalationPct'),
          propertyAppreciationPct: num(input, 'propertyAppreciationPct'),
          sipReturnPct: num(input, 'sipReturnPct')
        })
      };
    case 'income-tax': {
      const oldRes = calculateIncomeTaxOld(num(input, 'annualIncome'), num(input, 'deductions'));
      const newRes = calculateIncomeTaxNewFy26(num(input, 'annualIncome'));
      return { oldTaxPayable: oldRes.taxPayable, oldNetIncome: oldRes.netIncome, newTaxPayable: newRes.taxPayable, newNetIncome: newRes.netIncome };
    }
    case 'gst':
      return { ...calculateGst(num(input, 'amount'), num(input, 'gstRate'), bool(input, 'isInclusive')) };
    case 'hra':
      return { ...calculateHra(num(input, 'basicSalary'), num(input, 'hraReceived'), num(input, 'rentPaid'), bool(input, 'isMetroCity')) };
    case 'tds':
      return { ...calculateTds(num(input, 'amount'), num(input, 'tdsRate')) };
    case 'capital-gains':
      return { ...calculateCapitalGains(num(input, 'purchaseValue'), num(input, 'saleValue'), num(input, 'holdingMonths'), bool(input, 'isEquity')) };
    case 'freelance-tax':
      return { ...calculateFreelanceTax(num(input, 'annualGrossReceipts'), num(input, 'billableHoursPerWeek'), num(input, 'workingWeeksPerYear')) };
    case 'nps':
      return { ...calculateNps(num(input, 'monthlyContribution'), num(input, 'expectedReturnRate'), num(input, 'currentAge'), num(input, 'retirementAge')) };
    case 'retirement':
      return { ...calculateRetirement(num(input, 'currentAge'), num(input, 'retirementAge'), num(input, 'monthlyExpenses'), num(input, 'inflationRate'), num(input, 'expectedReturn')) };
    case 'gratuity':
      return { ...calculateGratuity(num(input, 'lastSalary'), num(input, 'yearsOfService')) };
    case 'apy':
      return { ...calculateApy(num(input, 'currentAge'), num(input, 'pensionAmount')) };
    case 'fire':
      return {
        ...calculateFire({
          currentAge: num(input, 'currentAge'),
          monthlyExpenses: num(input, 'monthlyExpenses'),
          currentCorpus: num(input, 'currentCorpus'),
          monthlySip: num(input, 'monthlySip'),
          expectedReturnPct: num(input, 'expectedReturnPct'),
          inflationPct: num(input, 'inflationPct'),
          safeWithdrawalRatePct: num(input, 'safeWithdrawalRatePct'),
          targetRetirementAge: num(input, 'targetRetirementAge')
        })
      };
    case 'brokerage':
      return { ...calculateBrokerage(num(input, 'tradeValue'), num(input, 'brokerageRate'), bool(input, 'isIntraday')) };
    case 'stock-average':
      return { ...calculateStockAverage(num(input, 'firstQuantity'), num(input, 'firstPrice'), num(input, 'secondQuantity'), num(input, 'secondPrice')) };
    case 'cagr':
      return { ...calculateCagr(num(input, 'initialValue'), num(input, 'finalValue'), num(input, 'years')) };
    case 'xirr':
      return { ...calculateXirr(input.investments as number[], num(input, 'returns')) };
    case 'margin':
      return { ...calculateMargin(num(input, 'quantity'), num(input, 'price'), num(input, 'leverage')) };
    case 'simple-interest':
      return { ...calculateSimpleInterest(num(input, 'principal'), num(input, 'rate'), num(input, 'timeYears')) };
    case 'compound-interest':
      return { ...calculateCompoundInterest(num(input, 'principal'), num(input, 'rate'), num(input, 'timeYears'), num(input, 'compoundingFrequency')) };
    case 'salary':
      return { ...calculateSalaryFromCtc(num(input, 'annualCtc'), num(input, 'variableBonusPct'), num(input, 'basicPctOfFixed'), num(input, 'pfMonthlyCap'), num(input, 'monthlyProfTax')) };
    case 'inflation':
      return { ...calculateInflation(num(input, 'currentPrice'), num(input, 'inflationRate'), num(input, 'years')) };
    case 'post-office-mis':
      return { ...calculatePostOfficeMis(num(input, 'investment'), num(input, 'interestRate')) };
    case 'scss':
      return { ...calculateScss(num(input, 'investment'), num(input, 'interestRate')) };
    default:
      throw new Error(`Unhandled shared test vector slug: ${slug}`);
  }
}

describe('CalcHub shared test vectors', () => {
  it('marks all 42 calculators ready in shared catalog and maps every UI spec', () => {
    expect(calculatorsJson).toHaveLength(42);
    expect(calculatorsJson.every((c) => c.status === 'ready')).toBe(true);
    for (const calc of calculatorsJson) {
      const spec = CALCULATOR_SPECS[calc.slug];
      expect(spec, `Missing CALCULATOR_SPECS for ${calc.slug}`).toBeDefined();
      const defaults = Object.fromEntries(spec.fields.map((f) => [f.key, f.defaultValue]));
      const out = spec.evaluate(defaults);
      expect(Number.isFinite(out.primaryNumeric), calc.slug).toBe(true);
      expect(out.kpis.length, calc.slug).toBeGreaterThan(0);
      expect(out.secondaryChart, calc.slug).toBeDefined();
    }
  });

  it('covers and verifies all 42 calculators in shared/test-vectors.json', () => {
    const vectorMap = testVectors.vectors as Record<string, VectorCase[]>;
    const catalogSlugs = calculatorsJson.map((c) => c.slug).sort();
    const vectorSlugs = Object.keys(vectorMap).sort();
    expect(vectorSlugs).toEqual(catalogSlugs);

    for (const slug of catalogSlugs) {
      const cases = vectorMap[slug];
      expect(cases.length, `${slug} should have at least 2 vector cases`).toBeGreaterThanOrEqual(2);
      for (const tc of cases) {
        const actual = evaluateSharedVector(slug, tc.input);
        for (const [field, expectedVal] of Object.entries(tc.expected)) {
          const actualVal = actual[field];
          if (typeof expectedVal === 'boolean') {
            expect(actualVal, `${slug} [${tc.name}] -> ${field}`).toBe(expectedVal);
          } else {
            expect(typeof actualVal, `${slug} [${tc.name}] -> ${field} type`).toBe('number');
            expect(
              Math.abs((actualVal as number) - expectedVal),
              `${slug} [${tc.name}] -> ${field}: expected ${expectedVal}, got ${String(actualVal)}`
            ).toBeLessThanOrEqual(tolerance);
          }
        }
      }
    }
  });
});

describe('All 42 CalcHub domain calculators', () => {
  it('verifies Investment calculators (13)', () => {
    const stepUp = calculateStepUpSip(10000, 10, 12, 10);
    expect(stepUp.totalValue).toBeGreaterThan(calculateSip(10000, 12, 10).totalValue);
    expect(stepUp.yearlyPoints).toHaveLength(11);

    expect(calculatePpf(150000, 7.1, 15).totalValue).toBeGreaterThan(4_000_000);
    expect(calculateRd(5000, 7.0, 5).totalValue).toBeGreaterThan(350_000);
    expect(calculateSsy(150000, 8.2, 21).investedAmount).toBe(2_250_000);
    expect(calculateEpf(15000, 8.25, 20).totalValue).toBeGreaterThan(calculateEpf(15000, 8.25, 20).investedAmount);
    expect(calculateNsc(100000, 7.7).totalValue).toBeCloseTo(144903.4, 0);

    const swp = calculateSwp(2_000_000, 15000, 8, 10);
    expect(swp.totalWithdrawn).toBeCloseTo(1_800_000, 0);
    expect(swp.finalBalance).toBeGreaterThan(0);

    const mf = calculateMfReturns(100000, 14.8, 5);
    expect(mf.absoluteReturnPct).toBeGreaterThan(95);

    const goal = calculateGoalSip(10_000_000, 12, 15, 0);
    expect(goal.requiredMonthlySip).toBeGreaterThan(18000);

    const spend = calculateSpendVsInvest(5000, 12, 15, 6);
    expect(spend.futureValueIfInvested).toBeGreaterThan(spend.totalSpent);
    expect(spend.inflationAdjustedValue).toBeLessThan(spend.futureValueIfInvested);
  });

  it('verifies Loan calculators (7)', () => {
    const sched = computeAmortizationSchedule(1_000_000, 9, 10);
    expect(sched).toHaveLength(10);
    expect(sched[9].remainingBalance).toBeCloseTo(0, 0);

    const flatVsRed = calculateFlatVsReducing(500000, 10, 5);
    expect(flatVsRed.flatEmi).toBeGreaterThan(flatVsRed.reducingEmi);

    const prepay = calculateLoanPrepayment(5_000_000, 8.5, 20, 5000, 200_000, 12);
    expect(prepay.interestSaved).toBeGreaterThan(0);
    expect(prepay.monthsSaved).toBeGreaterThan(0);

    const cc = calculateCreditCardPayoff(100000, 36, 10000, 5);
    expect(cc.willPayOffFixed).toBe(true);
    expect(cc.interestSaved).toBeGreaterThan(0);

    const bvr = calculateBuyVsRent({
      propertyPrice: 10_000_000,
      downPaymentPct: 20,
      loanRatePct: 8.5,
      tenureYears: 20,
      monthlyRent: 30000,
      rentEscalationPct: 5,
      propertyAppreciationPct: 6,
      sipReturnPct: 12
    });
    expect(bvr.futurePropertyValue).toBeGreaterThan(10_000_000);
    expect(bvr.monthlyEmi).toBeGreaterThan(0);
  });

  it('verifies Tax calculators (6)', () => {
    const newTaxZero = calculateIncomeTaxNewFy26(1_250_000);
    expect(newTaxZero.taxPayable).toBe(0);

    const oldTax = calculateIncomeTaxOld(1_500_000, 200_000);
    expect(oldTax.taxPayable).toBeGreaterThan(0);

    const gstEx = calculateGst(1000, 18, false);
    expect(gstEx.gstAmount).toBeCloseTo(180, 2);
    const gstIn = calculateGst(1180, 18, true);
    expect(gstIn.baseAmount).toBeCloseTo(1000, 2);

    const hra = calculateHra(600000, 240000, 300000, true);
    expect(hra.exemptAmount).toBeCloseTo(240000, 2);

    expect(calculateTds(100000, 10).tdsDeducted).toBeCloseTo(10000, 2);

    const cap = calculateCapitalGains(500000, 800000, 18, true);
    expect(cap.isLongTerm).toBe(true);
    expect(cap.taxableGain).toBe(175000);
    expect(cap.totalTax).toBeCloseTo(175000 * 0.125 * 1.04, 2);

    const fl = calculateFreelanceTax(2_400_000, 30, 48);
    expect(fl.presumptiveTaxableIncome).toBe(1_200_000);
    expect(fl.estimatedTax).toBe(0);
  });

  it('verifies Retirement calculators (5)', () => {
    expect(calculateNps(10000, 10, 30, 60).totalValue).toBeGreaterThan(20_000_000);
    expect(calculateRetirement(30, 60, 50000, 6, 12).corpusNeeded).toBeGreaterThan(50_000_000);
    expect(calculateGratuity(100000, 15).totalGratuity).toBeCloseTo(865384.62, 1);

    const apy = calculateApy(25, 5000);
    expect(apy.monthlyContribution).toBe(376);
    expect(apy.snappedPension).toBe(5000);

    const fire = calculateFire({
      currentAge: 30,
      monthlyExpenses: 60000,
      currentCorpus: 2_000_000,
      monthlySip: 50000,
      expectedReturnPct: 12,
      inflationPct: 6
    });
    expect(fire.fireNumber).toBe(18_000_000);
    expect(fire.yearsToFire).toBeGreaterThan(0);
  });

  it('verifies Trading & Other calculators (11)', () => {
    const brok = calculateBrokerage(100000, 0.03, false);
    expect(brok.totalCharges).toBeCloseTo(130, 2);

    const avg = calculateStockAverage(10, 100, 10, 200);
    expect(avg.averagePrice).toBe(150);

    const xirr = calculateXirr([10000, 20000, 20000], 65000);
    expect(xirr.returnPct).toBeCloseTo(30, 2);

    const margin = calculateMargin(100, 500, 5);
    expect(margin.marginRequired).toBe(10000);

    const sal = calculateSalaryFromCtc(1_800_000, 10, 40, 1800, 200);
    expect(sal.monthlyInHand).toBeGreaterThan(100_000);

    expect(calculateInflation(100000, 6, 10).futurePrice).toBeCloseTo(179084.77, 1);
    expect(calculatePostOfficeMis(900000, 7.4).monthlyIncome).toBeCloseTo(5550, 2);
    expect(calculateScss(3_000_000, 8.2).quarterlyInterest).toBeCloseTo(61500, 2);
  });

  it('guards NaN, Infinity, and negative inputs across calculators', () => {
    expect(calculateSip(Number.NaN, 12, 10).totalValue).toBe(0);
    expect(calculateEmi(Number.POSITIVE_INFINITY, 10, 5).monthlyEmi).toBe(0);
    expect(calculateCapitalGains(-100, 500, 12, true).totalTax).toBe(0);
    expect(calculateApy(65, 5000).monthlyContribution).toBe(0);
    expect(calculateFire({
      currentAge: 30,
      monthlyExpenses: -500,
      currentCorpus: 0,
      monthlySip: 0,
      expectedReturnPct: 12,
      inflationPct: 6
    }).fireNumber).toBe(0);
  });
});
