export interface CagrResult {
  cagrPct: number;
  totalReturnPct: number;
  absoluteProfit: number;
}

export interface BrokerageResult {
  tradeValue: number;
  brokerage: number;
  stt: number;
  totalCharges: number;
  netValue: number;
}

export interface StockAverageResult {
  totalQuantity: number;
  averagePrice: number;
  totalInvestment: number;
}

export interface XirrResult {
  totalInvested: number;
  profit: number;
  returnPct: number;
}

export interface MarginResult {
  marginRequired: number;
  totalExposure: number;
  leverage: number;
}

function allFinite(...values: number[]): boolean {
  return values.every((v) => Number.isFinite(v));
}

/**
 * Compound Annual Growth Rate (CAGR) — matches Android CagrCalculator.kt.
 */
export function calculateCagr(
  initialValue: number,
  finalValue: number,
  years: number
): CagrResult {
  if (
    !allFinite(initialValue, finalValue, years) ||
    initialValue <= 0 ||
    finalValue < 0 ||
    years <= 0
  ) {
    return { cagrPct: 0, totalReturnPct: 0, absoluteProfit: 0 };
  }

  const cagrPct = (Math.pow(finalValue / initialValue, 1 / years) - 1) * 100;
  const totalReturnPct = ((finalValue - initialValue) / initialValue) * 100;
  return {
    cagrPct,
    totalReturnPct,
    absoluteProfit: finalValue - initialValue
  };
}

/**
 * Stock Brokerage & STT — matches Android BrokerageCalculator.kt.
 */
export function calculateBrokerage(
  tradeValue: number,
  brokerageRate = 0.03,
  isIntraday = false
): BrokerageResult {
  if (!allFinite(tradeValue, brokerageRate) || tradeValue <= 0 || brokerageRate < 0) {
    return { tradeValue: 0, brokerage: 0, stt: 0, totalCharges: 0, netValue: 0 };
  }
  const brokerage = tradeValue * (brokerageRate / 100);
  const stt = isIntraday ? tradeValue * 0.00025 : tradeValue * 0.001;
  const totalCharges = brokerage + stt;
  return {
    tradeValue,
    brokerage,
    stt,
    totalCharges,
    netValue: Math.max(0, tradeValue - totalCharges)
  };
}

/**
 * Stock Average Price — matches Android StockAverageCalculator.kt.
 */
export function calculateStockAverage(
  firstQuantity: number,
  firstPrice: number,
  secondQuantity: number,
  secondPrice: number
): StockAverageResult {
  if (
    !allFinite(firstQuantity, firstPrice, secondQuantity, secondPrice) ||
    firstQuantity < 0 ||
    secondQuantity < 0 ||
    firstPrice < 0 ||
    secondPrice < 0 ||
    firstQuantity + secondQuantity <= 0
  ) {
    return { totalQuantity: 0, averagePrice: 0, totalInvestment: 0 };
  }

  const totalQuantity = firstQuantity + secondQuantity;
  const totalInvestment = firstQuantity * firstPrice + secondQuantity * secondPrice;
  return {
    totalQuantity,
    averagePrice: totalInvestment / totalQuantity,
    totalInvestment
  };
}

/**
 * Simplified XIRR / Cashflow Return — matches Android XirrCalculator.kt.
 */
export function calculateXirr(investments: number[], returns: number): XirrResult {
  if (
    !Number.isFinite(returns) ||
    returns < 0 ||
    investments.length === 0 ||
    investments.some((x) => !Number.isFinite(x) || x < 0)
  ) {
    return { totalInvested: 0, profit: 0, returnPct: 0 };
  }

  const totalInvested = investments.reduce((acc, v) => acc + v, 0);
  if (totalInvested <= 0) return { totalInvested: 0, profit: 0, returnPct: 0 };

  const profit = returns - totalInvested;
  return {
    totalInvested,
    profit,
    returnPct: (profit / totalInvested) * 100
  };
}

/**
 * Trading Margin & Leverage — matches Android MarginCalculator.kt.
 */
export function calculateMargin(
  quantity: number,
  price: number,
  leverage = 5
): MarginResult {
  if (!allFinite(quantity, price, leverage) || quantity <= 0 || price <= 0 || leverage <= 0) {
    return { marginRequired: 0, totalExposure: 0, leverage: 0 };
  }
  const totalExposure = quantity * price;
  return {
    marginRequired: totalExposure / leverage,
    totalExposure,
    leverage
  };
}
