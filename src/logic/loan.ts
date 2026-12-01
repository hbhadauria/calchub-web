export interface EmiResult {
  monthlyEmi: number;
  totalInterest: number;
  totalPayable: number;
}

export interface AmortizationYear {
  year: number;
  principalPaid: number;
  interestPaid: number;
  remainingBalance: number;
}

export interface FlatVsReducingResult {
  flatEmi: number;
  reducingEmi: number;
  monthlyDifference: number;
  totalSaved: number;
}

export interface LoanPrepaymentResult {
  baseEmi: number;
  baseTotalInterest: number;
  newTotalInterest: number;
  interestSaved: number;
  baseMonths: number;
  newMonths: number;
  monthsSaved: number;
}

export interface CreditCardPayoffResult {
  fixedMonths: number;
  fixedTotalInterest: number;
  fixedTotalPaid: number;
  minDueMonths: number;
  minDueTotalInterest: number;
  minDueTotalPaid: number;
  interestSaved: number;
  willPayOffFixed: boolean;
}

export interface BuyVsRentInput {
  propertyPrice: number;
  downPaymentPct: number;
  loanRatePct: number;
  tenureYears: number;
  monthlyRent: number;
  rentEscalationPct: number;
  propertyAppreciationPct: number;
  sipReturnPct: number;
}

export interface BuyVsRentResult {
  buyNetWealth: number;
  rentInvestNetWealth: number;
  monthlyEmi: number;
  futurePropertyValue: number;
  totalRentPaid: number;
  wealthDifference: number;
  isBuyingBetter: boolean;
}

function allFinite(...values: number[]): boolean {
  return values.every((v) => Number.isFinite(v));
}

/**
 * Equated Monthly Installment (EMI) — matches Android EmiCalculator.kt.
 */
export function calculateEmi(
  loanAmount: number,
  interestRate: number,
  tenureYears: number
): EmiResult {
  if (
    !allFinite(loanAmount, interestRate, tenureYears) ||
    loanAmount <= 0 ||
    tenureYears <= 0 ||
    interestRate < 0
  ) {
    return { monthlyEmi: 0, totalInterest: 0, totalPayable: 0 };
  }

  const n = tenureYears * 12;
  const monthlyEmi =
    interestRate === 0
      ? loanAmount / n
      : (() => {
          const r = interestRate / 12 / 100;
          const factor = Math.pow(1 + r, n);
          return (loanAmount * r * factor) / (factor - 1);
        })();

  const totalPayable = monthlyEmi * n;
  return {
    monthlyEmi,
    totalInterest: totalPayable - loanAmount,
    totalPayable
  };
}

/**
 * Yearly amortization schedule — matches Android LoanScheduleCalculator.kt.
 */
export function computeAmortizationSchedule(
  principal: number,
  annualInterestRate: number,
  tenureYears: number
): AmortizationYear[] {
  const years = Math.floor(tenureYears);
  if (
    !allFinite(principal, annualInterestRate, tenureYears) ||
    principal <= 0 ||
    years <= 0 ||
    annualInterestRate < 0
  ) {
    return [];
  }

  const { monthlyEmi } = calculateEmi(principal, annualInterestRate, years);
  if (monthlyEmi <= 0) return [];

  const r = Math.max(0, annualInterestRate / 12 / 100);
  let balance = principal;
  const rows: AmortizationYear[] = [];

  for (let yr = 1; yr <= years; yr++) {
    let yrPrin = 0;
    let yrIntr = 0;
    for (let m = 1; m <= 12; m++) {
      if (balance <= 0) break;
      const intr = balance * r;
      const prin = Math.min(balance, Math.max(0, monthlyEmi - intr));
      yrPrin += prin;
      yrIntr += intr;
      balance -= prin;
    }
    rows.push({
      year: yr,
      principalPaid: yrPrin,
      interestPaid: yrIntr,
      remainingBalance: Math.max(0, balance)
    });
  }
  return rows;
}

/**
 * Flat Rate vs. Reducing Balance comparison — matches Android FlatVsReducingCalculator.kt.
 */
