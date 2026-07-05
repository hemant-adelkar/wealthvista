import { computeSimplePnL, type MfPnL } from './mfValue'

export function isPropertyAssetType(type: string): boolean {
  return type === 'Home' || type === 'Real Estate'
}

export function displayPropertyAssetType(type: string): string {
  if (type === 'Real Estate') return 'Home'
  return type
}

export type PropertyInputs = {
  purchasePrice: number
  loanAmount: number
  loanOutstanding?: number | null
  emiPaid: number
  maintenancePaid: number
  rentReceived: number
  acquisitionCosts: number
  currentValue: number
  purchaseDate?: string | null
}

export type LoanBreakdown = {
  loanAmount: number
  emiPaid: number
  outstanding: number
  principalRepaid: number
  interestPaid: number
  downPayment: number
  canSplitEmi: boolean
}

export type PropertyMetrics = {
  grossInvested: number
  /** MF-style: down + principal + acquisition + maintenance − rent (interest excluded). */
  totalInvested: number
  netInvested: number
  cashInvested: number
  currentValue: number
  grossPnL: MfPnL | null
  totalInvestedPnL: MfPnL | null
  netPnL: MfPnL | null
  loan: LoanBreakdown | null
  yearsHeld: number
  grossAnnualizedPct: number | null
  totalInvestedAnnualizedPct: number | null
  netAnnualizedPct: number | null
  hasCostAdjustments: boolean
  interestCost: number
}

export type AssetReturnSnapshot = {
  id: string
  name: string
  type: string
  invested: number
  current: number
  returnPct: number
  yearsHeld: number
  annualizedPct: number | null
}

export type PropertyComparison = {
  property: PropertyMetrics
  portfolio: {
    count: number
    weightedReturnPct: number
    weightedAnnualizedPct: number | null
  }
  benchmarks: { label: string; annualizedPct: number }[]
  verdict: 'outperforming' | 'underperforming' | 'inline' | 'insufficient_data'
  verdictText: string
}

const BENCHMARKS = [
  { label: 'Bank FD (typical)', annualizedPct: 7 },
  { label: 'Equity index (long-term avg)', annualizedPct: 12 },
]

function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null
  const trimmed = String(s).split('T')[0]
  const d = new Date(`${trimmed}T12:00:00`)
  return Number.isNaN(d.getTime()) ? null : d
}

export function yearsHeldSince(purchaseDate: string | null | undefined, fallbackDate?: string | null): number {
  const d = parseDate(purchaseDate) || parseDate(fallbackDate)
  if (!d) return 0
  const ms = Date.now() - d.getTime()
  if (ms <= 0) return 0
  return ms / (365.25 * 24 * 60 * 60 * 1000)
}

export function annualizeReturn(totalReturnPct: number, years: number): number | null {
  if (years < 0.08 || !Number.isFinite(totalReturnPct)) return null
  const multiplier = 1 + totalReturnPct / 100
  if (multiplier <= 0) return null
  return (Math.pow(multiplier, 1 / years) - 1) * 100
}

export function computeLoanBreakdown(input: PropertyInputs): LoanBreakdown | null {
  const loanAmount = Math.round(Number(input.loanAmount || 0))
  const emiPaid = Math.round(Number(input.emiPaid || 0))
  const purchasePrice = Math.round(Number(input.purchasePrice || 0))
  if (loanAmount <= 0) return null

  const outstandingRaw = input.loanOutstanding
  const hasOutstanding = outstandingRaw != null && Number(outstandingRaw) >= 0
  const outstanding = hasOutstanding ? Math.round(Number(outstandingRaw)) : 0

  let principalRepaid = 0
  let interestPaid = 0
  let canSplitEmi = false

  if (hasOutstanding && outstanding <= loanAmount) {
    principalRepaid = loanAmount - outstanding
    interestPaid = Math.max(0, emiPaid - principalRepaid)
    canSplitEmi = true
  }

  const downPayment = purchasePrice > loanAmount ? purchasePrice - loanAmount : 0

  return {
    loanAmount,
    emiPaid,
    outstanding: hasOutstanding ? outstanding : 0,
    principalRepaid,
    interestPaid,
    downPayment,
    canSplitEmi,
  }
}

