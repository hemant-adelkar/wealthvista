import { computeSimplePnL, computeMfInvested, type MfPnL } from './mfValue'
import { annualizeReturn, yearsHeldSince } from './propertyAsset'

export function isEsopHoldingsType(type: string): boolean {
  return type === 'ESOP' || type === 'RSU'
}

export type EsopInputs = {
  quantity: number
  buyPrice: number
  totalInvested?: number
  currentPrice: number
  currentValue: number
  purchaseDate?: string | null
}

export type EsopMetrics = {
  invested: number
  currentValue: number
  pnl: MfPnL | null
  yearlyGainPct: number | null
  yearsHeld: number
}

export function computeEsopInvested(quantity: number, buyPrice: number, totalInvested?: number): number {
  const override = Number(totalInvested || 0)
  if (override > 0) return override
  return computeMfInvested(quantity, buyPrice)
}

export function computeEsopMetrics(
  input: EsopInputs,
  fallbackDate?: string | null,
): EsopMetrics {
  const quantity = Number(input.quantity || 0)
  const buyPrice = Number(input.buyPrice || 0)
  const currentPrice = Number(input.currentPrice || 0)
  const invested = computeEsopInvested(quantity, buyPrice, input.totalInvested)
  const currentValue = Number(input.currentValue || 0) > 0
    ? Number(input.currentValue)
    : (quantity > 0 && currentPrice > 0 ? quantity * currentPrice : 0)
  const yearsHeld = yearsHeldSince(input.purchaseDate, fallbackDate)
  const pnl = invested > 0 && currentValue > 0
    ? computeSimplePnL(invested, currentValue)
    : null
  const yearlyGainPct = pnl && yearsHeld > 0
    ? annualizeReturn(pnl.pnlPercent, yearsHeld)
    : null

  return { invested, currentValue, pnl, yearlyGainPct, yearsHeld }
}

export function esopInputFromRecord(asset: any): EsopInputs {
  return {
    quantity: Number(asset.quantity || 0),
    buyPrice: Number(asset.buy_price || 0),
    totalInvested: Number(asset.total_invested || 0) || undefined,
    currentPrice: Number(asset.nav || 0),
    currentValue: Number(asset.value || 0),
    purchaseDate: asset.purchase_date || null,
  }
}
