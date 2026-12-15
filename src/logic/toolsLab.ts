import { calculateSip } from './calculators';

export interface InrConversionResult {
  lakhs: number;
  crores: number;
  millions: number;
  usdApprox: number;
  words: string;
}

export interface WealthRulesResult {
  years2x: number;
  years3x: number;
  years4x: number;
  realReturnPct: number;
}

export interface SipVsPrepayResult {
  investedTotal: number;
  sipGain: number;
  sipFinal: number;
  loanInterestSaved: number;
  loanTotalAvoided: number;
  delta: number;
  sipWins: boolean;
}

/**
 * Formats an INR amount into Indian place-value words (Crore, Lakh, Thousand) matching Android ToolsScreen.
 */
export function formatIndianWords(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Zero Rupees';
  const rounded = Math.round(amount);
  const parts: string[] = [];
  let remaining = rounded;

  const crore = Math.floor(remaining / 10_000_000);
  if (crore > 0) {
    parts.push(`${crore} Crore`);
    remaining %= 10_000_000;
  }

  const lakh = Math.floor(remaining / 100_000);
  if (lakh > 0) {
    parts.push(`${lakh} Lakh`);
    remaining %= 100_000;
  }

  const thousand = Math.floor(remaining / 1_000);
  if (thousand > 0) {
    parts.push(`${thousand} Thousand`);
    remaining %= 1_000;
  }

  if (remaining > 0 || parts.length === 0) {
    parts.push(String(remaining));
  }

  return `${parts.join(' ')} Rupees`;
}

export function computeInrConversions(amount: number): InrConversionResult {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return {
    lakhs: safe / 100_000,
    crores: safe / 10_000_000,
    millions: safe / 1_000_000,
    usdApprox: safe / 84,
    words: formatIndianWords(safe)
  };
}

export function computeWealthRules(
  nominalReturnPct: number,
  inflationPct: number
): WealthRulesResult {
  const nominal = Number.isFinite(nominalReturnPct) ? nominalReturnPct : 12;
  const inflation = Number.isFinite(inflationPct) ? inflationPct : 6;
  const safeRate = Math.max(0.5, nominal);
  const denom = 1 + inflation / 100;
  const realReturnPct = denom > 0 ? ((1 + nominal / 100) / denom - 1) * 100 : nominal;
  return {
    years2x: 72 / safeRate,
    years3x: 114 / safeRate,
    years4x: 144 / safeRate,
    realReturnPct
  };
}

export function compareSipVsPrepay(
  monthlySurplus: number,
  horizonYears: number,
  sipReturnRate: number,
  loanInterestRate: number
): SipVsPrepayResult {
  const safeSurplus = Number.isFinite(monthlySurplus) ? Math.max(0, monthlySurplus) : 0;
  const safeYears = Number.isFinite(horizonYears) ? Math.max(1, Math.min(40, horizonYears)) : 1;
  const sipRes = calculateSip(safeSurplus, sipReturnRate, safeYears);
  const prepayRes = calculateSip(safeSurplus, loanInterestRate, safeYears);
  const delta = sipRes.totalValue - prepayRes.totalValue;
  return {
    investedTotal: sipRes.investedAmount,
    sipGain: sipRes.estimatedReturns,
    sipFinal: sipRes.totalValue,
    loanInterestSaved: prepayRes.estimatedReturns,
    loanTotalAvoided: prepayRes.totalValue,
    delta,
    sipWins: delta >= 0
  };
}