/** MF-style total invested: equity cash in (down + principal repaid) + acquisition + maintenance − rent. Interest is excluded. */
export function computeTotalPropertyInvested(input: PropertyInputs): number {
  const purchasePrice = Number(input.purchasePrice || 0)
  const acquisitionCosts = Number(input.acquisitionCosts || 0)
  const maintenancePaid = Number(input.maintenancePaid || 0)
  const rentReceived = Number(input.rentReceived || 0)
  const loan = computeLoanBreakdown(input)

  if (loan?.canSplitEmi) {
    const equityCash = (loan.downPayment > 0 ? loan.downPayment : 0) + loan.principalRepaid
    return Math.round(equityCash + acquisitionCosts + maintenancePaid - rentReceived)
  }

  if (loan && loan.loanAmount > 0) {
    const equityCash = loan.downPayment > 0
      ? loan.downPayment + Number(input.emiPaid || 0)
      : purchasePrice + Number(input.emiPaid || 0)
    return Math.round(equityCash + acquisitionCosts + maintenancePaid - rentReceived)
  }

  return Math.round(purchasePrice + acquisitionCosts + maintenancePaid - rentReceived)
}

/** True economic cost after interest: down + interest + acquisition + maintenance − rent (legacy net view). */
export function computeNetPropertyInvested(input: PropertyInputs): number {
  const purchasePrice = Number(input.purchasePrice || 0)
  const acquisitionCosts = Number(input.acquisitionCosts || 0)
  const emiPaid = Number(input.emiPaid || 0)
  const maintenancePaid = Number(input.maintenancePaid || 0)
  const rentReceived = Number(input.rentReceived || 0)
  const loan = computeLoanBreakdown(input)

  if (loan?.canSplitEmi) {
    const cashBase = loan.downPayment > 0 ? loan.downPayment : Math.max(0, purchasePrice - loan.loanAmount)
    return Math.round(cashBase + loan.interestPaid + acquisitionCosts + maintenancePaid - rentReceived)
  }

  if (loan && loan.loanAmount > 0 && loan.downPayment > 0) {
    return Math.round(loan.downPayment + emiPaid + acquisitionCosts + maintenancePaid - rentReceived)
  }

  return Math.round(purchasePrice + acquisitionCosts + emiPaid + maintenancePaid - rentReceived)
}

export function computeCashInvested(input: PropertyInputs): number {
  const loan = computeLoanBreakdown(input)
  const maintenancePaid = Number(input.maintenancePaid || 0)
  const acquisitionCosts = Number(input.acquisitionCosts || 0)
  const rentReceived = Number(input.rentReceived || 0)
  if (loan?.canSplitEmi) {
    const cashBase = loan.downPayment > 0 ? loan.downPayment : Math.max(0, Number(input.purchasePrice) - loan.loanAmount)
    return Math.round(cashBase + Number(input.emiPaid || 0) + acquisitionCosts + maintenancePaid - rentReceived)
  }
  return computeTotalPropertyInvested(input)
}

