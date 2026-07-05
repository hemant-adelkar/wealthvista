'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { signInWithGoogle, sendPhoneOtp, verifyPhoneOtp } from '../lib/auth'
import { getPostLoginPath } from '../lib/profile'
import { supabase } from '../lib/supabase'

function LoginForm() {
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [phone, setPhone] = useState('')
  const [mobileDigits, setMobileDigits] = useState('')
  const [otp, setOtp] = useState('')

  useEffect(() => {
    const urlError = searchParams.get('error')
    if (urlError) setError(decodeURIComponent(urlError))
  }, [searchParams])

  async function handleGoogle() {
    setLoading(true)
    setError('')
    const { error } = await signInWithGoogle()
    if (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  async function handleSendOtp() {
    setLoading(true)
    setError('')
    const { error, phone: formatted } = await sendPhoneOtp(mobileDigits)
    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }
    setPhone(formatted!)
    setOtpSent(true)
    setLoading(false)
  }

  async function handleVerifyOtp() {
    setLoading(true)
    setError('')
    const { error } = await verifyPhoneOtp(phone, otp)
    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      window.location.href = await getPostLoginPath(user.id)
    } else {
      window.location.href = '/dashboard'
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#080E1A',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Sora, sans-serif',
        padding: 24,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 24,
          padding: 40,
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #00D4AA, #3B82F6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 24,
              fontWeight: 800,
              color: '#fff',
              margin: '0 auto 12px',
            }}
          >
            W
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: '#fff' }}>WealthVista</div>
          <div style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>
            Sign in with Google or mobile OTP
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <button
            onClick={handleGoogle}
            disabled={loading}
            style={{
              background: '#fff',
              color: '#111',
              fontSize: 15,
              fontWeight: 600,
              padding: '14px',
              borderRadius: 12,
              border: 'none',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '4px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.08)' }} />
            <span style={{ fontSize: 12, color: '#6B7280' }}>or</span>
            <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.08)' }} />
          </div>

          {!otpSent ? (
            <>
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
                  placeholder="Mobile number"
                  value={mobileDigits}
                  onChange={e => setMobileDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  style={inputStyle}
                />
              </div>
              <button
                onClick={handleSendOtp}
                disabled={loading || mobileDigits.length !== 10}
                style={primaryBtnStyle(loading || mobileDigits.length !== 10)}
              >
                {loading ? 'Please wait...' : 'Send OTP'}
              </button>
            </>
          ) : (
            <>
              <div style={{ fontSize: 13, color: '#9CA3AF', textAlign: 'center' }}>
                OTP sent to +91{mobileDigits}
              </div>
              <input
                placeholder="6-digit OTP"
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={inputStyle}
              />
              <button
                onClick={handleVerifyOtp}
                disabled={loading || otp.length < 4}
                style={primaryBtnStyle(loading || otp.length < 4)}
              >
                {loading ? 'Verifying...' : 'Verify & sign in'}
              </button>
              <button
                onClick={() => {
                  setOtpSent(false)
                  setOtp('')
                  setError('')
                }}
                style={{
                  background: 'transparent',
                  color: '#6B7280',
                  fontSize: 13,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                Change number
              </button>
            </>
          )}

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
        </div>
      </div>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

function primaryBtnStyle(disabled: boolean): React.CSSProperties {
  return {
    background: 'linear-gradient(135deg, #00D4AA, #3B82F6)',
    color: '#fff',
    fontSize: 15,
    fontWeight: 700,
    padding: '14px',
    borderRadius: 12,
    border: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.7 : 1,
  }
}

const inputStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 10,
  padding: '13px 16px',
  fontSize: 14,
  color: '#fff',
  outline: 'none',
  width: '100%',
  fontFamily: 'Sora, sans-serif',
}

export default function Home() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#080E1A' }} />}>
      <LoginForm />
    </Suspense>
  )
}
