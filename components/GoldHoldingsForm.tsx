'use client'

import NavChangeIndicator from './NavChangeIndicator'
import MfPnLDisplay from './MfPnLDisplay'
import GoldListingSearch from './GoldListingSearch'
import { isPhysicalGoldSymbol } from '../lib/goldMarketData'
import { computeMfMarketValue } from '../lib/mfValue'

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
}

export default function GoldHoldingsForm({ form, onPatch, onSetForm, withAutoValue }: Props) {
  const linked = Boolean(form.stock_symbol)
  const isPhysical = linked ? isPhysicalGoldSymbol(form.stock_symbol) : true
  const qty = isPhysical ? Number(form.grams || 0) : Number(form.quantity || 0)
  const qtyKey = isPhysical ? 'grams' : 'quantity'
  const avgPrice = Number(form.buy_price || 0)
  const currentPrice = Number(form.nav || 0)
  const canAutoValue = qty > 0 && currentPrice > 0
  const autoValue = canAutoValue ? computeMfMarketValue(qty, currentPrice) : 0
  const invested = qty > 0 && avgPrice > 0 ? Math.round(qty * avgPrice) : 0

  return (
    <div style={{ marginBottom: 12 }}>
      <GoldListingSearch
        goldSymbol={form.stock_symbol}
        goldName={form.name}
        onSelect={(listing, latestPrice) => onPatch({
          stock_symbol: listing.symbol,
          name: listing.name,
          nav: latestPrice != null ? String(latestPrice) : form.nav,
          grams: listing.kind === 'physical' ? form.grams : '',
          quantity: listing.kind === 'etf' ? form.quantity : '',
        })}
        onClear={() => onPatch({ stock_symbol: null, nav: '' })}
      />
      {!linked && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Name (if not linked to listing)</div>
          <input
            placeholder="Gold holding name"
            value={form.name || ''}
            onChange={e => onPatch({ name: e.target.value })}
            style={inputStyle}
          />
        </div>
      )}
      <div style={{ fontSize: 11, color: '#00D4AA', marginBottom: 10, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        Gold Holdings
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
            {isPhysical ? 'Weight (grams)' : linked ? 'Units / Quantity' : 'Weight (grams) or units'}
          </div>
          <input
            placeholder={isPhysical ? '10' : '100'}
            type="number"
            value={form[qtyKey] || ''}
            onChange={e => onPatch({ [qtyKey]: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
            Avg buy price (₹{isPhysical ? '/gram' : ''})
          </div>
          <input
            placeholder={isPhysical ? '5500' : '85'}
            type="number"
            value={form.buy_price || ''}
            onChange={e => onPatch({ buy_price: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
            Current price (₹{isPhysical ? '/gram' : ''}){linked ? ' — live market' : ''}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              placeholder={isPhysical ? '5800' : '90'}
              type="number"
              value={form.nav || ''}
              readOnly={linked}
              onChange={e => onPatch({ nav: e.target.value })}
              style={{ ...(linked ? readonlyInputStyle : inputStyle), flex: 1, marginBottom: 0 }}
            />
            <NavChangeIndicator avgNav={avgPrice} currentNav={currentPrice} />
          </div>
        </div>
      </div>

      {invested > 0 && (
        <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 10 }}>
          Invested: ₹{invested.toLocaleString('en-IN')}
          {canAutoValue && !form.value_is_manual && (
            <span> → Current: ₹{autoValue.toLocaleString('en-IN')}</span>
          )}
        </div>
      )}

      <div style={{ marginBottom: 4 }}>
        <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
          Current value (₹)
          {canAutoValue && !form.value_is_manual && (
            <span style={{ color: '#00D4AA', marginLeft: 6 }}>
              auto: {isPhysical ? 'grams' : 'units'} × current price
            </span>
          )}
        </div>
        <input
          placeholder={canAutoValue ? String(autoValue) : 'Enter value'}
          type="number"
          value={form.value || ''}
          readOnly={canAutoValue && !form.value_is_manual}
          onChange={e => onSetForm((f: any) => ({ ...f, value: e.target.value, value_is_manual: true }))}
          style={canAutoValue && !form.value_is_manual ? readonlyInputStyle : inputStyle}
        />
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#9CA3AF', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={Boolean(form.value_is_manual)}
            onChange={e => {
              const manual = e.target.checked
              onSetForm((f: any) => manual
                ? { ...f, value_is_manual: true }
                : withAutoValue({ ...f, value_is_manual: false }))
            }}
          />
          Use custom value instead of market calculation
        </label>
        {qty > 0 && avgPrice > 0 && (
          <MfPnLDisplay
            units={qty}
            avgNav={avgPrice}
            currentNav={currentPrice}
            currentValue={form.value_is_manual ? Number(form.value || 0) : undefined}
            showInvested
          />
        )}
        {qty > 0 && !avgPrice && (
          <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 10 }}>
            Enter avg buy price to see profit & loss
          </div>
        )}
      </div>
    </div>
  )
}

export function isGoldHoldingsType(type: string) {
  return type === 'Gold'
}

export function withAutoGoldValue(form: any): any {
  if (!isGoldHoldingsType(form.type) || form.value_is_manual) return form
  const isPhysical = isPhysicalGoldSymbol(form.stock_symbol)
  const qty = isPhysical ? Number(form.grams || 0) : Number(form.quantity || 0)
  const price = Number(form.nav || 0)
  if (qty > 0 && price > 0) {
    return { ...form, value: String(computeMfMarketValue(qty, price)) }
  }
  return form
}
