'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import AppNav from '../../components/AppNav'
import GoalAssetLinker from '../../components/GoalAssetLinker'
import {
  allocationStatus,
  computeGoalFundedAmount,
  computeGoalProgressPct,
  GOAL_CATEGORIES,
  type GoalAllocation,
} from '../../lib/goalProgress'
import {
  formatRecurrenceShort,
  getCurrentPeriodLabel,
  getGoalProgressCaption,
  getGoalTargetLabel,
  isRecurringGoal,
  RECURRENCE_OPTIONS,
  type GoalRecurrence,
} from '../../lib/goalRecurrence'

export default function Goals() {
  const [user, setUser] = useState<any>(null)
  const [goals, setGoals] = useState<any[]>([])
  const [assets, setAssets] = useState<any[]>([])
  const [allocations, setAllocations] = useState<GoalAllocation[]>([])
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({
    name: '',
    category: 'Retirement',
    target_amount: '',
    target_date: '',
    current_amount: '',
    recurrence: 'none' as GoalRecurrence,
    recurrence_start: '',
  })

  const formPanelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!showForm || !formPanelRef.current) return
    const navOffset = 80
    requestAnimationFrame(() => {
      const el = formPanelRef.current
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY - navOffset
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    })
  }, [showForm])

  const reload = useCallback(async (userId: string) => {
    const [g, a, al] = await Promise.all([
      supabase.from('goals').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('assets').select('id, name, type, value').eq('user_id', userId).order('name'),
      supabase.from('goal_asset_allocations').select('*').eq('user_id', userId),
    ])
    setGoals(g.data || [])
    setAssets(a.data || [])
    setAllocations(al.data || [])
  }, [])

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/'; return }
      setUser(user)
      await reload(user.id)
      setLoading(false)
    }
    load()
  }, [reload])

  async function addGoal() {
    if (!form.name || !form.target_amount) return
    setSaving(true)
    const { data } = await supabase.from('goals').insert({
      user_id: user.id,
      name: form.name,
      category: form.category,
      target_amount: Number(form.target_amount),
      current_amount: Number(form.current_amount || 0),
      target_date: form.target_date || null,
      recurrence: form.recurrence,
      recurrence_start: form.recurrence_start || null,
    }).select()
    if (data) setGoals([data[0], ...goals])
    setForm({
      name: '',
      category: 'Retirement',
      target_amount: '',
      target_date: '',
      current_amount: '',
      recurrence: 'none',
      recurrence_start: '',
    })
    setShowForm(false)
    setSaving(false)
  }

  async function deleteGoal(id: string) {
    await supabase.from('goals').delete().eq('id', id)
    setGoals(goals.filter(g => g.id !== id))
    setAllocations(allocations.filter(a => a.goal_id !== id))
  }

  function goalFunded(g: any) {
    const fromAssets = computeGoalFundedAmount(g.id, allocations, assets, 0)
    const hasLinks = allocations.some(a => a.goal_id === g.id)
    if (hasLinks) return fromAssets + Number(g.current_amount || 0)
    return Number(g.current_amount || 0)
  }

  const fmt = (n: number) => '₹' + n.toLocaleString('en-IN')

  if (loading) return <div style={{ minHeight: '100vh', background: '#080E1A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00D4AA', fontFamily: 'Sora, sans-serif' }}>Loading...</div>

  return (
    <div style={{ minHeight: '100vh', background: '#080E1A', fontFamily: 'Sora, sans-serif' }}>
      <AppNav active="goals" />

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#fff' }}>Financial Goals</div>
            <div style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>Link assets with date ranges — same asset can fund goals in sequence</div>
          </div>
          <button onClick={() => setShowForm(true)} style={{ background: 'linear-gradient(135deg, #00D4AA, #3B82F6)', color: '#fff', fontSize: 14, fontWeight: 700, padding: '10px 20px', borderRadius: 10, border: 'none', cursor: 'pointer' }}>
            + Add Goal
          </button>
        </div>

        {showForm && (
          <div ref={formPanelRef} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 24, marginBottom: 24, scrollMarginTop: 80 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#fff', marginBottom: 16 }}>New Goal</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
              <input placeholder="Goal Name (e.g. Retire at 45)" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} style={inputStyle} />
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={inputStyle}>
                {GOAL_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={form.recurrence} onChange={e => setForm({ ...form, recurrence: e.target.value as GoalRecurrence })} style={inputStyle}>
                {RECURRENCE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <input
                placeholder={isRecurringGoal(form.recurrence) ? 'Target per period (₹)' : 'Target Amount (₹)'}
                type="number"
                value={form.target_amount}
                onChange={e => setForm({ ...form, target_amount: e.target.value })}
                style={inputStyle}
              />
              {isRecurringGoal(form.recurrence) && (
                <input
                  placeholder="Period start date (optional)"
                  type="date"
                  value={form.recurrence_start}
                  onChange={e => setForm({ ...form, recurrence_start: e.target.value })}
                  style={{ ...inputStyle, colorScheme: 'dark' }}
                />
              )}
              <input placeholder="Target Date (optional)" type="date" value={form.target_date} onChange={e => setForm({ ...form, target_date: e.target.value })} style={{ ...inputStyle, colorScheme: 'dark' }} />
              <input placeholder="Other savings (₹, optional — not in assets)" type="number" value={form.current_amount} onChange={e => setForm({ ...form, current_amount: e.target.value })} style={{ ...inputStyle, gridColumn: isRecurringGoal(form.recurrence) ? undefined : '1 / -1' }} />
            </div>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 12 }}>
              {isRecurringGoal(form.recurrence)
                ? 'Recurring goal: target resets each period. Link assets to track live progress for the current month/quarter/year.'
                : 'After saving, link MF, stocks, gold, EPF, PPF and other assets to auto-track progress.'}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={addGoal} disabled={saving} style={{ background: 'linear-gradient(135deg, #00D4AA, #3B82F6)', color: '#fff', fontSize: 14, fontWeight: 700, padding: '10px 24px', borderRadius: 10, border: 'none', cursor: 'pointer' }}>
                {saving ? 'Saving...' : 'Save Goal'}
              </button>
              <button onClick={() => setShowForm(false)} style={{ background: 'rgba(255,255,255,0.05)', color: '#6B7280', fontSize: 14, padding: '10px 24px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)', cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {goals.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🎯</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#fff', marginBottom: 8 }}>No goals yet</div>
            <div style={{ fontSize: 14, color: '#6B7280', marginBottom: 24 }}>Set a goal, then link your assets to track real progress</div>
            <button onClick={() => setShowForm(true)} style={{ background: 'linear-gradient(135deg, #00D4AA, #3B82F6)', color: '#fff', fontSize: 14, fontWeight: 700, padding: '12px 28px', borderRadius: 10, border: 'none', cursor: 'pointer' }}>
              Add Your First Goal
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {goals.map(g => {
              const funded = goalFunded(g)
              const pct = computeGoalProgressPct(funded, Number(g.target_amount))
              const goalAllocs = allocations.filter(a => a.goal_id === g.id)
              const linkCount = goalAllocs.length
              const activeCount = goalAllocs.filter(a => allocationStatus(a) === 'active').length
              const upcomingCount = goalAllocs.filter(a => allocationStatus(a) === 'upcoming').length
              const hasLinks = linkCount > 0
              const recurring = isRecurringGoal(g.recurrence)
              const periodLabel = getCurrentPeriodLabel(g.recurrence)
              return (
                <div key={g.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>{g.name}</div>
                        {recurring && (
                          <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.3)', color: '#3B82F6' }}>
                            {formatRecurrenceShort(g.recurrence)}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 3 }}>
                        {g.category}
                        {recurring && periodLabel ? ` · ${periodLabel}` : ''}
                        {g.target_date ? ` · By: ${new Date(g.target_date).toLocaleDateString('en-IN')}` : ''}
                        {hasLinks ? ` · ${activeCount} active${upcomingCount ? `, ${upcomingCount} scheduled` : ''}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>{pct}%</div>
                      <button onClick={() => deleteGoal(g.id)} style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#EF4444', borderRadius: 8, padding: '6px 12px', fontSize: 12, cursor: 'pointer' }}>
                        Delete
                      </button>
                    </div>
                  </div>
                  <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 4, marginBottom: 12 }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: pct >= 100 ? '#10B981' : 'linear-gradient(90deg, #00D4AA, #3B82F6)', borderRadius: 4, transition: 'width 0.5s' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <span style={{ fontSize: 13, color: '#6B7280' }}>
                      {getGoalProgressCaption(g.recurrence)}: <span style={{ color: '#10B981', fontWeight: 600 }}>{fmt(funded)}</span>
                      {upcomingCount > 0 && (
                        <span style={{ fontSize: 11, marginLeft: 6, color: '#3B82F6' }}>
                          ({upcomingCount} asset{upcomingCount > 1 ? 's' : ''} scheduled)
                        </span>
                      )}
                    </span>
                    <span style={{ fontSize: 13, color: '#6B7280' }}>
                      Target: <span style={{ color: '#fff', fontWeight: 600 }}>{getGoalTargetLabel(Number(g.target_amount), g.recurrence)}</span>
                    </span>
                  </div>

                  {user && (
                    <GoalAssetLinker
                      goalId={g.id}
                      goalCategory={g.category}
                      userId={user.id}
                      assets={assets}
                      allocations={goalAllocs}
                      allAllocations={allocations}
                      onUpdated={() => reload(user.id)}
                    />
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 10, padding: '12px 14px', fontSize: 14, color: '#fff',
  outline: 'none', width: '100%', fontFamily: 'Sora, sans-serif',
}
