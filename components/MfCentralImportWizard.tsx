'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../lib/supabase'
import { getProfile } from '../lib/profile'
import { applyMfCentralImport, profileReadyForImport } from '../lib/import/applyMfCentralImport'
import type { ImportableHolding, MfCentralApplyResult, MfCentralSyncResponse } from '../lib/import/mfCentralTypes'

type Props = {
  open: boolean
  userId: string
  onClose: () => void
  onImported: () => void
}

type Step = 'profile' | 'otp' | 'review' | 'done'

export default function MfCentralImportWizard({ open, userId, onClose, onImported }: Props) {
  const [step, setStep] = useState<Step>('otp')
  const [profileMissing, setProfileMissing] = useState<string[]>([])
  const [pan, setPan] = useState('')
  const [mobile, setMobile] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'mock' | 'live'>('mock')
  const [holdings, setHoldings] = useState<ImportableHolding[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [result, setResult] = useState<MfCentralApplyResult | null>(null)

  useEffect(() => {
    if (!open) return
    setStep('otp')
    setOtp('')
    setError('')
    setHoldings([])
    setSelected(new Set())
    setResult(null)
    loadProfile()
  }, [open, userId])

  async function loadProfile() {
    const profile = await getProfile(userId)
    const { ready, missing } = profileReadyForImport(profile)
    setPan(profile?.pan || '')
    setMobile(profile?.mobile || '')
    if (!ready) {
      setProfileMissing(missing)
      setStep('profile')
    } else {
      setProfileMissing([])
      setStep('otp')
    }
  }

  async function handleFetch() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/import/mf-central/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp, pan, mobile }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to fetch holdings')
        return
      }
      const sync = data as MfCentralSyncResponse
      setMode(sync.mode)
      setHoldings(sync.holdings)
      setSelected(new Set(sync.holdings.map(h => h.externalId)))
      setStep('review')
    } catch {
      setError('Network error. Try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleImport() {
    const toImport = holdings.filter(h => selected.has(h.externalId))
    if (toImport.length === 0) return
    setLoading(true)
    setError('')
    const applyResult = await applyMfCentralImport(supabase, userId, toImport)
    setResult(applyResult)
    setStep('done')
    setLoading(false)
    onImported()
  }

  function toggle(id: string) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  if (!open) return null

  const fmt = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: 24,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '90vh',
          overflow: 'auto',
          background: '#0F172A',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 20,
          padding: 28,
        }}
      >
        <div style={{ fontSize: 20, fontWeight: 800, color: '#fff', marginBottom: 4 }}>
          Import from MF Central
        </div>
        <div style={{ fontSize: 13, color: '#6B7280', marginBottom: 20 }}>
          {mode === 'mock' && step !== 'done'
            ? 'Demo mode — use any 6-digit OTP (e.g. 123456)'
            : 'Sync mutual fund holdings into your portfolio'}
        </div>

        {step === 'profile' && (
          <>
            <div
              style={{
                background: 'rgba(245,158,11,0.1)',
                border: '1px solid rgba(245,158,11,0.25)',
                borderRadius: 12,
                padding: 16,
                marginBottom: 16,
                fontSize: 13,
                color: '#F59E0B',
                lineHeight: 1.6,
              }}
            >
              Add {profileMissing.join(' and ')} in your profile before importing.
              MF Central requires PAN and mobile for verification.
            </div>
            <Link
              href="/profile"
              style={{
                display: 'block',
                textAlign: 'center',
                background: 'linear-gradient(135deg, #00D4AA, #3B82F6)',
                color: '#fff',
                fontSize: 14,
                fontWeight: 700,
                padding: '12px',
                borderRadius: 10,
                textDecoration: 'none',
              }}
            >
              Complete profile
            </Link>
          </>
        )}

        {step === 'otp' && (
          <>
            <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 12 }}>
              PAN ending …{pan.slice(-4) || '****'} · Mobile {mobile || '—'}
            </div>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>MF Central OTP</div>
            <input
              placeholder="6-digit OTP"
              value={otp}
              onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              style={inputStyle}
            />
            <button
              onClick={handleFetch}
              disabled={loading || otp.length !== 6}
              style={primaryBtn(loading || otp.length !== 6)}
            >
              {loading ? 'Fetching holdings…' : 'Verify & fetch holdings'}
            </button>
          </>
        )}

        {step === 'review' && (
          <>
            <div style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 12 }}>
              {holdings.length} holdings found · select what to import
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {holdings.map(h => (
                <label
                  key={h.externalId}
                  style={{
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                    padding: 14,
                    background: selected.has(h.externalId)
                      ? 'rgba(0,212,170,0.08)'
                      : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${selected.has(h.externalId) ? 'rgba(0,212,170,0.25)' : 'rgba(255,255,255,0.06)'}`,
                    borderRadius: 12,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selected.has(h.externalId)}
                    onChange={() => toggle(h.externalId)}
                    style={{ marginTop: 4 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#fff' }}>
                      {h.schemeNameResolved}
                    </div>
                    <div style={{ fontSize: 11, color: '#6B7280', marginTop: 4 }}>
                      Folio {h.folio} · {h.units.toFixed(3)} units @ {fmt(h.nav)}
                      {h.monthlySip ? ` · SIP ${fmt(h.monthlySip)}/mo` : ''}
                    </div>
                    {!h.linked && (
                      <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 4 }}>
                        Scheme not linked to market NAV
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#10B981' }}>
                    {fmt(h.value)}
                  </div>
                </label>
              ))}
            </div>
            <button
              onClick={handleImport}
              disabled={loading || selected.size === 0}
              style={primaryBtn(loading || selected.size === 0)}
            >
              {loading ? 'Importing…' : `Import ${selected.size} holding${selected.size !== 1 ? 's' : ''}`}
            </button>
          </>
        )}

        {step === 'done' && result && (
          <>
            <div
              style={{
                background: 'rgba(16,185,129,0.1)',
                border: '1px solid rgba(16,185,129,0.25)',
                borderRadius: 12,
                padding: 20,
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 16, fontWeight: 700, color: '#10B981', marginBottom: 8 }}>
                Import complete
              </div>
              <div style={{ fontSize: 13, color: '#9CA3AF', lineHeight: 1.8 }}>
                {result.inserted} new · {result.updated} updated
                {result.skipped > 0 ? ` · ${result.skipped} skipped` : ''}
              </div>
            </div>
            <button onClick={onClose} style={primaryBtn(false)}>
              Done
            </button>
          </>
        )}

        {error && (
          <div
            style={{
              marginTop: 12,
              fontSize: 13,
              color: '#EF4444',
              background: 'rgba(239,68,68,0.08)',
              padding: '10px 14px',
              borderRadius: 8,
            }}
          >
            {error}
          </div>
        )}

        {step !== 'done' && (
          <button
            onClick={onClose}
            style={{
              marginTop: 12,
              width: '100%',
              background: 'transparent',
              color: '#6B7280',
              fontSize: 13,
              border: 'none',
              cursor: 'pointer',
              padding: 8,
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}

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
  marginBottom: 12,
}

function primaryBtn(disabled: boolean): React.CSSProperties {
  return {
    width: '100%',
    background: 'linear-gradient(135deg, #00D4AA, #3B82F6)',
    color: '#fff',
    fontSize: 14,
    fontWeight: 700,
    padding: '12px',
    borderRadius: 10,
    border: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.6 : 1,
  }
}
