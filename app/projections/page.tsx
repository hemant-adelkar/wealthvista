'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import Link from 'next/link'
import AppNav from '../../components/AppNav'
import {
  buildAssetProjection,
  cagrLabel,
  formatPercent,
  isMutualFundAsset,
  type AssetProjection,
  type NavPoint,
} from '../../lib/projections'

function TrendChart({ projections, years }: { projections: AssetProjection[]; years: number }) {
  const width = 760
  const height = 220
  const pad = { top: 16, right: 16, bottom: 28, left: 72 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const totals = useMemo(() => {
    return Array.from({ length: years + 1 }, (_, year) =>
      projections.reduce((sum, p) => sum + (p.yearly[year]?.value ?? 0), 0),
    )
  }, [projections, years])

  if (totals.length === 0 || totals[0] === 0) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: '#6B7280', fontSize: 13 }}>
        Link mutual fund schemes to see projection trend
      </div>
    )
  }

  const maxVal = Math.max(...totals)
  const minVal = Math.min(...totals)
  const range = maxVal - minVal || 1

  const points = totals
    .map((value, year) => {
      const x = pad.left + (year / years) * innerW
      const y = pad.top + innerH - ((value - minVal) / range) * innerH
      return `${x},${y}`
    })
    .join(' ')

  const fmtShort = (n: number) => {
    if (n >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`
    if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`
    return `₹${Math.round(n).toLocaleString('en-IN')}`
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto' }}>
      {[0, 0.25, 0.5, 0.75, 1].map(t => {
        const y = pad.top + innerH * (1 - t)
        const val = minVal + range * t
        return (
          <g key={t}>
            <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="rgba(255,255,255,0.06)" />
            <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="#6B7280" fontSize="10">
              {fmtShort(val)}
            </text>
          </g>
        )
      })}
      <polyline points={points} fill="none" stroke="#00D4AA" strokeWidth="2.5" />
      {totals.map((value, year) => {
        const x = pad.left + (year / years) * innerW
        const y = pad.top + innerH - ((value - minVal) / range) * innerH
        return <circle key={year} cx={x} cy={y} r="3.5" fill="#3B82F6" />
      })}
      {[0, Math.floor(years / 2), years].map(year => {
        const x = pad.left + (year / years) * innerW
        return (
          <text key={year} x={x} y={height - 6} textAnchor="middle" fill="#6B7280" fontSize="10">
            {year === 0 ? 'Now' : `${year}y`}
          </text>
        )
      })}
    </svg>
  )
}