export function calculateFlatVsReducing(
  loanAmount: number,
  flatRate: number,
  tenureYears: number
): FlatVsReducingResult {
  if (
    !allFinite(loanAmount, flatRate, tenureYears) ||
    loanAmount <= 0 ||
    tenureYears <= 0 ||
    flatRate < 0
  ) {
    return { flatEmi: 0, reducingEmi: 0, monthlyDifference: 0, totalSaved: 0 };
  }

  const n = tenureYears * 12;
  const totalInterestFlat = loanAmount * (flatRate / 100) * tenureYears;
  const flatEmi = (loanAmount + totalInterestFlat) / n;
  const reducingEmi = calculateEmi(loanAmount, flatRate, tenureYears).monthlyEmi;
  const monthlyDifference = flatEmi - reducingEmi;

  return {
    flatEmi,
    reducingEmi,
    monthlyDifference,
    totalSaved: Math.max(0, monthlyDifference * n)
  };
}

/**
 * Loan Prepayment savings — matches Android LoanPrepaymentCalculator.kt.
 */
export function calculateLoanPrepayment(
  loanAmount: number,
  interestRate: number,
  tenureYears: number,
  extraMonthlyPayment = 0,
  lumpSumPrepayment = 0,
  lumpSumAtMonth = 12
): LoanPrepaymentResult {
  if (
    !allFinite(
      loanAmount,
      interestRate,
      tenureYears,
      extraMonthlyPayment,
      lumpSumPrepayment,
      lumpSumAtMonth
    ) ||
    loanAmount <= 0 ||
    tenureYears <= 0 ||
    interestRate < 0 ||
    extraMonthlyPayment < 0 ||
    lumpSumPrepayment < 0
  ) {
    return {
      baseEmi: 0,
      baseTotalInterest: 0,
      newTotalInterest: 0,
      interestSaved: 0,
      baseMonths: 0,
      newMonths: 0,
      monthsSaved: 0
    };
  }

  const { monthlyEmi: baseEmi, totalInterest: baseTotalInterest } = calculateEmi(
    loanAmount,
    interestRate,
    tenureYears
  );
  const baseMonths = Math.max(1, Math.round(tenureYears * 12));
  const r = interestRate / 12 / 100;
  const lumpMonth = Math.max(1, Math.floor(lumpSumAtMonth));

  let balance = loanAmount;
  let newTotalInterest = 0;
  let newMonths = 0;

  for (let m = 1; m <= baseMonths; m++) {
    if (balance <= 0.01) break;
    newMonths = m;
    const intr = balance * r;
    const scheduledPrin = Math.max(0, baseEmi - intr);
    const lump = lumpSumPrepayment > 0 && m === lumpMonth ? lumpSumPrepayment : 0;
    const totalPrin = Math.min(balance, Math.max(0, scheduledPrin + extraMonthlyPayment + lump));
    balance -= totalPrin;
    newTotalInterest += intr;
  }

  return {
    baseEmi,
    baseTotalInterest,
    newTotalInterest,
    interestSaved: Math.max(0, baseTotalInterest - newTotalInterest),
    baseMonths,
    newMonths,
    monthsSaved: Math.max(0, baseMonths - newMonths)
  };
}

/**
 * Credit Card Fixed vs. Minimum-Due payoff — matches Android CreditCardCalculator.kt.
 */