export function computePropertyMetrics(input: PropertyInputs, fallbackDate?: string | null): PropertyMetrics {
  const grossInvested = Math.round(Number(input.purchasePrice || 0))
  const totalInvested = computeTotalPropertyInvested(input)
  const netInvested = computeNetPropertyInvested(input)
  const cashInvested = computeCashInvested(input)
  const currentValue = Math.round(Number(input.currentValue || 0))
  const emiPaid = Number(input.emiPaid || 0)
  const maintenancePaid = Number(input.maintenancePaid || 0)
  const rentReceived = Number(input.rentReceived || 0)
  const acquisitionCosts = Number(input.acquisitionCosts || 0)
  const loan = computeLoanBreakdown(input)
  const interestCost = loan?.canSplitEmi ? loan.interestPaid : 0
  const hasCostAdjustments = emiPaid > 0 || maintenancePaid > 0 || rentReceived > 0
    || acquisitionCosts > 0 || Boolean(loan)
  const years = yearsHeldSince(input.purchaseDate, fallbackDate)

  const grossPnL = grossInvested > 0 && currentValue > 0
    ? computeSimplePnL(grossInvested, currentValue)
    : null
  const totalInvestedPnL = totalInvested > 0 && currentValue > 0
    ? computeSimplePnL(totalInvested, currentValue)
    : null
  const netPnL = netInvested > 0 && currentValue > 0
    ? computeSimplePnL(netInvested, currentValue)
    : null

  const grossAnnualizedPct = grossPnL && years > 0
    ? annualizeReturn(grossPnL.pnlPercent, years)
    : null
  const totalInvestedAnnualizedPct = totalInvestedPnL && years > 0
    ? annualizeReturn(totalInvestedPnL.pnlPercent, years)
    : null
  const netAnnualizedPct = netPnL && years > 0
    ? annualizeReturn(netPnL.pnlPercent, years)
    : null

  return {
    grossInvested,
    totalInvested,
    netInvested,
    cashInvested,
    currentValue,
    grossPnL,
    totalInvestedPnL,
    netPnL,
    loan,
    yearsHeld: years,
    grossAnnualizedPct,
    totalInvestedAnnualizedPct,
    netAnnualizedPct,
    hasCostAdjustments,
    interestCost,
  }
}

function assetHoldYears(asset: { created_at?: string; purchase_date?: string | null }): number {
  return yearsHeldSince(asset.purchase_date, asset.created_at)
}

export function getComparableAssetReturn(asset: any): AssetReturnSnapshot | null {
  const type = asset.type === 'SIP' ? 'Mutual Fund' : asset.type
  if (isPropertyAssetType(type)) return null

  let invested = 0
  let current = Number(asset.value || 0)

  if (type === 'Mutual Fund') {
    const units = Number(asset.units || 0)
    const avg = Number(asset.avg_nav || 0)
    if (units <= 0 || avg <= 0 || current <= 0) return null
    invested = Math.round(units * avg)
  } else if (type === 'Stocks' || type === 'ETF') {
    const qty = Number(asset.quantity || 0)
    const buy = Number(asset.buy_price || 0)
    if (qty <= 0 || buy <= 0 || current <= 0) return null
    invested = Math.round(qty * buy)
  } else if (type === 'Gold') {
    const qty = Number(asset.grams || 0) || Number(asset.quantity || 0)
    const buy = Number(asset.buy_price || 0)
    if (qty <= 0 || buy <= 0 || current <= 0) return null
    invested = Math.round(qty * buy)
  } else {
    return null
  }

  if (invested <= 0) return null
  const returnPct = ((current - invested) / invested) * 100
  const years = assetHoldYears(asset)
  return {
    id: asset.id,
    name: asset.name,
    type,
    invested,
    current,
    returnPct,
    yearsHeld: years,
    annualizedPct: annualizeReturn(returnPct, years),
  }
}

