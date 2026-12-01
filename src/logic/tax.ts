export interface TaxResult {
  grossIncome: number;
  taxPayable: number;
  netIncome: number;
}

export interface GstResult {
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
}

export interface HraResult {
  hraReceived: number;
  exemptAmount: number;
  taxableHra: number;
}

export interface TdsResult {
  grossAmount: number;
  tdsDeducted: number;
  netAmount: number;
}

export interface CapitalGainsResult {
  capitalGain: number;
  taxableGain: number;
  totalTax: number;
  netProceeds: number;
  isLongTerm: boolean;
  baseRatePercent: number;
}

export interface FreelanceTaxResult {
  grossReceipts: number;
  presumptiveTaxableIncome: number;
  estimatedTax: number;
  effectiveTaxRatePct: number;
  annualTakeHome: number;
  monthlyTakeHome: number;
  postTaxHourlyRate: number;
  taxSavedVsRegular: number;
  exceeds44AdaLimit: boolean;
}

const HEALTH_EDUCATION_CESS = 1.04;

function allFinite(...values: number[]): boolean {
  return values.every((v) => Number.isFinite(v));
}

/**
 * FY26 New Regime business/non-salaried tax (without salaried ₹75K standard deduction).
 */
export function calculateFy26NewRegimeBusiness(taxableIncome: number): number {
  if (!Number.isFinite(taxableIncome) || taxableIncome <= 0) return 0;
  const taxable = Math.max(0, taxableIncome);
  if (taxable <= 1_200_000) return 0;

  const bands: [number, number][] = [
    [400_000, 0],
    [400_000, 0.05],
    [400_000, 0.1],
    [400_000, 0.15],
    [400_000, 0.2],
    [400_000, 0.25]
  ];

  let slabTax = 0;
  let remaining = taxable;
  for (const [bandWidth, rate] of bands) {
    const slice = Math.min(remaining, bandWidth);
    slabTax += slice * rate;
    remaining -= slice;
    if (remaining <= 0) break;
  }
  if (remaining > 0) {
    slabTax += remaining * 0.3;
  }

  const marginalCap = Math.max(0, taxable - 1_200_000);
  const taxAfterRelief = taxable <= 1_275_000 ? Math.min(slabTax, marginalCap) : slabTax;
  return taxAfterRelief * HEALTH_EDUCATION_CESS;
}

/**
 * Old Regime Income Tax (Sec 87A rebate up to ₹5L taxable + 4% cess) — matches Android IncomeTaxCalculator.kt.
 */
export function calculateIncomeTaxOld(annualIncome: number, deductions = 0): TaxResult {
  if (!allFinite(annualIncome, deductions) || annualIncome <= 0) {
    return { grossIncome: 0, taxPayable: 0, netIncome: 0 };
  }
  const safeDeductions = Math.max(0, deductions);
  const taxableIncome = Math.max(0, annualIncome - safeDeductions);

  let slabTax = 0;
  if (taxableIncome <= 500_000) {
    slabTax = 0;
  } else if (taxableIncome <= 1_000_000) {
    slabTax = 12_500 + (taxableIncome - 500_000) * 0.2;
  } else {
    slabTax = 12_500 + 100_000 + (taxableIncome - 1_000_000) * 0.3;
  }

  const taxPayable = slabTax * HEALTH_EDUCATION_CESS;
  return {
    grossIncome: annualIncome,
    taxPayable,
    netIncome: Math.max(0, annualIncome - taxPayable)
  };
}

/**
 * FY26 New Regime Income Tax (with ₹75,000 standard deduction) — matches Android IncomeTaxCalculator.kt.
 */
export function calculateIncomeTaxNewFy26(annualIncome: number): TaxResult {
  if (!Number.isFinite(annualIncome) || annualIncome <= 0) {
    return { grossIncome: 0, taxPayable: 0, netIncome: 0 };
  }
  const taxable = Math.max(0, annualIncome - 75_000);
  const taxPayable = calculateFy26NewRegimeBusiness(taxable);
  return {
    grossIncome: annualIncome,
    taxPayable,
    netIncome: Math.max(0, annualIncome - taxPayable)
  };
}

/**
 * GST (Inclusive / Exclusive) — matches Android GstCalculator.kt.
 */
export function calculateGst(amount: number, gstRate = 18, isInclusive = false): GstResult {
  if (!allFinite(amount, gstRate) || amount <= 0 || gstRate < 0) {
    return { baseAmount: 0, gstAmount: 0, totalAmount: 0 };
  }
  const divisor = 1 + gstRate / 100;
  if (divisor <= 0) return { baseAmount: 0, gstAmount: 0, totalAmount: 0 };

  if (isInclusive) {
    const baseAmount = amount / divisor;
    return { baseAmount, gstAmount: amount - baseAmount, totalAmount: amount };
  }
  const gstAmount = amount * (gstRate / 100);
  return { baseAmount: amount, gstAmount, totalAmount: amount + gstAmount };
}

/**
 * HRA Exemption — matches Android HraCalculator.kt.
 */
