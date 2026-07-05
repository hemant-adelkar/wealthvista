import { supabase } from './supabase'

export function getAuthRedirectUrl(): string {
  if (typeof window === 'undefined') return ''
  return `${window.location.origin}/auth/callback`
}

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getAuthRedirectUrl(),
      queryParams: { prompt: 'select_account' },
    },
  })
  return { error: error ? withAuthHint(error) : null }
}

function withAuthHint(error: { message: string }) {
  if (error.message.includes('provider is not enabled')) {
    return new Error(
      'Google sign-in is not enabled yet. In Supabase Dashboard → Authentication → Providers → Google, turn it ON and add your Google Client ID & Secret. See docs/SUPABASE_SETUP.md',
    )
  }
  return error
}

export function formatIndianMobile(digits: string): string {
  const cleaned = digits.replace(/\D/g, '').slice(-10)
  return cleaned.length === 10 ? `+91${cleaned}` : ''
}

export async function sendPhoneOtp(mobileDigits: string) {
  const phone = formatIndianMobile(mobileDigits)
  if (!phone) {
    return { error: new Error('Enter a valid 10-digit mobile number') }
  }
  const { error } = await supabase.auth.signInWithOtp({ phone })
  return { error: error ? withAuthHint(error) : null, phone }
}

export async function verifyPhoneOtp(phone: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: 'sms',
  })
  return { error }
}