function NavSparkline({ series }: { series: NavPoint[] }) {
  if (series.length < 2) return null
  const width = 200
  const height = 48
  const navs = series.map(p => p.nav)
  const min = Math.min(...navs)
  const max = Math.max(...navs)
  const range = max - min || 1
  const pts = navs
    .map((nav, i) => {
      const x = (i / (navs.length - 1)) * width
      const y = height - ((nav - min) / range) * (height - 4) - 2
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg width={width} height={height} style={{ display: 'block', marginTop: 8 }}>
      <polyline points={pts} fill="none" stroke="#3B82F6" strokeWidth="1.5" />
    </svg>
  )
}

export default function Projections() {
  const [loading, setLoading] = useState(true)
  const [assets, setAssets] = useState<any[]>([])
  const [navByScheme, setNavByScheme] = useState<Record<number, NavPoint[]>>({})
  const [years, setYears] = useState(10)
  const [lookbackYears, setLookbackYears] = useState(5)
  const [useCustomCagr, setUseCustomCagr] = useState(false)
  const [customCagr, setCustomCagr] = useState(12)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/'; return }

      const { data } = await supabase.from('assets').select('*').eq('user_id', user.id)
      setAssets((data || []).filter(isMutualFundAsset))
      setLoading(false)
    }
    load()
  }, [])

  useEffect(() => {
    async function loadNav() {
      const codes = [...new Set(assets.filter(a => a.scheme_code).map(a => Number(a.scheme_code)))]
      if (codes.length === 0) {
        setNavByScheme({})
        return
      }
      const entries = await Promise.all(
        codes.map(async code => {
          try {
            const res = await fetch(`/api/mf/${code}/nav?years=${lookbackYears}`)
            const data = await res.json()
            return [code, data.navSeries || []] as const
          } catch {
            return [code, []] as const
          }
        }),
      )
      setNavByScheme(Object.fromEntries(entries))
    }
    if (!loading) loadNav()
  }, [assets, lookbackYears, loading])

  const cagrOverride = useCustomCagr ? customCagr / 100 : null

  const projections = useMemo(
    () =>
      assets.map(asset => {
        const code = Number(asset.scheme_code || 0)
        const navSeries = code ? navByScheme[code] || [] : []
        return buildAssetProjection(asset, navSeries, years, lookbackYears, cagrOverride)
      }),
    [assets, navByScheme, years, lookbackYears, cagrOverride],
  )

  const fmt = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
  const totalCurrent = projections.reduce((s, p) => s + p.currentValue, 0)
  const totalProjected = projections.reduce((s, p) => s + p.projectedValue, 0)
  const growth = totalCurrent > 0 ? ((totalProjected - totalCurrent) / totalCurrent) * 100 : 0
  const unlinked = projections.filter(p => !p.linked).length

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#080E1A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00D4AA', fontFamily: 'Sora, sans-serif' }}>
        Loading projections...
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#080E1A', fontFamily: 'Sora, sans-serif' }}>
      <AppNav active="projections" />

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#fff' }}>MF Projections</div>
          <div style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>
            Projections based on actual market NAV performance (AMFI data), your corpus, and monthly SIP
          </div>
        </div>

        {unlinked > 0 && (
          <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 12, padding: '12px 16px', marginBottom: 20, fontSize: 13, color: '#F59E0B' }}>
            {unlinked} fund{unlinked > 1 ? 's' : ''} not linked to a market scheme — edit on Assets page to search and link for accurate projections.
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 24 }}>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: 20 }}>
            <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 6 }}>Current MF Value</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#10B981' }}>{fmt(totalCurrent)}</div>
          </div>
          <div style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 16, padding: 20 }}>
            <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 6 }}>Projected in {years} years</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#3B82F6' }}>{fmt(totalProjected)}</div>
          </div>
          <div style={{ background: 'rgba(0,212,170,0.08)', border: '1px solid rgba(0,212,170,0.2)', borderRadius: 16, padding: 20 }}>
            <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 6 }}>Expected Growth</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#00D4AA' }}>+{growth.toFixed(0)}%</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12, padding: '12px 16px' }}>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 8 }}>CAGR lookback (market NAV)</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {[3, 5, 10].map(y => (
                <button key={y} onClick={() => setLookbackYears(y)}
                  style={{ padding: '6px 12px', borderRadius: 8, border: lookbackYears === y ? '1px solid rgba(0,212,170,0.5)' : '1px solid rgba(255,255,255,0.08)', background: lookbackYears === y ? 'rgba(0,212,170,0.12)' : 'transparent', color: lookbackYears === y ? '#00D4AA' : '#9CA3AF', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                  {y}Y
                </button>
              ))}
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12, padding: '12px 16px', flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 8 }}>Projection horizon: {years} years</div>
            <input type="range" min={1} max={30} value={years} onChange={e => setYears(Number(e.target.value))} style={{ width: '100%', accentColor: '#00D4AA' }} />
          </div>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: 24, marginBottom: 24 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#fff', marginBottom: 16 }}>Portfolio Trend</div>
          <TrendChart projections={projections} years={years} />
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: 20, marginBottom: 24 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#fff', cursor: 'pointer' }}>
            <input type="checkbox" checked={useCustomCagr} onChange={e => setUseCustomCagr(e.target.checked)} />
            Override growth rate manually
          </label>
          {useCustomCagr && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <input type="number" value={customCagr} onChange={e => setCustomCagr(Number(e.target.value))}
                style={{ width: 72, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '6px 8px', color: '#fff' }} />
              <span style={{ fontSize: 12, color: '#6B7280' }}>% CAGR</span>
            </div>
          )}
          <div style={{ fontSize: 12, color: '#6B7280', marginTop: 10 }}>
            CAGR is calculated from actual published market NAV history. Past performance does not guarantee future returns.
          </div>
        </div>

        {projections.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 0', color: '#6B7280' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>📈</div>
            <div style={{ fontSize: 14, marginBottom: 16 }}>No mutual funds found. Add MF assets to see projections.</div>
            <Link href="/assets" style={{ background: 'linear-gradient(135deg, #00D4AA, #3B82F6)', color: '#fff', padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 600 }}>
              Add Mutual Fund
            </Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {projections.map(p => (
              <div key={p.asset.id} style={{ padding: '16px 20px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 15, fontWeight: 600, color: '#fff' }}>{p.asset.name}</div>
                    <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>
                      {formatPercent(p.cagr)} CAGR · {cagrLabel(p.cagrSource, lookbackYears)}
                      {p.historyPoints > 0 ? ` · ${p.historyPoints} NAV points` : ''}
                      {Number(p.asset.monthly_sip || 0) > 0 ? ` · SIP ${fmt(Number(p.asset.monthly_sip))}/mo` : ''}
                    </div>
                    {!p.linked && (
                      <Link href="/assets" style={{ fontSize: 11, color: '#F59E0B', marginTop: 6, display: 'inline-block' }}>
                        Link market fund →
                      </Link>
                    )}
                    {p.marketNavSeries && p.marketNavSeries.length > 1 && (
                      <NavSparkline series={p.marketNavSeries} />
                    )}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 12, color: '#6B7280' }}>Now → {years}y</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#3B82F6', marginTop: 4 }}>
                      {fmt(p.currentValue)} → {fmt(p.projectedValue)}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  {p.yearly.filter((_, i) => i === 0 || i === years || i === Math.floor(years / 2)).map(point => (
                    <div key={point.year} style={{ fontSize: 11, color: '#9CA3AF', background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '6px 10px' }}>
                      {point.year === 0 ? 'Now' : `Year ${point.year}`}: {fmt(point.value)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
