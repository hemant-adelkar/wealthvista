'use client'

import {
  PREMIUM_FREQUENCIES,
  premiumAmountLabel,
  type PremiumFrequency,
} from '../lib/contributionFrequency'
import {
  addYearsToDate,
  computeLicMetrics,
  withAutoLicValue,
  formatYearsRemaining,
  licPeriodRateLabel,
} from '../lib/licAsset'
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

const readOnlyStyle: React.CSSProperties = {
  ...inputStyle,
  background: 'rgba(59,130,246,0.06)',
  border: '1px solid rgba(59,130,246,0.18)',
  color: '#E5E7EB',
}

type Props = {
  form: any
  onPatch: (updates: Record<string, unknown>) => void
}

function patchWithTermDates(form: any, updates: Record<string, unknown>): Record<string, unknown> {
  const merged = { ...form, ...updates }
  const start = merged.purchase_date
  const policyTerm = Number(merged.policy_term_years || 0)
  const ppt = Number(merged.premium_payment_term_years || 0)

  const next: Record<string, unknown> = { ...updates }

  if (start && policyTerm > 0 && ('policy_term_years' in updates || 'purchase_date' in updates)) {
    const maturity = addYearsToDate(start, policyTerm)
    if (maturity) next.maturity_date = maturity
  }

  if (ppt > 0 && policyTerm > 0 && ppt > policyTerm) {
    next.premium_payment_term_years = policyTerm
  }

  return next
}

