export interface InterestResult {
  principal: number;
  interest: number;
  totalAmount: number;
}

export interface SalaryCtcResult {
  annualCtc: number;
  monthlyGross: number;
  monthlyPf: number;
  monthlyProfTax: number;
  monthlyIncomeTax: number;
  monthlyInHand: number;
  annualInHand: number;
}

export interface InflationResult {
  currentPrice: number;
  costIncrease: number;
  futurePrice: number;
}

export interface PostOfficeMisResult {
  investment: number;
  monthlyIncome: number;
  totalIncome5Years: number;
}

export interface ScssResult {
  investment: number;
  quarterlyInterest: number;
  totalInterest5Years: number;
  maturityValue: number;
}

import { calculateIncomeTaxNewFy26 } from './tax';

function allFinite(...values: number[]): boolean {
  return values.every((v) => Number.isFinite(v));
}

/**
 * Simple Interest — matches Android SimpleInterestCalculator.kt.
 */
export function calculateSimpleInterest(
  principal: number,
  rate: number,
  timeYears: number
): InterestResult {
  if (!allFinite(principal, rate, timeYears) || principal <= 0 || rate < 0 || timeYears < 0) {
    return { principal: 0, interest: 0, totalAmount: 0 };
  }
  const interest = (principal * rate * timeYears) / 100;
  return { principal, interest, totalAmount: principal + interest };
}

/**
 * Compound Interest — matches Android CompoundInterestCalculator.kt.
 */
export function calculateCompoundInterest(
  principal: number,
  rate: number,
  timeYears: number,
  compoundingFrequency = 1
): InterestResult {
  if (
    !allFinite(principal, rate, timeYears, compoundingFrequency) ||
    principal <= 0 ||
    rate < 0 ||
    timeYears < 0
  ) {
    return { principal: 0, interest: 0, totalAmount: 0 };
  }
  const r = rate / 100;
  const n = Math.max(1, Math.floor(compoundingFrequency));
  const totalAmount = principal * Math.pow(1 + r / n, n * timeYears);
  return { principal, interest: totalAmount - principal, totalAmount };
}

/**
 * CTC to Monthly In-Hand Salary — matches Android SalaryCalculator.kt.
 */
export function calculateSalaryFromCtc(
  annualCtc: number,
  variableBonusPct = 0,
  basicPctOfFixed = 40,
  pfMonthlyCap = 1800,
  monthlyProfTax = 200
): SalaryCtcResult {
  if (
    !allFinite(annualCtc, variableBonusPct, basicPctOfFixed, pfMonthlyCap, monthlyProfTax) ||
    annualCtc <= 0
  ) {
    return {
      annualCtc: 0,
      monthlyGross: 0,
      monthlyPf: 0,
      monthlyProfTax: 0,
      monthlyIncomeTax: 0,
      monthlyInHand: 0,
      annualInHand: 0
    };
  }

  const safeBonusPct = Math.min(50, Math.max(0, variableBonusPct));
  const safeBasicPct = Math.min(70, Math.max(20, basicPctOfFixed));
  const safePfCap = Math.max(0, pfMonthlyCap);
  const safeMonthlyPt = Math.max(0, monthlyProfTax);

  const fixedCtc = annualCtc * (1 - safeBonusPct / 100);
  const annualBasic = fixedCtc * (safeBasicPct / 100);
  const rawMonthlyPf = (annualBasic / 12) * 0.12;
  const monthlyPf = safePfCap <= 0 ? 0 : Math.min(rawMonthlyPf, safePfCap);
  const employerAnnualPf = monthlyPf * 12;

  const taxableGross = Math.max(0, fixedCtc - employerAnnualPf);
  const annualIncomeTax = calculateIncomeTaxNewFy26(taxableGross).taxPayable;

  const monthlyGross = taxableGross / 12;
  const monthlyIncomeTax = annualIncomeTax / 12;
  const monthlyInHand = Math.max(0, monthlyGross - monthlyPf - safeMonthlyPt - monthlyIncomeTax);

  return {
    annualCtc,
    monthlyGross,
    monthlyPf,
    monthlyProfTax: safeMonthlyPt,
    monthlyIncomeTax,
    monthlyInHand,
    annualInHand: monthlyInHand * 12
  };
}

/**
 * Inflation Impact — matches Android InflationCalculator.kt.
 */
export function calculateInflation(
  currentPrice: number,
  inflationRate: number,
  years: number
): InflationResult {
  if (!allFinite(currentPrice, inflationRate, years) || currentPrice <= 0 || inflationRate < 0 || years < 0) {
    return { currentPrice: 0, costIncrease: 0, futurePrice: 0 };
  }
  const futurePrice = currentPrice * Math.pow(1 + inflationRate / 100, years);
  return { currentPrice, costIncrease: futurePrice - currentPrice, futurePrice };
}

/**
 * Post Office Monthly Income Scheme (MIS) — matches Android PostOfficeMisCalculator.kt.
 */
export function calculatePostOfficeMis(
  investment: number,
  interestRate = 7.4
): PostOfficeMisResult {
  if (!allFinite(investment, interestRate) || investment <= 0 || interestRate < 0) {
    return { investment: 0, monthlyIncome: 0, totalIncome5Years: 0 };
  }
  const monthlyIncome = (investment * (interestRate / 100)) / 12;
  return {
    investment,
    monthlyIncome,
    totalIncome5Years: monthlyIncome * 12 * 5
  };
}

/**
 * Senior Citizens Savings Scheme (SCSS) — matches Android ScssCalculator.kt.
 */
export function calculateScss(investment: number, interestRate = 8.2): ScssResult {
  if (!allFinite(investment, interestRate) || investment <= 0 || interestRate < 0) {
    return { investment: 0, quarterlyInterest: 0, totalInterest5Years: 0, maturityValue: 0 };
  }
  const quarterlyInterest = (investment * (interestRate / 100)) / 4;
  const totalInterest5Years = quarterlyInterest * 4 * 5;
  return {
    investment,
    quarterlyInterest,
    totalInterest5Years,
    maturityValue: investment + totalInterest5Years
  };
}
