'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import AppNav from '../../components/AppNav'
import { formatPanInput, isValidPan, normalizePan } from '../../lib/pan'
import { getProfile, upsertProfile } from '../../lib/profile'

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState({ full_name: '', mobile: '', pan: '' })

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        window.location.href = '/'
        return
      }
      setUser(user)

      const profile = await getProfile(user.id)
      const authMobile = user.phone?.replace(/^\+91/, '') || ''
      setForm({
        full_name: profile?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || '',
        mobile: profile?.mobile?.replace(/^\+91/, '') || authMobile,
        pan: profile?.pan || '',
      })
      setLoading(false)
    }
    load()
  }, [])

  async function handleSave() {
    setError('')
    setSaved(false)

    if (!form.full_name.trim()) {
      setError('Full name is required')
      return
    }
    if (form.pan && !isValidPan(form.pan)) {
      setError('Invalid PAN format (e.g. ABCDE1234F)')
      return
    }
    if (form.mobile && !/^\d{10}$/.test(form.mobile.replace(/\D/g, ''))) {
      setError('Mobile must be 10 digits')
      return
    }

    setSaving(true)
    const mobileDigits = form.mobile.replace(/\D/g, '').slice(-10)
    const { error: saveError } = await upsertProfile(user.id, {
      full_name: form.full_name.trim(),
      mobile: mobileDigits ? `+91${mobileDigits}` : null,
      pan: form.pan ? normalizePan(form.pan) : null,
    })

    if (saveError) {
      setError(saveError.message)
      setSaving(false)
      return
    }

    setSaved(true)
    setSaving(false)
    setTimeout(() => {
      window.location.href = '/dashboard'
    }, 800)
  }

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#080E1A',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#00D4AA',
          fontFamily: 'Sora, sans-serif',
        }}
      >
        Loading profile...
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#080E1A', fontFamily: 'Sora, sans-serif' }}>
      <AppNav active="profile" />
      <div style={{ maxWidth: 520, margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ fontSize: 24, fontWeight: 800, color: '#fff', marginBottom: 8 }}>Your profile</div>
        <div style={{ fontSize: 13, color: '#6B7280', marginBottom: 32 }}>
          Required for wealth tracking. PAN and mobile will be used for auto-import in Phase 2.
        </div>

        <div
          style={{
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 16,
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Full name *</div>
            <input
              placeholder="Your name"
              value={form.full_name}
              onChange={e => setForm({ ...form, full_name: e.target.value })}
              style={inputStyle}
            />
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Mobile (+91)</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <span
                style={{
                  ...inputStyle,
                  width: 'auto',
                  flexShrink: 0,
                  color: '#6B7280',
                  background: 'rgba(255,255,255,0.02)',
                }}
              >
                +91
              </span>
              <input
                placeholder="9876543210"
                value={form.mobile}
                onChange={e => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                style={inputStyle}
              />
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>PAN (optional for now)</div>
            <input
              placeholder="ABCDE1234F"
              value={form.pan}
              onChange={e => setForm({ ...form, pan: formatPanInput(e.target.value) })}
              style={inputStyle}
            />
          </div>
          <div style={{ fontSize: 12, color: '#6B7280' }}>
            Signed in as {user?.email || user?.phone || 'your account'}
          </div>

          {error && (
            <div
              style={{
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
          {saved && (
            <div style={{ fontSize: 13, color: '#10B981' }}>Profile saved. Redirecting...</div>
          )}

          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              background: 'linear-gradient(135deg, #00D4AA, #3B82F6)',
              color: '#fff',
              fontSize: 14,
              fontWeight: 700,
              padding: '12px',
              borderRadius: 10,
              border: 'none',
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.7 : 1,
              marginTop: 4,
            }}
          >
            {saving ? 'Saving...' : 'Save & continue'}
          </button>
        </div>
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
}
