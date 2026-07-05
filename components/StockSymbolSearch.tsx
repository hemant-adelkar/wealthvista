'use client'

import { useEffect, useRef, useState } from 'react'

export type StockListing = {
  symbol: string
  name: string
  exchange: string
}

type Props = {
  stockSymbol?: string | null
  stockName?: string | null
  onSelect: (stock: StockListing, latestPrice?: number) => void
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

export default function StockSymbolSearch({ stockSymbol, stockName, onSelect, onClear }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<StockListing[]>([])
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
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      return
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(trimmed)}`)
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

  async function pickStock(stock: StockListing) {
    setQuery('')
    setOpen(false)
    let latestPrice: number | undefined
    try {
      const res = await fetch(`/api/stocks/quote?symbol=${encodeURIComponent(stock.symbol)}`)
      if (res.ok) {
        const data = await res.json()
        if (data.price) latestPrice = Number(data.price)
      }
    } catch { /* ignore */ }
    onSelect(stock, latestPrice)
  }

  if (stockSymbol) {
    return (
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Linked market listing</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 14px', background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)', borderRadius: 10 }}>
          <div>
            <div style={{ fontSize: 13, color: '#fff', fontWeight: 600 }}>{stockName}</div>
            <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>{stockSymbol}</div>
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
        Search NSE / BSE listing (live market price)
      </div>
      <input
        placeholder="Search stock name or symbol (e.g. Reliance, INFY, TCS)"
        value={query}
        onChange={e => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        style={inputStyle}
      />
      {searching && <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6 }}>Searching...</div>}
      {open && results.length === 0 && !searching && query.trim().length >= 2 && (
        <div style={{ fontSize: 11, color: '#6B7280', marginTop: 6 }}>No listings found. Try company name or NSE symbol.</div>
      )}
      {open && results.length > 0 && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, marginTop: 4, background: '#0f1729', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, maxHeight: 220, overflowY: 'auto' }}>
          {results.map(s => (
            <button
              key={s.symbol}
              type="button"
              onClick={() => pickStock(s)}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', background: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#fff', fontSize: 12, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}
            >
              {s.name}
              <span style={{ color: '#6B7280', marginLeft: 8 }}>{s.symbol} · {s.exchange}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
