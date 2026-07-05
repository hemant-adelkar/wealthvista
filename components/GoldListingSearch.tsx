'use client'

import { useEffect, useRef, useState } from 'react'

export type GoldListing = {
  symbol: string
  name: string
  exchange: string
  kind: 'physical' | 'etf'
}

type Props = {
  goldSymbol?: string | null
  goldName?: string | null
  onSelect: (listing: GoldListing, latestPrice?: number) => void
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

export default function GoldListingSearch({ goldSymbol, goldName, onSelect, onClear }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GoldListing[]>([])
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      try {
        const q = query.trim()
        const url = q.length >= 2 ? `/api/gold/search?q=${encodeURIComponent(q)}` : '/api/gold/search'
        const res = await fetch(url)
        const data = await res.json()
        setResults(Array.isArray(data) ? data : [])
        setOpen(true)
      } catch {
        setResults([])
      } finally {
        setSearching(false)
      }
    }, 300)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query])

  async function pickListing(listing: GoldListing) {
    setQuery('')
    setOpen(false)
    let latestPrice: number | undefined
    try {
      const res = await fetch(`/api/gold/quote?symbol=${encodeURIComponent(listing.symbol)}`)
      if (res.ok) {
        const data = await res.json()
        if (data.price) latestPrice = Number(data.price)
      }
    } catch { /* ignore */ }
    onSelect(listing, latestPrice)
  }

  if (goldSymbol) {
    return (
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Linked gold listing</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 14px', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 10 }}>
          <div>
            <div style={{ fontSize: 13, color: '#fff', fontWeight: 600 }}>{goldName}</div>
            <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>{goldSymbol}</div>
          </div>
          <button type="button" onClick={onClear}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#9CA3AF', borderRadius: 8, padding: '6px 10px', fontSize: 11, cursor: 'pointer' }}>
            Change
          </button>
        </div>
      </div>
    )
  }

  return (
    <div ref={wrapRef} style={{ marginBottom: 12, position: 'relative' }}>
      <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>
        Search gold listing (physical spot or Gold ETF)
      </div>
      <input
        placeholder="Search e.g. 24K gold, GoldBEES, SBI Gold ETF"
        value={query}
        onChange={e => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        style={inputStyle}
      />
      {searching && <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6 }}>Searching...</div>}
      {open && results.length === 0 && !searching && query.trim().length >= 2 && (
        <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6 }}>No listings found. Try &quot;24K&quot; or &quot;GoldBEES&quot;.</div>
      )}
      {open && results.length > 0 && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, marginTop: 4, background: '#0f1729', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, maxHeight: 220, overflowY: 'auto' }}>
          {results.map(s => (
            <button
              key={s.symbol}
              type="button"
              onClick={() => pickListing(s)}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', background: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#fff', fontSize: 12, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}
            >
              {s.name}
              <span style={{ color: '#6B7280', marginLeft: 8 }}>
                {s.kind === 'physical' ? s.exchange : `${s.symbol} · ${s.exchange}`}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
