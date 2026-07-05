'use client'

import Link from 'next/link'
import { supabase } from '../lib/supabase'

type Props = {
  active?: 'dashboard' | 'assets' | 'projections' | 'goals' | 'profile'
}

const links = [
  { href: '/dashboard', key: 'dashboard' as const, label: 'Dashboard' },
  { href: '/assets', key: 'assets' as const, label: 'Assets' },
  { href: '/projections', key: 'projections' as const, label: 'Projections' },
  { href: '/goals', key: 'goals' as const, label: 'Goals' },
  { href: '/profile', key: 'profile' as const, label: 'Profile' },
]

export default function AppNav({ active = 'dashboard' }: Props) {
  return (
    <nav
      style={{
        padding: '0 32px',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: 64,
        position: 'sticky',
        top: 0,
        background: 'rgba(8,14,26,0.95)',
        backdropFilter: 'blur(20px)',
        zIndex: 50,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #00D4AA, #3B82F6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            color: '#fff',
          }}
        >
          W
        </div>
        <span style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>WealthVista</span>
      </div>
      <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
        {links.map(link => (
          <Link
            key={link.key}
            href={link.href}
            style={{
              fontSize: 14,
              color: active === link.key ? '#00D4AA' : '#6B7280',
              fontWeight: active === link.key ? 600 : 400,
              textDecoration: 'none',
            }}
          >
            {link.label}
          </Link>
        ))}
        <button
          onClick={async () => {
            await supabase.auth.signOut()
            window.location.href = '/'
          }}
          style={{
            fontSize: 13,
            color: '#6B7280',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 8,
            padding: '6px 14px',
            cursor: 'pointer',
          }}
        >
          Sign Out
        </button>
      </div>
    </nav>
  )
}