export default function LicHoldingsForm({ form, onPatch }: Props) {
  const autoForm = withAutoLicValue(form)
  const frequency = (autoForm.premium_frequency || 'quarterly') as PremiumFrequency
  const metrics = computeLicMetrics({
    premiumAmount: Number(autoForm.premium_amount || 0),
    premiumFrequency: frequency,
    startDate: autoForm.purchase_date || null,
    endDate: autoForm.maturity_date || null,
    policyTermYears: Number(autoForm.policy_term_years || 0) || undefined,
    premiumPaymentTermYears: Number(autoForm.premium_payment_term_years || 0) || undefined,
    sumAssured: Number(autoForm.sum_assured || 0) || undefined,
    returnRatePct: Number(autoForm.interest_rate || 0),
  })
  const isOneTime = frequency === 'one_time'
  const policyTerm = Number(form.policy_term_years || 0)
  const ppt = Number(form.premium_payment_term_years || 0)
  const pptDiffers = policyTerm > 0 && ppt > 0 && ppt < policyTerm

  function handlePatch(updates: Record<string, unknown>) {
    onPatch(withAutoLicValue({ ...form, ...patchWithTermDates(form, updates) }))
  }

  function handlePatchSimple(updates: Record<string, unknown>) {
    onPatch(withAutoLicValue({ ...form, ...updates }))
  }

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: '#00D4AA', marginBottom: 10, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        LIC / Insurance Policy
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Base sum assured (₹)</div>
          <input
            placeholder="1000000"
            type="number"
            value={form.sum_assured || ''}
            onChange={e => handlePatch({ sum_assured: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Policy term (years)</div>
          <input
            placeholder="20"
            type="number"
            min={1}
            value={form.policy_term_years || ''}
            onChange={e => handlePatch({ policy_term_years: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Premium payment term (years)</div>
          <input
            placeholder={policyTerm > 0 ? String(policyTerm) : '15'}
            type="number"
            min={1}
            value={form.premium_payment_term_years || ''}
            onChange={e => handlePatch({ premium_payment_term_years: e.target.value })}
            style={inputStyle}
          />
          {pptDiffers && (
            <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4 }}>
              Pay premiums for {ppt} yr · policy runs {policyTerm} yr
            </div>
          )}
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Policy start date</div>
          <input
            type="date"
            value={form.purchase_date || ''}
            onChange={e => handlePatch({ purchase_date: e.target.value })}
            style={{ ...inputStyle, colorScheme: 'dark' }}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Maturity date</div>
          <input
            type="date"
            value={form.maturity_date || ''}
            onChange={e => handlePatchSimple({ maturity_date: e.target.value })}
            style={{ ...inputStyle, colorScheme: 'dark' }}
          />
          {policyTerm > 0 && form.purchase_date && (
            <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4 }}>
              Auto from {policyTerm}-yr term (editable)
            </div>
          )}
        </div>
      </div>

      <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 8 }}>Premium frequency</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {PREMIUM_FREQUENCIES.map(f => (
          <button
            key={f.value}
            type="button"
            onClick={() => handlePatchSimple({ premium_frequency: f.value })}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              border: frequency === f.value ? '1px solid rgba(0,212,170,0.5)' : '1px solid rgba(255,255,255,0.08)',
              background: frequency === f.value ? 'rgba(0,212,170,0.12)' : 'rgba(255,255,255,0.03)',
              color: frequency === f.value ? '#00D4AA' : '#9CA3AF',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'Sora, sans-serif',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div style={{ gridColumn: isOneTime ? '1 / -1' : undefined }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>{premiumAmountLabel(frequency)}</div>
          <input
            placeholder={isOneTime ? '500000' : '12500'}
            type="number"
            value={form.premium_amount || ''}
            onChange={e => handlePatchSimple({ premium_amount: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Expected return (% p.a.)</div>
          <input
            placeholder="6.5"
            type="number"
            step="0.1"
            value={form.interest_rate || ''}
            onChange={e => handlePatchSimple({ interest_rate: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
            Total invested till now (₹) <span style={{ color: '#3B82F6' }}>auto</span>
          </div>
          <div style={readOnlyStyle}>
            {metrics && metrics.invested > 0
              ? `₹${metrics.invested.toLocaleString('en-IN')}`
              : '—'}
          </div>
          {metrics && !isOneTime && metrics.paymentsElapsed > 0 && (
            <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4 }}>
              {metrics.paymentsElapsed} payments × ₹{Number(form.premium_amount || 0).toLocaleString('en-IN')}
            </div>
          )}
        </div>
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
            Current value (₹) <span style={{ color: '#3B82F6' }}>auto</span>
          </div>
          <div style={readOnlyStyle}>
            {metrics && metrics.currentValue > 0
              ? `₹${metrics.currentValue.toLocaleString('en-IN')}`
              : '—'}
          </div>
          <div style={{ fontSize: 10, color: '#6B7280', marginTop: 4 }}>
            Each {frequency.replace('_', '-')} premium compounded at {licPeriodRateLabel(frequency, Number(form.interest_rate || 0))}
          </div>
        </div>
      </div>

      {metrics && (
        <div style={{
          padding: '14px 16px',
          background: 'rgba(59,130,246,0.08)',
          border: '1px solid rgba(59,130,246,0.22)',
          borderRadius: 12,
        }}>
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Policy summary
          </div>
          <div style={{ display: 'grid', gap: 8, fontSize: 12 }}>
            {metrics.sumAssured > 0 && (
              <Row label="Sum assured" value={`₹${metrics.sumAssured.toLocaleString('en-IN')}`} highlight />
            )}
            {metrics.policyTermYears > 0 && (
              <Row
                label="Terms"
                value={`${metrics.premiumPaymentTermYears || metrics.policyTermYears} yr pay · ${metrics.policyTermYears} yr policy`}
              />
            )}
            <Row label="Invested till now" value={`₹${metrics.invested.toLocaleString('en-IN')}`} highlight />
            {metrics.currentValue > 0 && (
              <Row label="Current value" value={`₹${metrics.currentValue.toLocaleString('en-IN')}`} highlight />
            )}
            {metrics.currentPnL != null && (
              <Row
                label="Profit & loss"
                value={`${metrics.currentPnL >= 0 ? '+' : ''}₹${metrics.currentPnL.toLocaleString('en-IN')}${metrics.pnl ? ` (${formatPct(metrics.pnl.pnlPercent, 1)})` : ''}`}
                accent={metrics.currentPnL >= 0 ? '#10B981' : '#EF4444'}
              />
            )}
            {metrics.yearlyGainPct != null && metrics.yearsHeld > 0 && (
              <Row
                label="Return per year"
                value={`${formatPct(metrics.yearlyGainPct)} p.a. · ${formatYearsHeld(metrics.yearsHeld)} held`}
                accent="#3B82F6"
              />
            )}
            {!isOneTime && metrics.paymentsTotal > 0 && (
              <Row
                label="Premiums"
                value={`${metrics.paymentsElapsed} paid · ${metrics.paymentsRemaining} remaining (${metrics.frequencyLabel})`}
              />
            )}
            {metrics.projectedMaturity > 0 && (
              <Row label="Projected at maturity" value={`₹${metrics.projectedMaturity.toLocaleString('en-IN')}`} highlight />
            )}
            {metrics.projectedGain > 0 && (
              <Row label="Projected gain" value={`+₹${metrics.projectedGain.toLocaleString('en-IN')}`} accent="#10B981" />
            )}
            {metrics.yearsToMaturity > 0 && (
              <Row label="Time to maturity" value={formatYearsRemaining(metrics.yearsToMaturity)} />
            )}
          </div>
        </div>
      )}

      {!form.premium_amount && (
        <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 10 }}>
          Enter premium amount and start date to see auto-calculated invested, current value, and P&amp;L.
        </div>
      )}
    </div>
  )
}

function Row({ label, value, highlight, accent }: { label: string; value: string; highlight?: boolean; accent?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ color: '#9CA3AF' }}>{label}</span>
      <span style={{ color: accent || (highlight ? '#fff' : '#9CA3AF'), fontWeight: highlight || accent ? 600 : 400 }}>
        {value}
      </span>
    </div>
  )
}

export { isLicAssetType } from '../lib/licAsset'
