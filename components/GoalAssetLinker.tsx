'use client'

import { useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  allocationAmount,
  allocationStatus,
  formatAllocationPeriod,
  GOAL_ASSET_HINTS,
  isAllocationActive,
  maxAllowedPctInPeriod,
  sortAssetsForGoal,
  suggestNextStartDate,
  validateAllocation,
  type AssetRow,
  type GoalAllocation,
} from '../lib/goalProgress'

type Props = {
  goalId: string
  goalCategory: string
  userId: string
  assets: AssetRow[]
  allocations: GoalAllocation[]
  allAllocations: GoalAllocation[]
  onUpdated: () => void
}

const inputStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 13,
  color: '#fff',
  outline: 'none',
  fontFamily: 'Sora, sans-serif',
}

const statusColors: Record<string, { bg: string; border: string; color: string }> = {
  active: { bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)', color: '#10B981' },
  upcoming: { bg: 'rgba(59,130,246,0.12)', border: 'rgba(59,130,246,0.3)', color: '#3B82F6' },
  ended: { bg: 'rgba(107,114,128,0.12)', border: 'rgba(107,114,128,0.3)', color: '#6B7280' },
}

export default function GoalAssetLinker({
  goalId,
  goalCategory,
  userId,
  assets,
  allocations,
  allAllocations,
  onUpdated,
}: Props) {
  const [open, setOpen] = useState(allocations.length === 0)
  const [adding, setAdding] = useState(false)
  const [pickAssetId, setPickAssetId] = useState('')
  const [pickPct, setPickPct] = useState('100')
  const [pickFrom, setPickFrom] = useState('')
  const [pickUntil, setPickUntil] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const goalLinks = allocations.filter(a => a.goal_id === goalId)
  const linkedOnThisGoal = new Set(goalLinks.map(a => a.asset_id))
  const available = sortAssetsForGoal(assets, goalCategory).filter(a => !linkedOnThisGoal.has(a.id))
  const hints = GOAL_ASSET_HINTS[goalCategory] || []
  const fmt = (n: number) => '₹' + n.toLocaleString('en-IN')

  function onPickAsset(assetId: string) {
    setPickAssetId(assetId)
    const suggested = suggestNextStartDate(assetId, allAllocations)
    setPickFrom(suggested)
    const max = maxAllowedPctInPeriod(assetId, suggested || null, pickUntil || null, allAllocations)
    setPickPct(String(Math.min(100, max || 100)))
  }

  async function addLink() {
    setError('')
    if (!pickAssetId) {
      setError('Select an asset')
      return
    }
    const pct = Number(pickPct)
    const from = pickFrom || null
    const until = pickUntil || null
    const err = validateAllocation(pickAssetId, pct, from, until, allAllocations)
    if (err) {
      setError(err)
      return
    }
    setSaving(true)
    const { error: dbErr } = await supabase.from('goal_asset_allocations').insert({
      user_id: userId,
      goal_id: goalId,
      asset_id: pickAssetId,
      allocation_pct: pct,
      effective_from: from,
      effective_until: until,
    })
    setSaving(false)
    if (dbErr) {
      setError(dbErr.message)
      return
    }
    setPickAssetId('')
    setPickPct('100')
    setPickFrom('')
    setPickUntil('')
    setAdding(false)
    onUpdated()
  }

  async function removeLink(linkId: string) {
    setError('')
    await supabase.from('goal_asset_allocations').delete().eq('id', linkId)
    onUpdated()
  }

  return (
    <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        style={{ background: 'none', border: 'none', color: '#00D4AA', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0, fontFamily: 'Sora, sans-serif' }}
      >
        {open ? '▼' : '▶'} Linked assets ({goalLinks.length})
      </button>

      {open && (
        <div style={{ marginTop: 12 }}>
          {hints.length > 0 && (
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 10 }}>
              Suggested for {goalCategory}: {hints.join(', ')}
            </div>
          )}

          {goalLinks.length === 0 && !adding && (
            <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 10 }}>
              Link assets with % and optional date range. Same asset can move to another goal after its end date.
            </div>
          )}

          {goalLinks.map(link => {
            const asset = assets.find(a => a.id === link.asset_id)
            if (!asset) return null
            return (
              <AllocationRow
                key={link.id}
                link={link}
                asset={asset}
                allAllocations={allAllocations}
                fmt={fmt}
                onError={setError}
                onSaved={onUpdated}
                onRemove={() => removeLink(link.id!)}
              />
            )
          })}

          {error && <div style={{ fontSize: 11, color: '#EF4444', marginBottom: 8 }}>{error}</div>}

          {adding ? (
            <div style={{ marginTop: 8, padding: 12, background: 'rgba(255,255,255,0.02)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 4 }}>Asset</div>
                  <select
                    value={pickAssetId}
                    onChange={e => onPickAsset(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Select asset…</option>
                    {available.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.type}) — {fmt(Number(a.value))}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 4 }}>%</div>
                  <input
                    type="number"
                    min={1}
                    max={pickAssetId ? maxAllowedPctInPeriod(pickAssetId, pickFrom || null, pickUntil || null, allAllocations) : 100}
                    value={pickPct}
                    onChange={e => setPickPct(e.target.value)}
                    style={{ ...inputStyle, width: 72 }}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 4 }}>From</div>
                  <input
                    type="date"
                    value={pickFrom}
                    onChange={e => {
                      setPickFrom(e.target.value)
                      if (pickAssetId) {
                        const max = maxAllowedPctInPeriod(pickAssetId, e.target.value || null, pickUntil || null, allAllocations)
                        setPickPct(String(Math.min(Number(pickPct) || 100, max || 100)))
                      }
                    }}
                    style={{ ...inputStyle, width: 140, colorScheme: 'dark' }}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 4 }}>Until</div>
                  <input
                    type="date"
                    value={pickUntil}
                    onChange={e => {
                      setPickUntil(e.target.value)
                      if (pickAssetId) {
                        const max = maxAllowedPctInPeriod(pickAssetId, pickFrom || null, e.target.value || null, allAllocations)
                        setPickPct(String(Math.min(Number(pickPct) || 100, max || 100)))
                      }
                    }}
                    style={{ ...inputStyle, width: 140, colorScheme: 'dark' }}
                  />
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#6B7280', marginTop: 8 }}>
                Leave &quot;From&quot; empty to start now. Set &quot;Until&quot; (e.g. Dec 2028) so this asset can fund the next goal after that.
                {pickAssetId && suggestNextStartDate(pickAssetId, allAllocations) && (
                  <span style={{ color: '#3B82F6', marginLeft: 6 }}>
                    Suggested start: day after previous allocation ends.
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="button" onClick={addLink} disabled={saving || available.length === 0}
                  style={{ background: 'rgba(0,212,170,0.15)', border: '1px solid rgba(0,212,170,0.3)', color: '#00D4AA', borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                  {saving ? '…' : 'Add'}
                </button>
                <button type="button" onClick={() => { setAdding(false); setError('') }}
                  style={{ background: 'transparent', border: 'none', color: '#6B7280', fontSize: 12, cursor: 'pointer' }}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              disabled={available.length === 0 && assets.length > 0}
              style={{ marginTop: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', borderRadius: 8, padding: '8px 14px', fontSize: 12, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}
            >
              + Link asset
            </button>
          )}

          {assets.length === 0 && (
            <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 8 }}>
              Add assets first on the Assets page, then link them here.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function AllocationRow({
  link,
  asset,
  allAllocations,
  fmt,
  onError,
  onSaved,
  onRemove,
}: {
  link: GoalAllocation
  asset: AssetRow
  allAllocations: GoalAllocation[]
  fmt: (n: number) => string
  onError: (s: string) => void
  onSaved: () => void
  onRemove: () => void
}) {
  const [pct, setPct] = useState(String(link.allocation_pct))
  const [from, setFrom] = useState(link.effective_from?.split('T')[0] || '')
  const [until, setUntil] = useState(link.effective_until?.split('T')[0] || '')

  const draft: GoalAllocation = {
    ...link,
    allocation_pct: Number(pct) || link.allocation_pct,
    effective_from: from || null,
    effective_until: until || null,
  }
  const status = allocationStatus(draft)
  const active = isAllocationActive(draft)
  const contributed = active ? allocationAmount(asset.value, Number(pct) || link.allocation_pct) : 0
  const sc = statusColors[status]

  async function save() {
    const n = Number(pct)
    const err = validateAllocation(
      link.asset_id,
      n,
      from || null,
      until || null,
      allAllocations,
      link.id,
    )
    if (err) {
      onError(err)
      setPct(String(link.allocation_pct))
      setFrom(link.effective_from?.split('T')[0] || '')
      setUntil(link.effective_until?.split('T')[0] || '')
      return
    }
    onError('')
    await supabase.from('goal_asset_allocations').update({
      allocation_pct: n,
      effective_from: from || null,
      effective_until: until || null,
    }).eq('id', link.id!)
    onSaved()
  }

  return (
    <div style={{ marginBottom: 10, padding: 10, background: 'rgba(255,255,255,0.02)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.05)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 140 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 13, color: '#fff', fontWeight: 600 }}>{asset.name}</div>
            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 6, background: sc.bg, border: `1px solid ${sc.border}`, color: sc.color, textTransform: 'capitalize' }}>
              {status}
            </span>
          </div>
          <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>
            {asset.type} · {fmt(Number(asset.value))} · {formatAllocationPeriod(from || null, until || null)}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input
            type="number"
            min={1}
            max={100}
            value={pct}
            onChange={e => setPct(e.target.value)}
            onBlur={save}
            style={{ ...inputStyle, width: 56 }}
          />
          <span style={{ fontSize: 11, color: '#6B7280' }}>%</span>
        </div>
        {active && (
          <div style={{ fontSize: 12, color: '#10B981', fontWeight: 600, minWidth: 80 }}>
            {fmt(contributed)}
          </div>
        )}
        <button
          type="button"
          onClick={onRemove}
          style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#EF4444', borderRadius: 6, padding: '4px 8px', fontSize: 11, cursor: 'pointer' }}
        >
          Remove
        </button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 10, color: '#6B7280', marginBottom: 2 }}>From</div>
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} onBlur={save}
            style={{ ...inputStyle, width: 130, fontSize: 12, colorScheme: 'dark' }} />
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#6B7280', marginBottom: 2 }}>Until</div>
          <input type="date" value={until} onChange={e => setUntil(e.target.value)} onBlur={save}
            style={{ ...inputStyle, width: 130, fontSize: 12, colorScheme: 'dark' }} />
        </div>
      </div>
    </div>
  )
}
