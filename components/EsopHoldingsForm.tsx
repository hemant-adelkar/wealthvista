'use client'

import NavChangeIndicator from './NavChangeIndicator'
import MfPnLDisplay from './MfPnLDisplay'
import {
  computeEsopMetrics,
  computeEsopInvested,
  isEsopHoldingsType,
} from '../lib/esopAsset'
import { computeMfMarketValue, computeMfMarketValueExact, hasBrokerCostBasis } from '../lib/mfValue'
import { formatPct, formatYearsHeld } from '../lib/propertyAsset'

const inputStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 10,
  padding: '12px 14px',
  fontSize: 14,
  color: '#fff',
  outline: 'none',
  width: '100%',
  fontFamily: 'Sora, sans-serif',
}

type Props = {
  form: any
  onPatch: (updates: Record<string, unknown>) => void
  assetLabel?: string
  fallbackDate?: string | null
}

export default function EsopHoldingsForm({ form, onPatch, assetLabel = 'ESOP', fallbackDate }: Props) {
  const qty = Number(form.quantity || 0)
  const exercisePrice = Number(form.buy_price || 0)
  const currentPrice = Number(form.nav || 0)
  const totalInvestedOverride = Number(form.total_invested || 0)
  const computedInvested = computeEsopInvested(qty, exercisePrice, totalInvestedOverride)
  const canAutoValue = qty > 0 && currentPrice > 0
  const autoValue = canAutoValue ? computeMfMarketValue(qty, currentPrice) : 0
  const currentExact = canAutoValue ? computeMfMarketValueExact(qty, currentPrice) : 0

  const metrics = computeEsopMetrics({
    quantity: qty,
    buyPrice: exercisePrice,
    totalInvested: totalInvestedOverride || undefined,
    currentPrice,
    currentValue: Number(form.value || 0) || autoValue,
    purchaseDate: form.purchase_date || null,
  }, fallbackDate)

  const yearsLabel = formatYearsHeld(metrics.yearsHeld)
  const priceLabel = form.type === 'RSU' ? 'Grant / reference price (₹)' : 'Exercise price per share (₹)'

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: '#00D4AA', marginBottom: 10, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        {assetLabel} Holdings
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Quantity / Shares</div>
          <input
            placeholder="376"
            type="number"
            step="1"
            value={form.quantity || ''}
            onChange={e => onPatch({ quantity: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>{priceLabel}</div>
          <input
            placeholder="2500"
            type="number"
            step="0.01"
            value={form.buy_price || ''}
            onChange={e => onPatch({ buy_price: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Grant / vest date</div>
          <input
            type="date"
            value={form.purchase_date || ''}
            onChange={e => onPatch({ purchase_date: e.target.value })}
            style={{ ...inputStyle, colorScheme: 'dark' }}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Total invested (₹)</div>
          <input
            placeholder={computedInvested > 0 ? computedInvested.toFixed(2) : '940000'}
            type="number"
            step="0.01"
            value={form.total_invested || ''}
            onChange={e => onPatch({
              total_invested: e.target.value,
              ...(Number(e.target.value || 0) > 0 && Number(form.value || 0) > 0 ? { value_is_manual: true } : {}),
            })}
            style={inputStyle}
          />
          {qty > 0 && exercisePrice > 0 && (
            <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4 }}>
              Shares × exercise price = ₹{computedInvested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          )}
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Current price per share (₹)</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              placeholder="4000"
              type="number"
              step="0.01"
              value={form.nav || ''}
              onChange={e => onPatch({ nav: e.target.value })}
              style={{ ...inputStyle, flex: 1, marginBottom: 0 }}
            />
            {exercisePrice > 0 && currentPrice > 0 && (
              <NavChangeIndicator avgNav={exercisePrice} currentNav={currentPrice} />
            )}
          </div>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Current value (₹)</div>
          <input
            placeholder={currentExact > 0 ? currentExact.toFixed(2) : '1504000'}
            type="number"
            step="0.01"
            value={form.value || ''}
            onChange={e => onPatch({ value: e.target.value, value_is_manual: true })}
            style={inputStyle}
          />
          {canAutoValue && (
            <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4 }}>
              Auto: {qty} × ₹{currentPrice.toLocaleString('en-IN')} = ₹{currentExact.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          )}
        </div>
      </div>

      {metrics.invested > 0 && metrics.currentValue > 0 && metrics.pnl && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
            <SummaryCard label="Invested" value={`₹${metrics.invested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
            <SummaryCard label="Current value" value={`₹${metrics.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} accent />
          </div>
          <MfPnLDisplay
            units={qty}
            avgNav={exercisePrice}
            currentNav={currentPrice}
            currentValue={metrics.currentValue}
            investedAmount={metrics.invested}
            moneyFractionDigits={2}
            showInvested
          />
          {metrics.yearlyGainPct != null && yearsLabel && (
            <div style={{
              marginTop: 12,
              padding: '12px 14px',
              background: 'rgba(59,130,246,0.08)',
              border: '1px solid rgba(59,130,246,0.22)',
              borderRadius: 12,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}>
              <div>
                <div style={{ fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Yearly gain</div>
                <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 4 }}>Annualized over {yearsLabel}</div>
              </div>
              <div style={{
                fontSize: 18,
                fontWeight: 700,
                color: metrics.yearlyGainPct >= 0 ? '#10B981' : '#EF4444',
              }}>
                {formatPct(metrics.yearlyGainPct)} p.a.
              </div>
            </div>
          )}
          {!form.purchase_date && (
            <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 10 }}>
              Add grant/vest date to see yearly gain (annualized return).
            </div>
          )}
        </>
      )}
      {qty > 0 && exercisePrice > 0 && !Number(form.value || 0) && (
        <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 10 }}>
          Enter current price or current value to see profit & loss.
        </div>
      )}
    </div>
  )
}

function SummaryCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div style={{
      padding: '12px 14px',
      background: accent ? 'rgba(16,185,129,0.08)' : 'rgba(255,255,255,0.03)',
      border: `1px solid ${accent ? 'rgba(16,185,129,0.22)' : 'rgba(255,255,255,0.08)'}`,
      borderRadius: 10,
    }}>
      <div style={{ fontSize: 10, color: '#6B7280', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 700, color: accent ? '#10B981' : '#fff' }}>{value}</div>
    </div>
  )
}

export function withAutoEsopValue(form: any): any {
  if (!isEsopHoldingsType(form.type) || form.value_is_manual || hasBrokerCostBasis(form)) return form
  const qty = Number(form.quantity || 0)
  const price = Number(form.nav || 0)
  if (qty > 0 && price > 0) {
    return { ...form, value: String(computeMfMarketValue(qty, price)) }
  }
  return form
}

export { isEsopHoldingsType }
