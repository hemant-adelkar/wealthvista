'use client'

import NavChangeIndicator from './NavChangeIndicator'
import MfPnLDisplay from './MfPnLDisplay'
import StockSymbolSearch from './StockSymbolSearch'
import { isPhysicalGoldSymbol } from '../lib/goldMarketData'
import { computeMfInvested, computeMfMarketValue, computeMfMarketValueExact, hasBrokerCostBasis } from '../lib/mfValue'
import { withAutoEsopValue, isEsopHoldingsType } from './EsopHoldingsForm'
import { brokerCurrentFromPnL } from '../lib/brokerValues'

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

const readonlyInputStyle: React.CSSProperties = {
  ...inputStyle,
  background: 'rgba(255,255,255,0.02)',
  border: '1px solid rgba(255,255,255,0.06)',
  color: '#9CA3AF',
  cursor: 'not-allowed',
}

type Props = {
  form: any
  onPatch: (updates: Record<string, unknown>) => void
  onSetForm: (updater: (f: any) => any) => void
  withAutoValue: (f: any) => any
  assetLabel?: string
}

export default function StockHoldingsForm({
  form,
  onPatch,
  onSetForm,
  withAutoValue,
  assetLabel = 'Stock',
}: Props) {
  const qty = Number(form.quantity || 0)
  const avgPrice = Number(form.buy_price || 0)
  const currentPrice = Number(form.nav || 0)
  const totalInvested = Number(form.total_invested || 0)
  const canAutoValue = qty > 0 && currentPrice > 0
  const autoValue = canAutoValue ? computeMfMarketValue(qty, currentPrice) : 0
  const computedInvested = qty > 0 && avgPrice > 0 ? computeMfInvested(qty, avgPrice) : 0
  const investedForDisplay = totalInvested > 0 ? totalInvested : computedInvested
  const currentExact = canAutoValue ? computeMfMarketValueExact(qty, currentPrice) : 0

  const linked = Boolean(form.stock_symbol)

  return (
    <div style={{ marginBottom: 12 }}>
      <StockSymbolSearch
        stockSymbol={form.stock_symbol}
        stockName={form.name}
        onSelect={(stock, latestPrice) => onPatch({
          stock_symbol: stock.symbol,
          name: stock.name,
          nav: latestPrice != null ? String(latestPrice) : form.nav,
        })}
        onClear={() => onPatch({ stock_symbol: null, nav: '' })}
      />
      {!linked && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Name (if not linked to listing)</div>
          <input
            placeholder={`${assetLabel} name`}
            value={form.name || ''}
            onChange={e => onPatch({ name: e.target.value })}
            style={inputStyle}
          />
        </div>
      )}
      <div style={{ fontSize: 11, color: '#00D4AA', marginBottom: 10, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        {assetLabel} Holdings
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Quantity / Shares</div>
          <input
            placeholder="100"
            type="number"
            step="1"
            value={form.quantity || ''}
            onChange={e => onPatch({ quantity: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Avg buy price (₹)</div>
          <input
            placeholder="500.00"
            type="number"
            step="0.01"
            value={form.buy_price || ''}
            onChange={e => onPatch({ buy_price: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Total Invested (₹) — from broker app</div>
          <input
            placeholder={computedInvested > 0 ? computedInvested.toFixed(2) : '797960.90'}
            type="number"
            step="0.01"
            value={form.total_invested || ''}
            onChange={e => onPatch({
              total_invested: e.target.value,
              ...(Number(e.target.value || 0) > 0 && Number(form.value || 0) > 0 ? { value_is_manual: true } : {}),
            })}
            style={inputStyle}
          />
          <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4, lineHeight: 1.5 }}>
            Enter exact invested amount from your broker (e.g. 797960.90).
            {computedInvested > 0 && (
              <span style={{ color: '#9CA3AF' }}>
                {' '}Qty × Avg price = ₹{computedInvested.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.
              </span>
            )}
          </div>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>P&L (₹) — from broker app</div>
          <input
            placeholder="-32366.15"
            type="number"
            step="0.01"
            value={form.broker_pnl ?? ''}
            onChange={e => {
              const pnl = e.target.value
              const invested = Number(form.total_invested || 0)
              const updates: Record<string, unknown> = { broker_pnl: pnl }
              if (invested > 0 && pnl !== '' && !Number.isNaN(Number(pnl))) {
                updates.value = String(brokerCurrentFromPnL(invested, Number(pnl)))
                updates.value_is_manual = true
              }
              onPatch(updates)
            }}
            style={inputStyle}
          />
          <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4, lineHeight: 1.5 }}>
            Enter exact P&L from your broker (e.g. -32366.15). Current Value is auto-filled.
          </div>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
            Current price (₹){linked ? ' — live market' : ''}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              placeholder="1392.00"
              type="number"
              step="0.01"
              value={form.nav || ''}
              readOnly={linked}
              onChange={e => onPatch({ nav: e.target.value })}
              style={{ ...(linked ? readonlyInputStyle : inputStyle), flex: 1, marginBottom: 0 }}
            />
            <NavChangeIndicator avgNav={avgPrice} currentNav={currentPrice} />
          </div>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Current Value (₹) — from broker app</div>
          <input
            placeholder={currentExact > 0 ? currentExact.toFixed(2) : '765594.75'}
            type="number"
            step="0.01"
            value={form.value || ''}
            onChange={e => onPatch({ value: e.target.value, value_is_manual: true })}
            style={inputStyle}
          />
          <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4, lineHeight: 1.5 }}>
            Enter exact current portfolio value from your broker. P&L = Current Value − Total Invested.
            {canAutoValue && (
              <span style={{ color: '#9CA3AF' }}>
                {' '}Live estimate: ₹{currentExact.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (may differ from broker).
              </span>
            )}
          </div>
        </div>
      </div>

      {(totalInvested > 0 && Number(form.value || 0) > 0) || (totalInvested > 0 && form.broker_pnl !== '' && form.broker_pnl != null) ? (
        <MfPnLDisplay
          units={qty}
          avgNav={avgPrice}
          currentNav={currentPrice}
          currentValue={Number(form.value || brokerCurrentFromPnL(totalInvested, Number(form.broker_pnl || 0)))}
          investedAmount={totalInvested}
          moneyFractionDigits={2}
          showInvested
        />
      ) : null}
      {totalInvested > 0 && !Number(form.value || 0) && (form.broker_pnl === '' || form.broker_pnl == null) && (
        <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 10 }}>
          Enter Current Value from broker app to see accurate P&L
        </div>
      )}
      {!totalInvested && qty > 0 && avgPrice > 0 && (
        <MfPnLDisplay
          units={qty}
          avgNav={avgPrice}
          currentNav={currentPrice}
          currentValue={form.value_is_manual ? Number(form.value || 0) : undefined}
          moneyFractionDigits={2}
          showInvested
        />
      )}
      {qty > 0 && !avgPrice && (
        <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 10 }}>
          Enter avg buy price to see profit & loss
        </div>
      )}
    </div>
  )
}

