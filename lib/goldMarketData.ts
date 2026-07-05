import { fetchStockQuote, searchIndianStocks } from './stockMarketData'

export type GoldListing = {
  symbol: string
  name: string
  exchange: string
  kind: 'physical' | 'etf'
}

const YAHOO_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; WealthVista/1.0)',
  Accept: 'application/json',
}

const TROY_OZ_GRAMS = 31.1034768

const PHYSICAL_LISTINGS: GoldListing[] = [
  { symbol: 'GOLD:24K', name: 'Physical Gold 24K', exchange: 'Spot (₹/gram)', kind: 'physical' },
  { symbol: 'GOLD:22K', name: 'Physical Gold 22K', exchange: 'Spot (₹/gram)', kind: 'physical' },
]

const GOLD_ETF_HINTS = ['gold', 'gol', 'bee', 'etf']

function isGoldEtfListing(name: string, symbol: string): boolean {
  const text = `${name} ${symbol}`.toLowerCase()
  return GOLD_ETF_HINTS.some(h => text.includes(h)) && (symbol.endsWith('.NS') || symbol.endsWith('.BO'))
}

export function isPhysicalGoldSymbol(symbol: string | null | undefined): boolean {
  return Boolean(symbol?.startsWith('GOLD:'))
}

export async function fetchSpotGoldPricePerGram(karat: 24 | 22): Promise<number | null> {
  const [goldRes, fxRes] = await Promise.all([
    fetch('https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1d&range=1d', {
      headers: YAHOO_HEADERS,
      next: { revalidate: 300 },
    }),
    fetch('https://query1.finance.yahoo.com/v8/finance/chart/USDINR=X?interval=1d&range=1d', {
      headers: YAHOO_HEADERS,
      next: { revalidate: 300 },
    }),
  ])
  if (!goldRes.ok || !fxRes.ok) return null

  const goldData = await goldRes.json()
  const fxData = await fxRes.json()
  const usdPerOz = goldData?.chart?.result?.[0]?.meta?.regularMarketPrice
  const usdInr = fxData?.chart?.result?.[0]?.meta?.regularMarketPrice
  if (usdPerOz == null || usdInr == null) return null

  const inrPerGram24k = (Number(usdPerOz) * Number(usdInr)) / TROY_OZ_GRAMS
  const price = karat === 24 ? inrPerGram24k : inrPerGram24k * (22 / 24)
  return Math.round(price * 100) / 100
}

export async function fetchGoldQuote(symbol: string): Promise<number | null> {
  if (symbol === 'GOLD:24K') return fetchSpotGoldPricePerGram(24)
  if (symbol === 'GOLD:22K') return fetchSpotGoldPricePerGram(22)
  return fetchStockQuote(symbol)
}

export async function fetchGoldQuoteDetails(symbol: string) {
  const price = await fetchGoldQuote(symbol)
  if (price == null) return null
  return { symbol, price }
}

export async function searchGoldListings(query: string): Promise<GoldListing[]> {
  const trimmed = query.trim()
  const lower = trimmed.toLowerCase()
  const results: GoldListing[] = []
  const seen = new Set<string>()

  for (const listing of PHYSICAL_LISTINGS) {
    if (!trimmed || listing.name.toLowerCase().includes(lower) || lower.includes('physical') || lower.includes('24') || lower.includes('22')) {
      if (!seen.has(listing.symbol)) {
        results.push(listing)
        seen.add(listing.symbol)
      }
    }
  }

  if (trimmed.length >= 2) {
    const etfs = await searchIndianStocks(trimmed)
    for (const etf of etfs) {
      if (!isGoldEtfListing(etf.name, etf.symbol)) continue
      if (seen.has(etf.symbol)) continue
      seen.add(etf.symbol)
      results.push({ ...etf, kind: 'etf' })
    }
  }

  if (trimmed.length < 2) return PHYSICAL_LISTINGS

  return results.slice(0, 25)
}
