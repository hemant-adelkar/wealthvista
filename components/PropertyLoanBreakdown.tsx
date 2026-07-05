'use client'

import { computeLoanBreakdown, type LoanBreakdown } from '../lib/propertyAsset'

const fmt = (n: number) => '₹' + n.toLocaleString('en-IN')

export default function PropertyLoanBreakdown({ loan }: { loan: LoanBreakdown }) {
  return (
    <div style={{
      marginBottom: 12,
      padding: '14px 16px',
      background: 'rgba(59,130,246,0.08)',
      border: '1px solid rgba(59,130,246,0.22)',
      borderRadius: 12,
    }}>
      <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        Home loan breakdown
      </div>
      <div style={{ display: 'grid', gap: 8, fontSize: 12 }}>
        <Row label="Original loan amount" value={fmt(loan.loanAmount)} highlight />
        {loan.downPayment > 0 && (
          <Row label="Down payment (your cash at purchase)" value={fmt(loan.downPayment)} />
        )}
        <Row label="Total EMI paid till now" value={fmt(loan.emiPaid)} highlight />
        {loan.canSplitEmi ? (
          <>
            <Row label="Principal repaid (your investment)" value={fmt(loan.principalRepaid)} />
            <Row label="Interest / extra paid to bank" value={fmt(loan.interestPaid)} accent />
            <Row label="Outstanding loan balance" value={fmt(loan.outstanding)} />
          </>
        ) : (
          <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 4 }}>
            Enter outstanding loan balance to split EMI into principal vs interest paid to the bank.
          </div>
        )}
      </div>
    </div>
  )
}

function Row({ label, value, highlight, accent }: { label: string; value: string; highlight?: boolean; accent?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ color: '#9CA3AF' }}>{label}</span>
      <span style={{
        color: accent ? '#F59E0B' : highlight ? '#fff' : '#9CA3AF',
        fontWeight: highlight || accent ? 600 : 400,
      }}>
        {value}
      </span>
    </div>
  )
}

export { computeLoanBreakdown }
