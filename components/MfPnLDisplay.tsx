'use client'

import {
  resolveHoldingsPnL,
  formatPnLAmount,
  formatPnLPercent,
  formatMoneyAmount,
  pnlColor,
  computeSimplePnL,
} from '../lib/mfValue'

type Props = {
  units?: number
  avgNav?: number
  currentNav?: number
  currentValue?: number
  /** Total invested from broker (overrides units × avg NAV when set). */
  investedAmount?: number
  /** Decimal places for invested / current value display. */
  moneyFractionDigits?: number
  /** Home / property: purchase price vs current value */
  purchasePrice?: number
  marketValue?: number
  compact?: boolean
  showInvested?: boolean
  appreciationLabel?: boolean
  headingOverride?: string
}

export default function MfPnLDisplay({
  units = 0,
  avgNav = 0,
  currentNav = 0,
  currentValue,
  investedAmount,
  moneyFractionDigits = 2,
  purchasePrice,
  marketValue,
  compact,
  showInvested,
  appreciationLabel,
  headingOverride,
}: Props) {
  const pnl =
    purchasePrice != null && purchasePrice > 0 && marketValue != null && marketValue > 0
      ? computeSimplePnL(purchasePrice, marketValue)
      : resolveHoldingsPnL(units, avgNav, currentNav, {
        totalInvested: investedAmount,
        currentValue,
      })
  if (!pnl) return null

  const color = pnlColor(pnl.direction)
  const heading = headingOverride ?? (appreciationLabel ? 'Appreciation & P&L' : 'Profit & Loss')

  if (compact) {
    return (
      <span style={{ fontSize: 11, fontWeight: 600, color }}>
        {appreciationLabel ? 'Appr. ' : 'P&L '}{formatPnLAmount(pnl.pnlAmount, moneyFractionDigits)} ({formatPnLPercent(pnl.pnlPercent)})
      </span>
    )
  }

  return (
    <div
      style={{
        marginTop: 12,
        padding: '14px 16px',
        background: pnl.direction === 'profit'
          ? 'rgba(16,185,129,0.08)'
          : pnl.direction === 'loss'
            ? 'rgba(239,68,68,0.08)'
            : 'rgba(255,255,255,0.03)',
        border: `1px solid ${pnl.direction === 'profit'
          ? 'rgba(16,185,129,0.25)'
          : pnl.direction === 'loss'
            ? 'rgba(239,68,68,0.25)'
            : 'rgba(255,255,255,0.08)'}`,
        borderRadius: 12,
      }}
    >
      <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        {heading}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ fontSize: 20, fontWeight: 800, color }}>
          {formatPnLAmount(pnl.pnlAmount, moneyFractionDigits)}
          <span style={{ fontSize: 14, fontWeight: 600, marginLeft: 8 }}>({formatPnLPercent(pnl.pnlPercent)})</span>
        </div>
        {showInvested && (
          <div style={{ fontSize: 11, color: '#6B7280', textAlign: 'right' }}>
            Invested ₹{formatMoneyAmount(pnl.invested, moneyFractionDigits)} → Now ₹{formatMoneyAmount(pnl.currentValue, moneyFractionDigits)}
          </div>
        )}
      </div>
    </div>
  )
}
