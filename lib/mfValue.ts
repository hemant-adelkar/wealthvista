export function computeMfMarketValue(units: number, currentNav: number): number {
  if (units <= 0 || currentNav <= 0) return 0
  return Math.round(units * currentNav)
}

/** Invested amount = units × avg NAV (full precision, no rounding). */
export function computeMfInvested(units: number, avgNav: number): number {
  if (units <= 0 || avgNav <= 0) return 0
  return units * avgNav
}

/** Precise rupee amount before portfolio rounding (for P&L). */
export function computeMfMarketValueExact(units: number, currentNav: number): number {
  if (units <= 0 || currentNav <= 0) return 0
  return units * currentNav
}

export type NavChange = {
  direction: 'up' | 'down' | 'flat'
  percent: number
  label: string
}

export function getNavChange(avgNav: number, currentNav: number): NavChange | null {
  if (!avgNav || !currentNav || avgNav <= 0) return null
  const pct = ((currentNav - avgNav) / avgNav) * 100
  if (Math.abs(pct) < 0.005) {
    return { direction: 'flat', percent: 0, label: '0.00%' }
  }
  if (pct > 0) {
    return { direction: 'up', percent: pct, label: `+${pct.toFixed(2)}%` }
  }
  return { direction: 'down', percent: pct, label: `${pct.toFixed(2)}%` }
}

export function navChangeColor(direction: NavChange['direction']): string {
  if (direction === 'up') return '#10B981'
  if (direction === 'down') return '#EF4444'
  return '#6B7280'
}

export type MfPnL = {
  invested: number
  currentValue: number
  pnlAmount: number
  pnlPercent: number
  direction: 'profit' | 'loss' | 'flat'
}

export function computeSimplePnL(invested: number, currentValue: number): MfPnL | null {
  if (invested <= 0 || currentValue <= 0) return null
  const pnlAmount = currentValue - invested
  const pnlPercent = invested > 0 ? (pnlAmount / invested) * 100 : 0
  let direction: MfPnL['direction'] = 'flat'
  if (Math.abs(pnlAmount) < 0.01) direction = 'flat'
  else if (pnlAmount > 0) direction = 'profit'
  else direction = 'loss'
  return {
    invested,
    currentValue,
    pnlAmount,
    pnlPercent,
    direction,
  }
}

import { resolveBrokerInvested } from './brokerValues'

export function hasBrokerCostBasis(record: { total_invested?: number | string | null; notes?: string | null }): boolean {
  return resolveBrokerInvested(record) > 0
}

export function preserveBrokerFormValues(form: Record<string, unknown>): Record<string, unknown> {
  if (!hasBrokerCostBasis(form)) return form
  return {
    ...form,
    value_is_manual: Number(form.value || 0) > 0 ? true : Boolean(form.value_is_manual),
  }
}

export function computeBrokerPnL(totalInvested: number, currentValue: number): MfPnL | null {
  return computeSimplePnL(totalInvested, currentValue)
}

export function resolveHoldingsPnL(
  units: number,
  avgPrice: number,
  currentPrice: number,
  options?: {
    totalInvested?: number
    currentValue?: number
    useBrokerValues?: boolean
  },
): MfPnL | null {
  const totalInvested = options?.totalInvested ?? 0
  const brokerCurrent = options?.currentValue ?? 0
  if (totalInvested > 0 && brokerCurrent > 0) {
    return computeBrokerPnL(totalInvested, brokerCurrent)
  }
  return computeMfPnL(units, avgPrice, currentPrice, options?.currentValue, totalInvested > 0 ? totalInvested : undefined)
}

export function computeMfPnL(
  units: number,
  avgNav: number,
  currentNav: number,
  currentValueOverride?: number,
  investedOverride?: number,
): MfPnL | null {
  if (units <= 0 || avgNav <= 0) return null
  const invested =
    investedOverride != null && investedOverride > 0
      ? investedOverride
      : computeMfInvested(units, avgNav)
  const marketValue = computeMfMarketValueExact(units, currentNav)
  const currentValue =
    currentValueOverride != null && currentValueOverride > 0
      ? currentValueOverride
      : marketValue > 0
        ? marketValue
        : 0
  if (currentValue <= 0) return null

  const pnlAmount = currentValue - invested
  const pnlPercent = invested > 0 ? (pnlAmount / invested) * 100 : 0
  let direction: MfPnL['direction'] = 'flat'
  if (Math.abs(pnlAmount) < 0.01) direction = 'flat'
  else if (pnlAmount > 0) direction = 'profit'
  else direction = 'loss'

  return { invested, currentValue, pnlAmount, pnlPercent, direction }
}

export function pnlColor(direction: MfPnL['direction']): string {
  if (direction === 'profit') return '#10B981'
  if (direction === 'loss') return '#EF4444'
  return '#6B7280'
}

export function formatPnLAmount(amount: number, fractionDigits = 2): string {
  const sign = amount > 0 ? '+' : amount < 0 ? '-' : ''
  const abs = Math.abs(amount)
  const formatted = abs.toLocaleString('en-IN', { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })
  return `${sign}₹${formatted}`
}

export function formatMoneyAmount(amount: number, fractionDigits = 2): string {
  return amount.toLocaleString('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })
}

export function formatPnLPercent(percent: number): string {
  const sign = percent > 0 ? '+' : ''
  return `${sign}${percent.toFixed(2)}%`
}
