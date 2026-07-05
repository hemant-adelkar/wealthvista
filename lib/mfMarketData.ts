import { deriveCagrFromSeries } from './projections'

const MFAPI_BASE = 'https://api.mfapi.in'

export type MfScheme = {
  schemeCode: number
  schemeName: string
}

export type NavPoint = {
  date: string
  nav: number
  recorded_at: string
}

export type MfNavResponse = {
  meta?: {
    scheme_name?: string
    scheme_code?: number
    fund_house?: string
  }
  data?: { date: string; nav: string }[]
  status?: string
}

function parseNavDate(dateStr: string): Date {
  const [day, month, year] = dateStr.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function parseNavSeries(response: MfNavResponse): NavPoint[] {
  if (!response.data?.length) return []
  return response.data
    .map(row => ({
      date: row.date,
      nav: Number(row.nav),
      recorded_at: parseNavDate(row.date).toISOString(),
    }))
    .filter(p => p.nav > 0)
    .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime())
}

export function filterNavByLookback(navSeries: NavPoint[], lookbackYears: number): NavPoint[] {
  if (navSeries.length === 0) return []
  const cutoff = new Date()
  cutoff.setFullYear(cutoff.getFullYear() - lookbackYears)
  const filtered = navSeries.filter(p => new Date(p.recorded_at) >= cutoff)
  return filtered.length >= 2 ? filtered : navSeries.slice(-Math.min(navSeries.length, lookbackYears * 252))
}

export function deriveMarketCagr(navSeries: NavPoint[], lookbackYears: number): number | null {
  const window = filterNavByLookback(navSeries, lookbackYears)
  if (window.length < 2) return null
  const points = window.map(p => ({ amount: p.nav, recorded_at: p.recorded_at }))
  return deriveCagrFromSeries(points)
}

const MF_FETCH_OPTS: RequestInit = { cache: 'no-store' }
const MF_FETCH_TIMEOUT_MS = 12_000

async function mfFetch(url: string, opts: RequestInit = {}): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), MF_FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { ...MF_FETCH_OPTS, ...opts, signal: controller.signal })
  } finally {
    clearTimeout(timeout)
  }
}

export async function fetchMfBySchemeCode(schemeCode: number): Promise<MfScheme | null> {
  try {
    const res = await mfFetch(`${MFAPI_BASE}/mf/${schemeCode}`)
    if (!res.ok) return null
    const data: MfNavResponse = await res.json()
    const name = data.meta?.scheme_name?.trim()
    const code = data.meta?.scheme_code ?? schemeCode
    if (!name || data.status === 'NOT_FOUND') return null
    if (!data.data?.length && Number(code) <= 0) return null
    return { schemeCode: Number(code), schemeName: name }
  } catch {
    return null
  }
}

function rankSchemes(schemes: MfScheme[], query: string): MfScheme[] {
  const q = query.toLowerCase()
  const score = (s: MfScheme) => {
    const name = s.schemeName.toLowerCase()
    let pts = 0
    if (String(s.schemeCode) === query.trim()) pts += 100
    if (name.includes('direct') && name.includes('growth') && !name.includes('idcw') && !name.includes('dividend')) pts += 90
    if (name.includes('direct plan - growth') || name.includes('direct plan -  growth')) pts += 50
    if (name.includes('direct') && name.includes('growth')) pts += 35
    if (name.includes('growth')) pts += 10
    if (name.includes('regular plan') || (name.includes('regular') && !name.includes('direct'))) pts -= 120
    if (name.includes('idcw') || name.includes('dividend')) pts -= 40
    if (name.includes('institutional')) pts -= 20
    if (name.includes(q)) pts += 8
    return pts
  }
  return [...schemes].sort((a, b) => score(b) - score(a))
}

export function isRegularPlanScheme(schemeName: string): boolean {
  const n = schemeName.toLowerCase()
  return n.includes('regular plan') || (/\bregular\b/.test(n) && !n.includes('direct'))
}

export function isDirectGrowthScheme(schemeName: string): boolean {
  const n = schemeName.toLowerCase()
  return n.includes('direct')
    && n.includes('growth')
    && !n.includes('idcw')
    && !n.includes('dividend')
}