export function computePortfolioComparison(
  propertyInput: PropertyInputs,
  allAssets: any[],
  propertyAssetId?: string,
  propertyFallbackDate?: string | null,
): PropertyComparison {
  const property = computePropertyMetrics(propertyInput, propertyFallbackDate)
  const snapshots = allAssets
    .filter(a => a.id !== propertyAssetId)
    .map(getComparableAssetReturn)
    .filter((s): s is AssetReturnSnapshot => s != null)

  let weightedReturnPct = 0
  let weightedAnnualizedPct = 0
  let annualizedWeight = 0
  let totalInvested = 0

  for (const s of snapshots) {
    totalInvested += s.invested
    weightedReturnPct += s.returnPct * s.invested
    if (s.annualizedPct != null) {
      weightedAnnualizedPct += s.annualizedPct * s.invested
      annualizedWeight += s.invested
    }
  }

  const portfolioWeightedReturnPct = totalInvested > 0 ? weightedReturnPct / totalInvested : 0
  const portfolioWeightedAnnualizedPct = annualizedWeight > 0
    ? weightedAnnualizedPct / annualizedWeight
    : null

  const propertyAnnualized = property.totalInvestedAnnualizedPct ?? property.grossAnnualizedPct
  let verdict: PropertyComparison['verdict'] = 'insufficient_data'
  let verdictText = 'Add purchase date and other investments to compare returns.'

  if (propertyAnnualized != null && portfolioWeightedAnnualizedPct != null) {
    const diff = propertyAnnualized - portfolioWeightedAnnualizedPct
    if (diff > 1.5) {
      verdict = 'outperforming'
      verdictText = `Property is outperforming your MF/Stocks/Gold holdings by ~${diff.toFixed(1)}% p.a. (total invested basis).`
    } else if (diff < -1.5) {
      verdict = 'underperforming'
      verdictText = `Property is underperforming your MF/Stocks/Gold holdings by ~${Math.abs(diff).toFixed(1)}% p.a. (total invested basis).`
    } else {
      verdict = 'inline'
      verdictText = 'Property returns are broadly in line with your other market-linked assets.'
    }
  } else if (propertyAnnualized != null) {
    const fd = BENCHMARKS[0].annualizedPct
    const diff = propertyAnnualized - fd
    if (diff > 1) {
      verdict = 'outperforming'
      verdictText = `Property (~${propertyAnnualized.toFixed(1)}% p.a. net) is beating a typical FD (~${fd}% p.a.). Add MF/Stocks for a portfolio comparison.`
    } else if (diff < -1) {
      verdict = 'underperforming'
      verdictText = `Property (~${propertyAnnualized.toFixed(1)}% p.a. net) is below a typical FD (~${fd}% p.a.). Add MF/Stocks for a portfolio comparison.`
    } else {
      verdict = 'inline'
      verdictText = `Property returns are similar to a typical FD. Link more assets for portfolio comparison.`
    }
  }

  return {
    property,
    portfolio: {
      count: snapshots.length,
      weightedReturnPct: portfolioWeightedReturnPct,
      weightedAnnualizedPct: portfolioWeightedAnnualizedPct,
    },
    benchmarks: BENCHMARKS,
    verdict,
    verdictText,
  }
}

export function formatYearsHeld(years: number): string {
  if (years < 0.08) return ''
  if (years < 1) return `${Math.round(years * 12)} mo`
  return `${years.toFixed(1)} yr`
}

export function formatPct(pct: number | null | undefined, digits = 1): string {
  if (pct == null || !Number.isFinite(pct)) return '—'
  const sign = pct > 0 ? '+' : ''
  return `${sign}${pct.toFixed(digits)}%`
}

export function propertyInputFromRecord(asset: any): PropertyInputs {
  return {
    purchasePrice: Number(asset.purchase_price || 0),
    loanAmount: Number(asset.loan_amount || 0),
    loanOutstanding: asset.loan_outstanding != null && asset.loan_outstanding !== ''
      ? Number(asset.loan_outstanding)
      : null,
    emiPaid: Number(asset.emi_paid_total || 0),
    maintenancePaid: Number(asset.maintenance_paid_total || 0),
    rentReceived: Number(asset.rent_received_total || 0),
    acquisitionCosts: Number(asset.acquisition_costs_total || 0),
    currentValue: Number(asset.value || 0),
    purchaseDate: asset.purchase_date || null,
  }
}
