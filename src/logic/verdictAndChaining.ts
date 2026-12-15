import { fmtCompact, type EvaluatedCalculator } from '../data/calculatorSpecs';

export interface ChainedStep {
  targetSlug: string;
  title: string;
  subtitle: string;
  prefillInputs: Record<string, number>;
}

/**
 * Produces a concise 1-line plain-English outcome verdict headline for any calculator result.
 */
export function buildVerdictHeadline(
  slug: string,
  name: string,
  values: Record<string, number>,
  evaluated: EvaluatedCalculator
): string {
  const main = evaluated.primaryFormatted;
  switch (slug) {
    case 'sip': {
      const yrs = Math.round(values.years || 10);
      const gain = evaluated.kpis[1]?.value ?? '';
      return `Investing ${fmtCompact(values.monthly || 0)}/mo for ${yrs}y projects ${main} (${gain} returns).`;
    }
    case 'step-up-sip':
      return `A ${Math.round(values.stepUp || 0)}% annual top-up compounds your SIP to ${main} in ${Math.round(values.years || 10)}y.`;
    case 'goal-sip':
      return `Invest ${main}/mo to hit your ${fmtCompact(values.target || 0)} goal in ${Math.round(values.years || 10)}y.`;
    case 'home-loan-emi':
    case 'emi':
    case 'car-loan-emi':
      return `Monthly EMI is ${main} with ${evaluated.kpis[0]?.value ?? '₹0'} total interest over ${Math.round(values.years || 1)}y.`;
    case 'loan-prepayment':
      return `Prepaying saves ${main} in interest and trims ${evaluated.kpis[0]?.value ?? '0 months'} off your loan.`;
    case 'income-tax': {
      const newTax = evaluated.kpis[0]?.value ?? main;
      const oldTax = evaluated.kpis[1]?.value ?? main;
      return `Best tax outcome: ${main} payable (New: ${newTax} vs Old: ${oldTax}).`;
    }
    case 'salary':
      return `Estimated monthly take-home is ${main} from a ${fmtCompact(values.ctc || 0)} annual CTC.`;
    case 'fire':
      return `Your FIRE target is ${main} — ${evaluated.kpis[0]?.value ?? '0 yrs'} to financial independence.`;
    case 'buy-vs-rent':
      return `${main} leads over ${Math.round(values.years || 15)}y by ${evaluated.kpis[0]?.value ?? '₹0'}.`;
    case 'credit-card-emi':
      return `Fixed monthly payoff saves ${main} vs. minimum-due interest.`;
    case 'freelance-tax':
      return `Section 44ADA keeps ${main}/mo in hand (${evaluated.kpis[2]?.value ?? '₹0'} tax saved).`;
    case 'ppf':
    case 'ssy':
    case 'epf':
    case 'fd':
    case 'rd':
      return `Projected maturity value is ${main} (${evaluated.kpis[1]?.value ?? '₹0'} total interest).`;
    case 'swp':
      return `After ${Math.round(values.years || 10)}y of ${fmtCompact(values.withdrawal || 0)}/mo withdrawals, ${main} remains.`;
    case 'spend-vs-invest':
      return `Redirecting ${fmtCompact(values.monthly || 0)}/mo into SIP builds ${main} over ${Math.round(values.years || 10)}y.`;
    case 'cagr':
      return `Annualized growth rate (CAGR) is ${main} (${evaluated.kpis[1]?.value ?? '₹0'} profit).`;
    case 'capital-gains':
      return `Estimated capital gains tax is ${main} with ${evaluated.kpis[2]?.value ?? '₹0'} net proceeds.`;
    default:
      return `${name}: ${evaluated.primaryLabel} is ${main}.`;
  }
}

/**
 * Suggests 1–2 logical next-step calculators prefilled with relevant active inputs/outputs.
 */
