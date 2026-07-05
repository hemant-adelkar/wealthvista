'use client'
import { useEffect, useRef, useState } from 'react'

type Scheme = { schemeCode: number; schemeName: string }

type Props = {
  schemeCode?: number | null
  schemeName?: string | null
  onSelect: (scheme: Scheme, latestNav?: number, navDate?: string) => void
  onClear: () => void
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

function isRegularPlan(name: string) {
  const n = name.toLowerCase()
  return n.includes('regular plan') || (/\bregular\b/.test(n) && !n.includes('direct'))
}

function isDirectGrowth(name: string) {
  const n = name.toLowerCase()
  return n.includes('direct') && n.includes('growth') && !n.includes('idcw') && !n.includes('dividend')
}

export default function MfSchemeSearch({ schemeCode, schemeName, onSelect, onClear }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Scheme[]>([])
  const [searching, setSearching] = useState(false)
  const [linkingCode, setLinkingCode] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [switching, setSwitching] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requestIdRef = useRef(0)
  const wrapRef = useRef<HTMLDivElement>(null)

  const trimmedQuery = query.trim()
  const isNumericQuery = /^\d+$/.test(trimmedQuery)
  const minQueryLen = isNumericQuery ? 5 : 2
  const canSearch = trimmedQuery.length >= minQueryLen
  const canLinkByCode = /^\d{5,7}$/.test(trimmedQuery)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!canSearch) {
      setResults([])
      setSearchError(null)
      setOpen(false)
      return
    }
    debounceRef.current = setTimeout(async () => {
      const requestId = ++requestIdRef.current
      setSearching(true)
      setSearchError(null)
      try {
        const res = await fetch(`/api/mf/search?q=${encodeURIComponent(trimmedQuery)}`)
        if (requestId !== requestIdRef.current) return
        const data = await res.json()
        if (!res.ok) {
          setResults([])
          setSearchError(typeof data?.error === 'string' ? data.error : 'Search temporarily unavailable — try again or link by code below.')
          setOpen(true)
          return
        }
        setResults(Array.isArray(data) ? data : [])
        setOpen(true)
        // Exact scheme code match — link immediately (e.g. 120754)
        if (
          isNumericQuery
          && Array.isArray(data)
          && data.length === 1
          && String(data[0].schemeCode) === trimmedQuery
        ) {
          pickScheme(data[0])
        }
      } catch {
        if (requestId !== requestIdRef.current) return
        setResults([])
        setSearchError('Search temporarily unavailable — try again or link by code below.')
        setOpen(true)
      } finally {
        if (requestId === requestIdRef.current) setSearching(false)
      }
    }, 350)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query, canSearch, trimmedQuery])

  async function fetchLatestForScheme(scheme: Scheme) {
    let latestNav: number | undefined
    let navDate: string | undefined
    try {
      const res = await fetch(`/api/mf/${scheme.schemeCode}/latest`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        if (data.nav) latestNav = Number(data.nav)
        if (data.navDate) navDate = data.navDate
      }
    } catch { /* ignore */ }
    return { latestNav, navDate }
  }

  async function linkBySchemeCode(code: number) {
    setLinkingCode(true)
    setSearchError(null)
    try {
      const res = await fetch(`/api/mf/${code}/latest`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) {
        setSearchError(`Scheme code ${code} not found in AMFI database.`)
        return
      }
      setQuery('')
      setOpen(false)
      onSelect(
        { schemeCode: data.schemeCode ?? code, schemeName: data.schemeName },
        data.nav ? Number(data.nav) : undefined,
        data.navDate || undefined,
      )
    } catch {
      setSearchError('Could not reach market data API. Check your connection and try again.')
    } finally {
      setLinkingCode(false)
    }
  }

  async function pickScheme(scheme: Scheme) {
    setQuery('')
    setOpen(false)
    const { latestNav, navDate } = await fetchLatestForScheme(scheme)
    onSelect(scheme, latestNav, navDate)
  }

  async function switchToDirectPlan() {
    if (!schemeCode) return
    setSwitching(true)
    try {
      const res = await fetch(`/api/mf/${schemeCode}/direct`, { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      if (data.direct && data.direct.schemeCode !== schemeCode) {
        onSelect(
          data.direct,
          data.nav ? Number(data.nav) : undefined,
          data.navDate || undefined,
        )
      }
    } finally {
      setSwitching(false)
    }
  }

  if (schemeCode) {
    const showRegularWarning = schemeName ? isRegularPlan(schemeName) : false
    return (
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Linked Market Fund</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 14px', background: 'rgba(0,212,170,0.08)', border: '1px solid rgba(0,212,170,0.25)', borderRadius: 10 }}>
          <div>
            <div style={{ fontSize: 13, color: '#fff', fontWeight: 600 }}>{schemeName}</div>
            <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>Scheme code: {schemeCode}</div>
          </div>
          <button type="button" onClick={onClear}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#9CA3AF', borderRadius: 8, padding: '6px 10px', fontSize: 11, cursor: 'pointer' }}>
            Change
          </button>
        </div>
        {showRegularWarning && (
          <div style={{ marginTop: 10, padding: '10px 12px', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: 10 }}>
            <div style={{ fontSize: 12, color: '#F59E0B', fontWeight: 600, marginBottom: 4 }}>
              Regular Plan linked — NAV will not match your app
            </div>
            <div style={{ fontSize: 11, color: '#9CA3AF', marginBottom: 8, lineHeight: 1.5 }}>
              Most investors hold the <strong style={{ color: '#fff' }}>Direct Growth</strong> plan (lower fees, different NAV).
              If your broker shows a higher NAV, switch to the Direct plan below.
            </div>
            <button
              type="button"
              onClick={switchToDirectPlan}
              disabled={switching}
              style={{
                background: 'rgba(245,158,11,0.15)',
                border: '1px solid rgba(245,158,11,0.4)',
                color: '#FBBF24',
                borderRadius: 8,
                padding: '6px 12px',
                fontSize: 11,
                fontWeight: 600,
                cursor: switching ? 'wait' : 'pointer',
                fontFamily: 'Sora, sans-serif',
              }}
            >
              {switching ? 'Finding Direct plan…' : 'Switch to Direct Growth plan'}
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div ref={wrapRef} style={{ marginBottom: 12, position: 'relative' }}>
      <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
        Search & link market fund — prefer <span style={{ color: '#00D4AA' }}>Direct Plan · Growth</span>
      </div>
      <input
        placeholder="Search by fund name or 5–6 digit scheme code (e.g. 120754)"
        value={query}
        onChange={e => setQuery(e.target.value)}
        onFocus={() => canSearch && setOpen(true)}
        onKeyDown={e => {
          if (e.key === 'Enter' && canLinkByCode && !linkingCode) {
            e.preventDefault()
            linkBySchemeCode(Number(trimmedQuery))
          }
        }}
        style={inputStyle}
      />
      {isNumericQuery && trimmedQuery.length > 0 && trimmedQuery.length < 5 && (
        <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6 }}>Enter at least 5 digits for scheme code search</div>
      )}
      {searching && <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6 }}>Searching...</div>}
      {open && searchError && (
        <div style={{ fontSize: 11, color: '#F59E0B', marginTop: 6, lineHeight: 1.5 }}>{searchError}</div>
      )}
      {open && !searchError && results.length === 0 && !searching && canSearch && (
        <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6, lineHeight: 1.5 }}>
          No funds found in search results.
          {canLinkByCode && ' You can still link by exact scheme code below.'}
        </div>
      )}
      {canLinkByCode && !searching && (
        <button
          type="button"
          onClick={() => linkBySchemeCode(Number(trimmedQuery))}
          disabled={linkingCode}
          style={{
            marginTop: 8,
            background: 'rgba(0,212,170,0.12)',
            border: '1px solid rgba(0,212,170,0.35)',
            color: '#00D4AA',
            borderRadius: 8,
            padding: '8px 12px',
            fontSize: 12,
            fontWeight: 600,
            cursor: linkingCode ? 'wait' : 'pointer',
            fontFamily: 'Sora, sans-serif',
          }}
        >
          {linkingCode ? `Linking scheme ${trimmedQuery}…` : `Link scheme code ${trimmedQuery}`}
        </button>
      )}
      {open && results.length > 0 && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, marginTop: 4, background: '#0f1729', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, maxHeight: 220, overflowY: 'auto' }}>
          {results.map(s => {
            const direct = isDirectGrowth(s.schemeName)
            const regular = isRegularPlan(s.schemeName)
            return (
              <button
                key={s.schemeCode}
                type="button"
                onClick={() => pickScheme(s)}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', background: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#fff', fontSize: 12, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}
              >
                {s.schemeName}
                {direct && (
                  <span style={{ color: '#00D4AA', marginLeft: 8, fontSize: 10, fontWeight: 700 }}>DIRECT · GROWTH</span>
                )}
                {regular && (
                  <span style={{ color: '#F59E0B', marginLeft: 8, fontSize: 10, fontWeight: 700 }}>REGULAR</span>
                )}
                <span style={{ color: '#6B7280', marginLeft: 8 }}>#{s.schemeCode}</span>
              </button>
            )
          })}
        </div>
      )}
      <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6, lineHeight: 1.5 }}>
        Tip: Match the exact plan from your broker statement — Direct, Regular, and Institutional plans have different scheme codes and NAVs.
      </div>
    </div>
  )
}
