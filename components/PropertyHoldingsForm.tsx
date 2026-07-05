'use client'

import NavChangeIndicator from './NavChangeIndicator'
import PropertyPnLPanel from './PropertyPnLPanel'
import PropertyLoanBreakdown, { computeLoanBreakdown } from './PropertyLoanBreakdown'
import { propertyInputFromRecord, computeTotalPropertyInvested, type PropertyInputs } from '../lib/propertyAsset'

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
  allAssets?: any[]
  editingId?: string | null
}

function toPropertyInput(form: any): PropertyInputs {
  return {
    purchasePrice: Number(form.purchase_price || 0),
    loanAmount: Number(form.loan_amount || 0),
    loanOutstanding: form.loan_outstanding === '' || form.loan_outstanding == null
      ? null
      : Number(form.loan_outstanding),
    emiPaid: Number(form.emi_paid_total || 0),
    maintenancePaid: Number(form.maintenance_paid_total || 0),
    rentReceived: Number(form.rent_received_total || 0),
    acquisitionCosts: Number(form.acquisition_costs_total || 0),
    currentValue: Number(form.value || 0),
    purchaseDate: form.purchase_date || null,
  }
}

export default function PropertyHoldingsForm({ form, onPatch, allAssets = [], editingId }: Props) {
  const input = toPropertyInput(form)
  const purchasePrice = input.purchasePrice
  const currentValue = input.currentValue
  const loanBreakdown = computeLoanBreakdown(input)
  const netBasis = computeTotalPropertyInvested(input)
  const fallbackDate = editingId
    ? allAssets.find(a => a.id === editingId)?.created_at
    : null

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: '#00D4AA', marginBottom: 10, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        Home / Property
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Purchase price (₹)</div>
          <input
            placeholder="5000000"
            type="number"
            value={form.purchase_price || ''}
            onChange={e => onPatch({ purchase_price: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Purchase date</div>
          <input
            type="date"
            value={form.purchase_date || ''}
            onChange={e => onPatch({ purchase_date: e.target.value })}
            style={{ ...inputStyle, colorScheme: 'dark' }}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Home loan amount (₹)</div>
          <input
            placeholder="4000000"
            type="number"
            value={form.loan_amount || ''}
            onChange={e => onPatch({ loan_amount: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Outstanding loan balance today (₹)</div>
          <input
            placeholder="3200000"
            type="number"
            value={form.loan_outstanding ?? ''}
            onChange={e => onPatch({ loan_outstanding: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
            Initial / acquisition costs (₹) — stamp duty, registration, broker, documentation
          </div>
          <input
            placeholder="350000"
            type="number"
            value={form.acquisition_costs_total || ''}
            onChange={e => onPatch({ acquisition_costs_total: e.target.value })}
            style={inputStyle}
          />
          <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4, lineHeight: 1.5 }}>
            One-time costs at purchase. Down payment is calculated separately from purchase price − loan amount.
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>EMI paid till now (₹)</div>
          <input
            placeholder="1200000"
            type="number"
            value={form.emi_paid_total || ''}
            onChange={e => onPatch({ emi_paid_total: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Maintenance paid till now (₹)</div>
          <input
            placeholder="150000"
            type="number"
            value={form.maintenance_paid_total || ''}
            onChange={e => onPatch({ maintenance_paid_total: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Rent received till now (₹)</div>
          <input
            placeholder="600000"
            type="number"
            value={form.rent_received_total || ''}
            onChange={e => onPatch({ rent_received_total: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Current market value (₹)</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              placeholder="6500000"
              type="number"
              value={form.value || ''}
              onChange={e => onPatch({ value: e.target.value })}
              style={{ ...inputStyle, flex: 1, marginBottom: 0 }}
            />
            <NavChangeIndicator
              avgNav={netBasis > 0 ? netBasis : purchasePrice}
              currentNav={currentValue}
            />
          </div>
        </div>
      </div>

      {loanBreakdown && <PropertyLoanBreakdown loan={loanBreakdown} />}

      {purchasePrice > 0 && currentValue > 0 ? (
        <PropertyPnLPanel
          input={input}
          allAssets={allAssets}
          propertyAssetId={editingId || undefined}
          fallbackDate={fallbackDate}
        />
      ) : (
        <div style={{ fontSize: 11, color: '#F59E0B' }}>
          Enter purchase price and current market value to see net appreciation & comparison with other assets.
        </div>
      )}
    </div>
  )
}

export function isPropertyHoldingsType(type: string) {
  return type === 'Home' || type === 'Real Estate'
}

export { propertyInputFromRecord }
