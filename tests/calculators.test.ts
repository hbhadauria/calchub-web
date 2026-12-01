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

  it('verifies SIP, Lumpsum, FD, EMI, CAGR, SI, CI parity vectors', () => {
    for (const tc of testVectors.vectors.sip) {
      const res = calculateSip(tc.input.monthlyInvestment, tc.input.expectedReturnRate, tc.input.timePeriodYears);
      expect(res.investedAmount, tc.name).toBeCloseTo(tc.expected.investedAmount, 2);
      expect(res.estimatedReturns, tc.name).toBeCloseTo(tc.expected.estimatedReturns, 2);
      expect(res.totalValue, tc.name).toBeCloseTo(tc.expected.totalValue, 2);
    }
    for (const tc of testVectors.vectors.lumpsum) {
      const res = calculateLumpsum(tc.input.totalInvestment, tc.input.expectedReturnRate, tc.input.timePeriodYears);
      expect(Math.abs(res.totalValue - tc.expected.totalValue), tc.name).toBeLessThanOrEqual(tolerance);
    }
    for (const tc of testVectors.vectors.fd) {
      const res = calculateFd(tc.input.totalInvestment, tc.input.rateOfInterest, tc.input.timePeriodYears, tc.input.compoundingFrequency);
      expect(Math.abs(res.totalValue - tc.expected.totalValue), tc.name).toBeLessThanOrEqual(tolerance);
    }
    for (const tc of testVectors.vectors.emi) {
      const res = calculateEmi(tc.input.loanAmount, tc.input.interestRate, tc.input.tenureYears);
      expect(Math.abs(res.monthlyEmi - tc.expected.monthlyEmi), tc.name).toBeLessThanOrEqual(tolerance);
    }
    for (const tc of testVectors.vectors.cagr) {
      const res = calculateCagr(tc.input.initialValue, tc.input.finalValue, tc.input.years);
      expect(Math.abs(res.cagrPct - tc.expected.cagrPct), tc.name).toBeLessThanOrEqual(tolerance);
    }
    for (const tc of testVectors.vectors['simple-interest']) {
      const res = calculateSimpleInterest(tc.input.principal, tc.input.rate, tc.input.timeYears);
      expect(res.totalAmount, tc.name).toBeCloseTo(tc.expected.totalAmount, 2);
    }
    for (const tc of testVectors.vectors['compound-interest']) {
      const res = calculateCompoundInterest(tc.input.principal, tc.input.rate, tc.input.timeYears, tc.input.compoundingFrequency);
      expect(Math.abs(res.totalAmount - tc.expected.totalAmount), tc.name).toBeLessThanOrEqual(tolerance);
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
