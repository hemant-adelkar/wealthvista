export type StockListing = {
  symbol: string
  name: string
  exchange: string
}

const YAHOO_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; WealthVista/1.0)',
  Accept: 'application/json',
}

function isIndianListing(q: {
  symbol?: string
  exchange?: string
  quoteType?: string
}): boolean {
  const sym = q.symbol || ''
  const ex = (q.exchange || '').toUpperCase()
  if (q.quoteType && !['EQUITY', 'ETF'].includes(q.quoteType)) return false
  if (sym.endsWith('.NS') || sym.endsWith('.BO')) return true
  return ex === 'NSI' || ex === 'BSE' || ex === 'NSE'
}

function displayExchange(symbol: string, exchange: string): string {
  if (symbol.endsWith('.NS') || exchange === 'NSI' || exchange === 'NSE') return 'NSE'
  if (symbol.endsWith('.BO') || exchange === 'BSE') return 'BSE'
  return exchange || 'IN'
}

export async function searchIndianStocks(query: string): Promise<StockListing[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  const res = await fetch(
    `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(trimmed)}&quotesCount=30&lang=en-US&region=IN`,
    { headers: YAHOO_HEADERS, next: { revalidate: 3600 } },
  )
  if (!res.ok) throw new Error('Stock search failed')

  const data = await res.json()
  const quotes = Array.isArray(data.quotes) ? data.quotes : []
  const seen = new Set<string>()
  const results: StockListing[] = []

  for (const q of quotes) {
    if (!isIndianListing(q) || !q.symbol) continue
    if (seen.has(q.symbol)) continue
    seen.add(q.symbol)
    results.push({
      symbol: q.symbol,
      name: q.longname || q.shortname || q.symbol,
      exchange: displayExchange(q.symbol, q.exchange || ''),
    })
  }

  const upper = trimmed.toUpperCase().replace(/\.(NS|BO)$/i, '')
  if (/^[A-Z0-9&-]+$/.test(upper) && upper.length >= 2) {
    for (const suffix of ['.NS', '.BO']) {
      const sym = `${upper}${suffix}`
      if (!seen.has(sym)) {
        const quote = await fetchStockQuote(sym)
        if (quote != null) {
          results.unshift({
            symbol: sym,
            name: upper,
            exchange: suffix === '.NS' ? 'NSE' : 'BSE',
          })
          seen.add(sym)
          break
        }
      }
    }
  }

  return results.slice(0, 25)
}

export async function fetchStockQuote(symbol: string): Promise<number | null> {
  const res = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
    { headers: YAHOO_HEADERS, next: { revalidate: 300 } },
  )
  if (!res.ok) return null
  const data = await res.json()
  const price = data?.chart?.result?.[0]?.meta?.regularMarketPrice
  return price != null ? Number(price) : null
}

export async function fetchStockQuoteDetails(symbol: string) {
  const price = await fetchStockQuote(symbol)
  if (price == null) return null
  return { symbol, price }
}
