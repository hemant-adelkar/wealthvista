'use client'

import MfPnLDisplay from './MfPnLDisplay'
import {
  computePropertyMetrics,
  computePortfolioComparison,
  formatPct,
  formatYearsHeld,
  type PropertyInputs,
} from '../lib/propertyAsset'
import { formatPnLAmount } from '../lib/mfValue'

const verdictColors = {
  outperforming: { bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.3)', color: '#10B981' },
  underperforming: { bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.3)', color: '#EF4444' },
  inline: { bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.3)', color: '#3B82F6' },
  insufficient_data: { bg: 'rgba(107,114,128,0.1)', border: 'rgba(107,114,128,0.25)', color: '#9CA3AF' },
}

type Props = {
  input: PropertyInputs
  allAssets?: any[]
  propertyAssetId?: string
  fallbackDate?: string | null
  compact?: boolean
}

export default function PropertyPnLPanel({ input, allAssets = [], propertyAssetId, fallbackDate, compact }: Props) {
  const metrics = computePropertyMetrics(input, fallbackDate)
  const comparison = computePortfolioComparison(input, allAssets, propertyAssetId, fallbackDate)
  const vc = verdictColors[comparison.verdict]
  const primaryPnL = metrics.totalInvestedPnL ?? metrics.grossPnL
  const primaryAnnualized = metrics.totalInvestedAnnualizedPct ?? metrics.grossAnnualizedPct
  const yearsLabel = formatYearsHeld(metrics.yearsHeld)

  if (!primaryPnL) return null

  if (compact) {
    return (
      <span style={{ fontSize: 11, fontWeight: 600, color: primaryPnL.pnlAmount >= 0 ? '#10B981' : '#EF4444' }}>
        P&L {formatPnLAmount(primaryPnL.pnlAmount)} ({formatPct(primaryPnL.pnlPercent, 1)})
        {primaryAnnualized != null && yearsLabel ? ` · ${formatPct(primaryAnnualized)} p.a.` : ''}
      </span>
    )
  }

  return (
    <div style={{ marginTop: 4 }}>
      {metrics.grossPnL && metrics.hasCostAdjustments && (
        <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 8 }}>
          Price appreciation (purchase price only): {formatPnLAmount(metrics.grossPnL.pnlAmount)} ({formatPct(metrics.grossPnL.pnlPercent, 1)})
        </div>
      )}

      <MfPnLDisplay
        purchasePrice={metrics.totalInvested}
        marketValue={metrics.currentValue}
        showInvested
        appreciationLabel
        headingOverride="Profit & Loss (like MF / Stocks)"
      />

      {metrics.hasCostAdjustments && (
        <div style={{ fontSize: 11, color: '#6B7280', marginTop: 8, lineHeight: 1.6 }}>
          Total invested ={' '}
          {metrics.loan?.canSplitEmi ? (
            <>
              Down ₹{(metrics.loan.downPayment || 0).toLocaleString('en-IN')}
              {metrics.loan.principalRepaid > 0 && ` + Principal repaid ₹${metrics.loan.principalRepaid.toLocaleString('en-IN')}`}
            </>
          ) : (
            <>Purchase ₹{metrics.grossInvested.toLocaleString('en-IN')}
              {Number(input.emiPaid) > 0 && ` + EMI ₹${Number(input.emiPaid).toLocaleString('en-IN')}`}</>
          )}
          {Number(input.acquisitionCosts) > 0 && ` + Acquisition costs ₹${Number(input.acquisitionCosts).toLocaleString('en-IN')}`}
          {Number(input.maintenancePaid) > 0 && ` + Maintenance ₹${Number(input.maintenancePaid).toLocaleString('en-IN')}`}
          {Number(input.rentReceived) > 0 && ` − Rent ₹${Number(input.rentReceived).toLocaleString('en-IN')}`}
          {' '}= ₹{metrics.totalInvested.toLocaleString('en-IN')}
          {metrics.loan?.canSplitEmi && metrics.interestCost > 0 && (
            <span style={{ display: 'block', marginTop: 4, color: '#F59E0B' }}>
              Interest paid to bank ₹{metrics.interestCost.toLocaleString('en-IN')} — borrowing cost, not counted in invested (same as MF fees don&apos;t reduce units)
            </span>
          )}
          {metrics.loan?.canSplitEmi && (
            <span style={{ display: 'block', marginTop: 4, color: '#3B82F6' }}>
              Principal repaid builds your ownership — counted as investment, like SIP instalments in a mutual fund.
            </span>
          )}
        </div>
      )}

      {primaryAnnualized != null && yearsLabel && (
        <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 10 }}>
          Annualized return: <span style={{ color: '#fff', fontWeight: 600 }}>{formatPct(primaryAnnualized)} p.a.</span>
          <span style={{ marginLeft: 6 }}>over {yearsLabel}</span>
        </div>
      )}

      <div style={{ marginTop: 14, padding: '14px 16px', background: vc.bg, border: `1px solid ${vc.border}`, borderRadius: 12 }}>
        <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          vs other assets
        </div>
        <div style={{ fontSize: 13, color: vc.color, fontWeight: 600, marginBottom: 10, lineHeight: 1.5 }}>
          {comparison.verdictText}
        </div>
        <div style={{ display: 'grid', gap: 6, fontSize: 12, color: '#9CA3AF' }}>
          {primaryAnnualized != null && (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span>This property (p.a.)</span>
              <span style={{ color: '#fff', fontWeight: 600 }}>{formatPct(primaryAnnualized)} p.a.</span>
            </div>
          )}
          {comparison.portfolio.count > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span>Your MF / Stocks / Gold ({comparison.portfolio.count})</span>
              <span style={{ color: '#fff', fontWeight: 600 }}>
                {comparison.portfolio.weightedAnnualizedPct != null
                  ? `${formatPct(comparison.portfolio.weightedAnnualizedPct)} p.a.`
                  : `${formatPct(comparison.portfolio.weightedReturnPct)} total`}
              </span>
            </div>
          )}
          {comparison.benchmarks.map(b => (
            <div key={b.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span>{b.label}</span>
              <span>{formatPct(b.annualizedPct)} p.a.</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
