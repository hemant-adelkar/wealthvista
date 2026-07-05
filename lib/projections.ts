export const DEFAULT_MF_CAGR = 0.12

export type NavPoint = {
  date: string
  nav: number
  recorded_at: string
}

export type MfAsset = {
  id: string
  name: string
  type: string
  value: number
  monthly_sip?: number
  nav?: number
  units?: number
  scheme_code?: number | null
  scheme_name?: string | null
}

export type YearProjection = {
  year: number
  value: number
}

export type CagrSource =
  | 'market_nav_3y'
  | 'market_nav_5y'
  | 'market_nav_10y'
  | 'default'
  | 'manual'

export type AssetProjection = {
  asset: MfAsset
  cagr: number
  cagrSource: CagrSource
  lookbackYears: number
  historyPoints: number
  currentValue: number
  projectedValue: number
  yearly: YearProjection[]
  marketNavSeries?: NavPoint[]
  linked: boolean
}

function yearsBetween(start: Date, end: Date) {
  return (end.getTime() - start.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
}

export function deriveCagrFromSeries(
  points: { amount: number; recorded_at: string }[],
  minYears = 1 / 12,
): number | null {
  if (points.length < 2) return null
  const sorted = [...points].sort(
    (a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime(),
  )
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const years = yearsBetween(new Date(first.recorded_at), new Date(last.recorded_at))
  if (years < minYears || first.amount <= 0 || last.amount <= 0) return null
  return Math.pow(last.amount / first.amount, 1 / years) - 1
}

function clampCagr(cagr: number) {
  return Math.max(-0.5, Math.min(0.5, cagr))
}

export function deriveMarketCagrFromNav(
  navSeries: NavPoint[],
  lookbackYears: number,
  fallback = DEFAULT_MF_CAGR,
): { cagr: number; source: CagrSource; points: number } {
  const cutoff = new Date()
  cutoff.setFullYear(cutoff.getFullYear() - lookbackYears)
  const window = navSeries.filter(p => new Date(p.recorded_at) >= cutoff)
  const series = window.length >= 2 ? window : navSeries.slice(-Math.min(navSeries.length, lookbackYears * 252))
  const points = series.map(p => ({ amount: p.nav, recorded_at: p.recorded_at }))
  const cagr = deriveCagrFromSeries(points)

  const sourceMap: Record<number, CagrSource> = { 3: 'market_nav_3y', 5: 'market_nav_5y', 10: 'market_nav_10y' }

  if (cagr !== null) {
    return {
      cagr: clampCagr(cagr),
      source: sourceMap[lookbackYears] || 'market_nav_5y',
      points: series.length,
    }
  }

  return { cagr: fallback, source: 'default', points: navSeries.length }
}

export function projectMfAtYear(
  currentValue: number,
  monthlySip: number,
  annualCagr: number,
  years: number,
) {
  const months = Math.round(years * 12)
  const monthlyRate = Math.pow(1 + annualCagr, 1 / 12) - 1
  const lumpSumFv = currentValue * Math.pow(1 + monthlyRate, months)
  if (monthlySip <= 0 || months === 0) return lumpSumFv

  const sipFv =
    monthlyRate === 0
      ? monthlySip * months
      : monthlySip * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate)

  return lumpSumFv + sipFv
}

export function buildYearlyMfProjection(
  currentValue: number,
  monthlySip: number,
  annualCagr: number,
  years: number,
): YearProjection[] {
  const result: YearProjection[] = [{ year: 0, value: currentValue }]
  for (let y = 1; y <= years; y++) {
    result.push({
      year: y,
      value: projectMfAtYear(currentValue, monthlySip, annualCagr, y),
    })
  }
  return result
}

export function isMutualFundAsset(asset: { type: string }) {
  return asset.type === 'Mutual Fund' || asset.type === 'SIP'
}

export function buildAssetProjection(
  asset: MfAsset,
  navSeries: NavPoint[],
  horizonYears: number,
  lookbackYears: number,
  cagrOverride?: number | null,
): AssetProjection {
  const linked = Boolean(asset.scheme_code)
  const derived = linked && navSeries.length > 0
    ? deriveMarketCagrFromNav(navSeries, lookbackYears)
    : { cagr: DEFAULT_MF_CAGR, source: 'default' as CagrSource, points: 0 }

  const cagr = cagrOverride ?? derived.cagr
  const cagrSource: CagrSource = cagrOverride != null ? 'manual' : derived.source
  const currentValue = Number(asset.value || 0)
  const monthlySip = Number(asset.monthly_sip || 0)
  const yearly = buildYearlyMfProjection(currentValue, monthlySip, cagr, horizonYears)

  return {
    asset,
    cagr,
    cagrSource,
    lookbackYears,
    historyPoints: derived.points,
    currentValue,
    projectedValue: yearly[yearly.length - 1]?.value ?? currentValue,
    yearly,
    marketNavSeries: navSeries,
    linked,
  }
}

export function cagrLabel(source: CagrSource, lookbackYears?: number) {
  switch (source) {
    case 'market_nav_3y':
      return 'From market NAV (3Y)'
    case 'market_nav_5y':
      return 'From market NAV (5Y)'
    case 'market_nav_10y':
      return 'From market NAV (10Y)'
    case 'manual':
      return 'Manual override'
    default:
      return lookbackYears
        ? `Estimated (${DEFAULT_MF_CAGR * 100}% default — link fund for market data)`
        : `Estimated (${DEFAULT_MF_CAGR * 100}% default)`
  }
}

export function formatPercent(rate: number) {
  return `${(rate * 100).toFixed(1)}%`
}