export function getChainedNextSteps(
  slug: string,
  values: Record<string, number>,
  evaluated: EvaluatedCalculator
): ChainedStep[] {
  const num = (key: string, fallback = 0): number => {
    const v = values[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  };

  switch (slug) {
    case 'income-tax': {
      const monthlyTakeHome = Math.max(5000, Math.round((num('income', 1200000) - evaluated.primaryNumeric) / 12));
      const suggestedSip = Math.max(2000, Math.min(100000, Math.round((monthlyTakeHome * 0.25) / 500) * 500));
      return [
        {
          targetSlug: 'sip',
          title: `Invest ${fmtCompact(suggestedSip)}/mo surplus in SIP →`,
          subtitle: 'Model 25% of post-tax monthly cashflow at 12% p.a.',
          prefillInputs: { monthly: suggestedSip, rate: 12, years: 15 }
        },
        {
          targetSlug: 'salary',
          title: 'Break down CTC to monthly in-hand →',
          subtitle: 'See PF, tax, and take-home pay for this income.',
          prefillInputs: { ctc: Math.max(300000, num('income', 1200000)) }
        }
      ];
    }

    case 'salary': {
      const monthlyHand = Math.max(10000, Math.round(evaluated.primaryNumeric));
      const suggestedSip = Math.max(2000, Math.min(100000, Math.round((monthlyHand * 0.2) / 500) * 500));
      return [
        {
          targetSlug: 'sip',
          title: `Invest 20% (${fmtCompact(suggestedSip)}/mo) in SIP →`,
          subtitle: 'Turn monthly take-home pay into long-term wealth.',
          prefillInputs: { monthly: suggestedSip, rate: 12, years: 15 }
        },
        {
          targetSlug: 'income-tax',
          title: 'Compare Old vs. New Tax Regime →',
          subtitle: 'Check if deductions beat FY26 New Regime slabs.',
          prefillInputs: { income: Math.max(300000, num('ctc', 1200000)) }
        }
      ];
    }

    case 'home-loan-emi': {
      const principal = Math.max(100000, num('principal', 5000000));
      const rate = Math.max(1, num('rate', 8.5));
      const years = Math.max(1, num('years', 20));
      const extra = Math.max(2000, Math.round((evaluated.primaryNumeric * 0.15) / 1000) * 1000);
      return [
        {
          targetSlug: 'loan-prepayment',
          title: `Simulate +${fmtCompact(extra)}/mo prepayment →`,
          subtitle: 'See interest saved and years shaved off this exact loan.',
          prefillInputs: { principal, rate, years, extra, lump: 100000 }
        },
        {
          targetSlug: 'buy-vs-rent',
          title: 'Compare Buying vs. Renting →',
          subtitle: 'Test whether renting + SIP beats owning at this rate.',
          prefillInputs: { price: Math.round(principal * 1.25), loanRate: rate, years }
        }
      ];
    }

    case 'emi':
    case 'car-loan-emi': {
      const principal = Math.max(50000, num('principal', 1000000));
      const rate = Math.max(1, num('rate', 9.5));
      const years = Math.max(1, num('years', 5));
      return [
        {
          targetSlug: 'loan-prepayment',
          title: 'Test Loan Prepayment Savings →',
          subtitle: 'Apply extra monthly payments to cut total interest.',
          prefillInputs: { principal, rate, years, extra: 3000, lump: 50000 }
        },
        {
          targetSlug: 'flat-vs-reducing',
          title: 'Check Flat vs. Reducing Rate →',
          subtitle: 'Compare dealer flat-rate quotes against reducing balance.',
          prefillInputs: { principal, rate, years }
        }
      ];
    }

    case 'loan-prepayment':
      return [
        {
          targetSlug: 'sip',
          title: 'Compare vs. Investing Surplus in SIP →',
          subtitle: 'Check if investing extra monthly cash beats loan interest.',
          prefillInputs: { monthly: Math.max(1000, num('extra', 5000)), rate: 12, years: Math.max(1, num('years', 15)) }
        }
      ];

    case 'sip': {
      const monthly = Math.max(500, num('monthly', 10000));
      const rate = Math.max(1, num('rate', 12));
      const years = Math.max(1, num('years', 15));
      return [
        {
          targetSlug: 'step-up-sip',
          title: 'Add +10% Annual Step-Up →',
          subtitle: 'See how annual salary-linked top-ups boost your corpus.',
          prefillInputs: { monthly, stepUp: 10, rate, years }
        },
        {
          targetSlug: 'fire',
          title: 'Check Your FIRE Timeline →',
          subtitle: 'See how soon this monthly SIP reaches financial independence.',
          prefillInputs: { sip: monthly, rate }
        }
      ];
    }

    case 'step-up-sip':
    case 'lumpsum':
    case 'ppf':
    case 'fd':
    case 'mf-returns': {
      const corpus = Math.max(200000, Math.round(evaluated.primaryNumeric));
      const monthlyDraw = Math.max(5000, Math.round((corpus * 0.005) / 1000) * 1000);
      return [
        {
          targetSlug: 'swp',
          title: `Plan ${fmtCompact(monthlyDraw)}/mo SWP Drawdown →`,
          subtitle: 'Test how long this projected corpus sustains monthly income.',
          prefillInputs: { principal: Math.min(100000000, corpus), withdrawal: monthlyDraw, rate: 8, years: 15 }
        }
      ];
    }

    case 'fire':
    case 'retirement':
      return [
        {
          targetSlug: 'goal-sip',
          title: 'Plan Monthly SIP for This Target →',
          subtitle: 'Calculate exact SIP needed to build your independence corpus.',
          prefillInputs: { target: Math.max(500000, Math.min(200000000, Math.round(evaluated.primaryNumeric))), rate: 12, years: 15 }
        }
      ];

    case 'freelance-tax': {
      const surplus = Math.max(5000, Math.min(100000, Math.round((evaluated.primaryNumeric * 0.25) / 500) * 500));
      return [
        {
          targetSlug: 'sip',
          title: `Invest ${fmtCompact(surplus)}/mo in Wealth SIP →`,
          subtitle: 'Compound post-tax freelance savings at 12% p.a.',
          prefillInputs: { monthly: surplus, rate: 12, years: 15 }
        },
        {
          targetSlug: 'ppf',
          title: 'Max Out ₹1.5L Tax-Free PPF →',
          subtitle: 'Build a sovereign tax-free reserve alongside 44ADA.',
          prefillInputs: { yearly: 150000, rate: 7.1, years: 15 }
        }
      ];
    }

    case 'credit-card-emi':
      return [
        {
          targetSlug: 'sip',
          title: 'Redirect Payment to SIP After Payoff →',
          subtitle: 'Turn the freed monthly cashflow into positive compounding.',
          prefillInputs: { monthly: Math.max(1000, Math.min(100000, num('payment', 10000))), rate: 12, years: 10 }
        }
      ];

    case 'spend-vs-invest':
      return [
        {
          targetSlug: 'sip',
          title: 'Start This Monthly SIP →',
          subtitle: 'Lock in the redirected amount in an equity SIP.',
          prefillInputs: {
            monthly: Math.max(500, num('monthly', 5000)),
            rate: Math.max(1, num('rate', 12)),
            years: Math.max(1, num('years', 15))
          }
        }
      ];

    default:
      return [];
  }
}
