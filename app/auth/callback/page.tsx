'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import { getPostLoginPath } from '../../../lib/profile'

function AuthCallbackInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [message, setMessage] = useState('Signing you in...')

  useEffect(() => {
    async function finishLogin() {
      const code = searchParams.get('code')
      const errorDescription = searchParams.get('error_description')

      if (errorDescription) {
        router.replace(`/?error=${encodeURIComponent(errorDescription)}`)
        return
      }

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (error) {
          router.replace(`/?error=${encodeURIComponent(error.message)}`)
          return
        }
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setMessage('Could not complete sign in. Redirecting...')
        router.replace('/')
        return
      }

      const path = await getPostLoginPath(user.id)
      router.replace(path)
    }

    finishLogin()
  }, [router, searchParams])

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
      {message}
    </div>
  )
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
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
          Signing you in...
        </div>
      }
    >
      <AuthCallbackInner />
    </Suspense>
  )
}