export function calculateHra(
  basicSalary: number,
  hraReceived: number,
  rentPaid: number,
  isMetroCity: boolean
): HraResult {
  if (!allFinite(basicSalary, hraReceived, rentPaid)) {
    return { hraReceived: 0, exemptAmount: 0, taxableHra: 0 };
  }
  const safeBasic = Math.max(0, basicSalary);
  const safeHra = Math.max(0, hraReceived);
  const safeRent = Math.max(0, rentPaid);
  const metroPct = isMetroCity ? 0.5 : 0.4;

  const exemptAmount = Math.max(
    0,
    Math.min(safeHra, Math.max(0, safeRent - 0.1 * safeBasic), metroPct * safeBasic)
  );
  const taxableHra = Math.max(0, safeHra - exemptAmount);
  return { hraReceived: safeHra, exemptAmount, taxableHra };
}

/**
 * Tax Deducted at Source (TDS) — matches Android TdsCalculator.kt.
 */
export function calculateTds(amount: number, tdsRate = 10): TdsResult {
  if (!allFinite(amount, tdsRate) || amount <= 0 || tdsRate < 0) {
    return { grossAmount: 0, tdsDeducted: 0, netAmount: 0 };
  }
  const clampedRate = Math.min(100, Math.max(0, tdsRate));
  const tdsDeducted = amount * (clampedRate / 100);
  return {
    grossAmount: amount,
    tdsDeducted,
    netAmount: Math.max(0, amount - tdsDeducted)
  };
}

/**
 * FY26 Capital Gains Tax — matches Android CapitalGainsCalculator.kt.
 */
export function calculateCapitalGains(
  purchaseValue: number,
  saleValue: number,
  holdingMonths: number,
  isEquity = true
): CapitalGainsResult {
  if (
    !allFinite(purchaseValue, saleValue, holdingMonths) ||
    purchaseValue < 0 ||
    saleValue < 0 ||
    holdingMonths < 0
  ) {
    return {
      capitalGain: 0,
      taxableGain: 0,
      totalTax: 0,
      netProceeds: 0,
      isLongTerm: false,
      baseRatePercent: 0
    };
  }

  const gain = saleValue - purchaseValue;
  const isLongTerm = isEquity ? holdingMonths >= 12 : holdingMonths >= 24;

  if (gain <= 0) {
    return {
      capitalGain: gain,
      taxableGain: 0,
      totalTax: 0,
      netProceeds: saleValue,
      isLongTerm,
      baseRatePercent: 0
    };
  }

  let baseRatePercent = 30;
  let taxableGain = gain;
  if (isEquity && isLongTerm) {
    baseRatePercent = 12.5;
    taxableGain = Math.max(0, gain - 125_000);
  } else if (isEquity) {
    baseRatePercent = 20;
  } else if (isLongTerm) {
    baseRatePercent = 12.5;
  }

  const totalTax = taxableGain * (baseRatePercent / 100) * HEALTH_EDUCATION_CESS;
  return {
    capitalGain: gain,
    taxableGain,
    totalTax,
    netProceeds: Math.max(0, saleValue - totalTax),
    isLongTerm,
    baseRatePercent
  };
}

/**
 * Section 44ADA Freelance Tax — matches Android FreelanceTaxCalculator.kt.
 */
export function calculateFreelanceTax(
  annualGrossReceipts: number,
  billableHoursPerWeek = 30,
  workingWeeksPerYear = 48
): FreelanceTaxResult {
  if (
    !allFinite(annualGrossReceipts, billableHoursPerWeek, workingWeeksPerYear) ||
    annualGrossReceipts <= 0
  ) {
    return {
      grossReceipts: 0,
      presumptiveTaxableIncome: 0,
      estimatedTax: 0,
      effectiveTaxRatePct: 0,
      annualTakeHome: 0,
      monthlyTakeHome: 0,
      postTaxHourlyRate: 0,
      taxSavedVsRegular: 0,
      exceeds44AdaLimit: false
    };
  }

  const exceeds44AdaLimit = annualGrossReceipts > 7_500_000;
  const presumptiveTaxableIncome = annualGrossReceipts * 0.5;
  const estimatedTax = calculateFy26NewRegimeBusiness(presumptiveTaxableIncome);
  const regularTax = calculateFy26NewRegimeBusiness(annualGrossReceipts);
  const taxSavedVsRegular = Math.max(0, regularTax - estimatedTax);

  const effectiveTaxRatePct = (estimatedTax / annualGrossReceipts) * 100;
  const annualTakeHome = Math.max(0, annualGrossReceipts - estimatedTax);
  const monthlyTakeHome = annualTakeHome / 12;
  const totalBillableHours = Math.max(0, billableHoursPerWeek) * Math.max(0, workingWeeksPerYear);
  const postTaxHourlyRate = totalBillableHours > 0 ? annualTakeHome / totalBillableHours : 0;

  return {
    grossReceipts: annualGrossReceipts,
    presumptiveTaxableIncome,
    estimatedTax,
    effectiveTaxRatePct,
    annualTakeHome,
    monthlyTakeHome,
    postTaxHourlyRate,
    taxSavedVsRegular,
    exceeds44AdaLimit
  };
}
