'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import Link from 'next/link'
import AppNav from '../../components/AppNav'
import { getProfile, profileNeedsCompletion } from '../../lib/profile'

export default function Dashboard() {
  const [user, setUser] = useState<any>(null)
  const [assets, setAssets] = useState<any[]>([])
  const [liabilities, setLiabilities] = useState<any[]>([])
  const [goals, setGoals] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/'; return }
      const profile = await getProfile(user.id)
      if (profileNeedsCompletion(profile)) {
        window.location.href = '/profile'
        return
      }
      setUser(user)
      const [a, l, g] = await Promise.all([
        supabase.from('assets').select('*').eq('user_id', user.id),
        supabase.from('liabilities').select('*').eq('user_id', user.id),
        supabase.from('goals').select('*').eq('user_id', user.id),
      ])
      setAssets(a.data || [])
      setLiabilities(l.data || [])
      setGoals(g.data || [])
      setLoading(false)
    }
    load()
  }, [])

  const totalAssets = assets.reduce((s, a) => s + Number(a.value), 0)
  const totalLiabilities = liabilities.reduce((s, l) => s + Number(l.amount), 0)
  const netWorth = totalAssets - totalLiabilities
  const fmt = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#080E1A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00D4AA', fontFamily: 'Sora, sans-serif' }}>
      Loading your wealth...
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#080E1A', fontFamily: 'Sora, sans-serif' }}>
      <AppNav active="dashboard" />

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 13, color: '#6B7280' }}>Welcome back</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#fff' }}>{user?.user_metadata?.full_name || user?.email}</div>
        </div>

        <div style={{ background: 'linear-gradient(135deg, rgba(0,212,170,0.1), rgba(59,130,246,0.1))', border: '1px solid rgba(0,212,170,0.2)', borderRadius: 24, padding: 40, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 13, color: '#6B7280', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Total Net Worth</div>
            <div style={{ fontSize: 48, fontWeight: 800, color: '#fff' }}>{fmt(netWorth)}</div>
          </div>
          <div style={{ display: 'flex', gap: 32 }}>
            <div>
              <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 4 }}>Assets</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#10B981' }}>{fmt(totalAssets)}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 4 }}>Liabilities</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#EF4444' }}>{fmt(totalLiabilities)}</div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 24 }}>
          {[
            { label: 'Assets', count: assets.length, value: fmt(totalAssets), color: '#10B981', link: '/assets' },
            { label: 'Liabilities', count: liabilities.length, value: fmt(totalLiabilities), color: '#EF4444', link: '/assets' },
            { label: 'Goals', count: goals.length, value: `${goals.length} active`, color: '#3B82F6', link: '/goals' },
          ].map(c => (
            <div key={c.label} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                <span style={{ fontSize: 13, color: '#6B7280' }}>{c.label}</span>
                <span style={{ fontSize: 12, color: c.color }}>{c.count} items</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#fff', marginBottom: 16 }}>{c.value}</div>
              <Link href={c.link} style={{ fontSize: 13, color: c.color, fontWeight: 600 }}>Manage →</Link>
            </div>
          ))}
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>Your Assets</div>
            <Link href="/assets" style={{ fontSize: 13, color: '#00D4AA', fontWeight: 600 }}>Manage →</Link>
          </div>
          {assets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>💰</div>
              <div style={{ fontSize: 14, color: '#6B7280', marginBottom: 16 }}>No assets yet!</div>
              <Link href="/assets" style={{ background: 'linear-gradient(135deg, #00D4AA, #3B82F6)', color: '#fff', padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 600 }}>Add Asset</Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {assets.map(a => (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: 10 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#fff' }}>{a.name}</div>
                    <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{a.type === 'SIP' ? 'Mutual Fund' : a.type}</div>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#10B981' }}>{fmt(Number(a.value))}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