export function isStockHoldingsType(type: string) {
  return type === 'Stocks' || type === 'ETF'
}

export function withAutoStockValue(form: any): any {
  if (!isStockHoldingsType(form.type) || form.value_is_manual || hasBrokerCostBasis(form)) return form
  const qty = Number(form.quantity || 0)
  const price = Number(form.nav || 0)
  if (qty > 0 && price > 0) {
    return { ...form, value: String(computeMfMarketValue(qty, price)) }
  }
  return form
}

export function withAutoAssetValue(form: any): any {
  if (form.type === 'Mutual Fund') return withAutoMfValueInline(form)
  if (isStockHoldingsType(form.type)) return withAutoStockValue(form)
  if (isEsopHoldingsType(form.type)) return withAutoEsopValue(form)
  if (form.type === 'Gold') return withAutoGoldValueInline(form)
  return form
}

function withAutoGoldValueInline(form: any): any {
  if (form.type !== 'Gold' || form.value_is_manual) return form
  const isPhysical = isPhysicalGoldSymbol(form.stock_symbol)
  const qty = isPhysical ? Number(form.grams || 0) : Number(form.quantity || 0)
  const price = Number(form.nav || 0)
  if (qty > 0 && price > 0) {
    return { ...form, value: String(computeMfMarketValue(qty, price)) }
  }
  return form
}

function withAutoMfValueInline(form: any): any {
  if (form.type !== 'Mutual Fund' || form.value_is_manual || hasBrokerCostBasis(form)) return form
  const units = Number(form.units || 0)
  const nav = Number(form.nav || 0)
  if (units > 0 && nav > 0) {
    return { ...form, value: String(computeMfMarketValue(units, nav)) }
  }
  return form
}