export function extractFundSearchBase(schemeName: string): string {
  return schemeName
    .replace(/\s*-\s*Regular Plan.*$/i, '')
    .replace(/\s*-\s*Direct Plan.*$/i, '')
    .replace(/\s*-\s*Growth Option.*$/i, '')
    .replace(/\s*-\s*Growth.*$/i, '')
    .replace(/\s*-?\s*Direct\s*$/i, '')
    .trim()
}

function normalizeFundName(name: string): string {
  return name.toLowerCase()
    .replace(/\s*-\s*direct plan.*$/i, '')
    .replace(/\s*-\s*regular plan.*$/i, '')
    .replace(/\s*-\s*growth option.*$/i, '')
    .replace(/\s*-\s*growth.*$/i, '')
    .replace(/\s*-?\s*direct\s*$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function fundNameSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.split(/\s+/).filter(t => t.length > 2))
  const tokensB = new Set(b.split(/\s+/).filter(t => t.length > 2))
  if (tokensA.size === 0 || tokensB.size === 0) return 0
  let overlap = 0
  tokensA.forEach(t => { if (tokensB.has(t)) overlap++ })
  return overlap / Math.max(tokensA.size, tokensB.size)
}

export async function findDirectGrowthVariant(schemeName: string): Promise<MfScheme | null> {
  const base = extractFundSearchBase(schemeName)
  if (!base) return null
  const results = await searchMfSchemes(base)
  const baseNorm = normalizeFundName(base)
  const directCandidates = results.filter(s => isDirectGrowthScheme(s.schemeName))
  if (directCandidates.length === 0) return null

  const ranked = directCandidates
    .map(s => ({ scheme: s, score: fundNameSimilarity(normalizeFundName(s.schemeName), baseNorm) }))
    .sort((a, b) => b.score - a.score)

  const best = ranked[0]
  return best && best.score >= 0.6 ? best.scheme : null
}

async function fetchMfTextSearch(query: string): Promise<MfScheme[]> {
  try {
    const res = await mfFetch(`${MFAPI_BASE}/mf/search?q=${encodeURIComponent(query.trim())}`)
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export async function searchMfSchemes(query: string): Promise<MfScheme[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const seen = new Set<number>()
  const results: MfScheme[] = []
  const add = (scheme: MfScheme | null) => {
    if (scheme && !seen.has(scheme.schemeCode)) {
      seen.add(scheme.schemeCode)
      results.push(scheme)
    }
  }

  const isNumeric = /^\d+$/.test(trimmed)

  try {
    if (isNumeric && trimmed.length >= 5) {
      add(await fetchMfBySchemeCode(Number(trimmed)))
      if (results.length === 0) {
        const textResults = await fetchMfTextSearch(trimmed)
        textResults.forEach(s => add(s))
      }
    } else if (!isNumeric) {
      const textResults = await fetchMfTextSearch(trimmed)
      textResults.forEach(s => add(s))
    }
  } catch {
    /* return partial/empty results */
  }

  return rankSchemes(results, trimmed).slice(0, 25)
}

export async function fetchMfSearch(query: string): Promise<MfScheme[]> {
  return searchMfSchemes(query)
}

export async function fetchMfNavHistory(schemeCode: number): Promise<{ navSeries: NavPoint[]; meta: MfNavResponse['meta'] }> {
  const res = await mfFetch(`${MFAPI_BASE}/mf/${schemeCode}`)
  if (!res.ok) throw new Error('MF NAV fetch failed')
  const data: MfNavResponse = await res.json()
  return { navSeries: parseNavSeries(data), meta: data.meta }
}

export type LatestNavQuote = {
  nav: number
  navDate: string
  schemeName?: string
}

export async function fetchLatestNav(schemeCode: number): Promise<LatestNavQuote | null> {
  const res = await mfFetch(`${MFAPI_BASE}/mf/${schemeCode}`)
  if (!res.ok) return null
  const data: MfNavResponse = await res.json()
  const series = parseNavSeries(data)
  const latest = series.length > 0 ? series[series.length - 1] : null
  if (!latest) {
    const raw = data.data?.[0]
    if (!raw?.nav) return null
    const nav = Number(raw.nav)
    if (!nav || nav <= 0) return null
    return { nav, navDate: raw.date, schemeName: data.meta?.scheme_name }
  }
  return {
    nav: latest.nav,
    navDate: latest.date,
    schemeName: data.meta?.scheme_name,
  }
}