export function calculateCreditCardPayoff(
  balance: number,
  annualInterestRate: number,
  monthlyPayment: number,
  minDuePercent = 5
): CreditCardPayoffResult {
  const MAX_MONTHS = 600;
  const MIN_DUE_FLOOR = 200;

  if (
    !allFinite(balance, annualInterestRate, monthlyPayment, minDuePercent) ||
    balance <= 0 ||
    annualInterestRate < 0 ||
    monthlyPayment <= 0 ||
    minDuePercent <= 0
  ) {
    return {
      fixedMonths: 0,
      fixedTotalInterest: 0,
      fixedTotalPaid: 0,
      minDueMonths: 0,
      minDueTotalInterest: 0,
      minDueTotalPaid: 0,
      interestSaved: 0,
      willPayOffFixed: false
    };
  }

  const monthlyRate = annualInterestRate / 12 / 100;
  const firstMonthInterest = balance * monthlyRate;
  const willPayOffFixed = monthlyPayment > firstMonthInterest;

  let fixedBal = balance;
  let fixedMonths = 0;
  let fixedTotalInterest = 0;
  let fixedTotalPaid = 0;

  if (willPayOffFixed) {
    for (let m = 1; m <= MAX_MONTHS; m++) {
      if (fixedBal <= 0.01) break;
      fixedMonths = m;
      const intr = fixedBal * monthlyRate;
      const payment = Math.min(monthlyPayment, fixedBal + intr);
      fixedBal = Math.max(0, fixedBal + intr - payment);
      fixedTotalInterest += intr;
      fixedTotalPaid += payment;
    }
  } else {
    fixedMonths = MAX_MONTHS;
    fixedTotalInterest = firstMonthInterest * MAX_MONTHS;
    fixedTotalPaid = monthlyPayment * MAX_MONTHS;
  }

  let minBal = balance;
  let minDueMonths = 0;
  let minDueTotalInterest = 0;
  let minDueTotalPaid = 0;
  const minFrac = minDuePercent / 100;

  for (let m = 1; m <= MAX_MONTHS; m++) {
    if (minBal <= 0.01) break;
    minDueMonths = m;
    const intr = minBal * monthlyRate;
    const due = Math.max((minBal + intr) * minFrac, MIN_DUE_FLOOR);
    const payment = Math.min(due, minBal + intr);
    minBal = Math.max(0, minBal + intr - payment);
    minDueTotalInterest += intr;
    minDueTotalPaid += payment;
  }

  const interestSaved = willPayOffFixed ? Math.max(0, minDueTotalInterest - fixedTotalInterest) : 0;

  return {
    fixedMonths,
    fixedTotalInterest,
    fixedTotalPaid,
    minDueMonths,
    minDueTotalInterest,
    minDueTotalPaid,
    interestSaved,
    willPayOffFixed
  };
}

/**
 * Buy vs. Rent comparison — matches Android BuyVsRentCalculator.kt.
 */
export function calculateBuyVsRent(input: BuyVsRentInput): BuyVsRentResult {
  const {
    propertyPrice,
    downPaymentPct,
    loanRatePct,
    tenureYears,
    monthlyRent,
    rentEscalationPct,
    propertyAppreciationPct,
    sipReturnPct
  } = input;

  if (
    !allFinite(
      propertyPrice,
      downPaymentPct,
      loanRatePct,
      tenureYears,
      monthlyRent,
      rentEscalationPct,
      propertyAppreciationPct,
      sipReturnPct
    ) ||
    propertyPrice <= 0 ||
    tenureYears <= 0 ||
    loanRatePct < 0 ||
    monthlyRent < 0 ||
    rentEscalationPct < 0 ||
    propertyAppreciationPct < 0 ||
    sipReturnPct < 0
  ) {
    return {
      buyNetWealth: 0,
      rentInvestNetWealth: 0,
      monthlyEmi: 0,
      futurePropertyValue: 0,
      totalRentPaid: 0,
      wealthDifference: 0,
      isBuyingBetter: false
    };
  }

  const safeTenure = Math.min(40, Math.max(1, Math.floor(tenureYears)));
  const safeDownPct = Math.min(100, Math.max(0, downPaymentPct));
  const downPayment = (propertyPrice * safeDownPct) / 100;
  const loanAmount = Math.max(0, propertyPrice - downPayment);
  const monthlyEmi =
    loanAmount > 0 ? calculateEmi(loanAmount, loanRatePct, safeTenure).monthlyEmi : 0;

  const futurePropertyValue = propertyPrice * Math.pow(1 + propertyAppreciationPct / 100, safeTenure);
  const buyNetWealth = futurePropertyValue;

  const monthlySipRate = sipReturnPct / 1200;
  let investPortfolio = downPayment;
  let totalRentPaid = 0;
  const totalMonths = safeTenure * 12;

  for (let month = 0; month < totalMonths; month++) {
    const yearIdx = Math.floor(month / 12);
    const currentRent = monthlyRent * Math.pow(1 + rentEscalationPct / 100, yearIdx);
    totalRentPaid += currentRent;
    const monthlySurplus = monthlyEmi - currentRent;
    investPortfolio = Math.max(0, investPortfolio * (1 + monthlySipRate) + monthlySurplus);
  }

  return {
    buyNetWealth,
    rentInvestNetWealth: investPortfolio,
    monthlyEmi,
    futurePropertyValue,
    totalRentPaid,
    wealthDifference: Math.abs(buyNetWealth - investPortfolio),
    isBuyingBetter: buyNetWealth >= investPortfolio
  };
}
