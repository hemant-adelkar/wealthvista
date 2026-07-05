export type GoalAllocation = {
  id?: string
  goal_id: string
  asset_id: string
  allocation_pct: number
  effective_from?: string | null
  effective_until?: string | null
  user_id?: string
}

export type AssetRow = {
  id: string
  name: string
  type: string
  value: number
}

export type GoalRow = {
  id: string
  name: string
  category: string
  target_amount: number
  current_amount?: number
  target_date?: string | null
  recurrence?: string | null
  recurrence_start?: string | null
}

export type AllocationStatus = 'active' | 'upcoming' | 'ended'

export const GOAL_CATEGORIES = [
  'Retirement',
  'Home',
  'Car',
  'Education',
  'Travel',
  'Emergency Fund',
  'Wedding',
  'Business',
  'Premium (LIC, Health, Term)',
  'Jewellery',
  'Other',
] as const

export type GoalCategory = typeof GOAL_CATEGORIES[number]

/** Suggested asset types per goal category (UI hints only). */
export const GOAL_ASSET_HINTS: Record<string, string[]> = {
  'Emergency Fund': ['Bank Account', 'Fixed Deposit', 'Mutual Fund'],
  Retirement: ['EPF', 'NPS', 'PPF', 'Mutual Fund', 'Stocks', 'ETF'],
  Home: ['Home', 'Fixed Deposit', 'Mutual Fund', 'Bank Account', 'PPF'],
  Car: ['Fixed Deposit', 'Mutual Fund', 'Bank Account'],
  Education: ['Mutual Fund', 'Fixed Deposit', 'PPF', 'Gold'],
  Travel: ['Fixed Deposit', 'Mutual Fund', 'Bank Account'],
  Wedding: ['Mutual Fund', 'Fixed Deposit', 'Gold', 'PPF'],
  Business: ['Mutual Fund', 'Stocks', 'Bank Account', 'Fixed Deposit'],
  'Premium (LIC, Health, Term)': ['LIC', 'Bank Account', 'Fixed Deposit', 'Mutual Fund'],
  Jewellery: ['Gold', 'Bank Account', 'Fixed Deposit'],
  Other: [],
}

export function parseAllocationDate(s: string | null | undefined): Date | null {
  if (!s) return null
  const trimmed = String(s).split('T')[0]
  const d = new Date(`${trimmed}T12:00:00`)
  return Number.isNaN(d.getTime()) ? null : d
}

function rangeStartMs(from: string | null | undefined): number {
  const d = parseAllocationDate(from)
  return d ? d.getTime() : Number.NEGATIVE_INFINITY
}

function rangeEndMs(until: string | null | undefined): number {
  const d = parseAllocationDate(until)
  return d ? d.getTime() : Number.POSITIVE_INFINITY
}

export function rangesOverlap(
  fromA: string | null | undefined,
  untilA: string | null | undefined,
  fromB: string | null | undefined,
  untilB: string | null | undefined,
): boolean {
  return rangeStartMs(fromA) <= rangeEndMs(untilB) && rangeStartMs(fromB) <= rangeEndMs(untilA)
}

export function isAllocationActive(
  allocation: GoalAllocation,
  asOf: Date = new Date(),
): boolean {
  const t = new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate(), 12).getTime()
  return t >= rangeStartMs(allocation.effective_from) && t <= rangeEndMs(allocation.effective_until)
}

export function allocationStatus(
  allocation: GoalAllocation,
  asOf: Date = new Date(),
): AllocationStatus {
  const t = new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate(), 12).getTime()
  if (t < rangeStartMs(allocation.effective_from)) return 'upcoming'
  if (t > rangeEndMs(allocation.effective_until)) return 'ended'
  return 'active'
}

export function formatAllocationPeriod(
  from: string | null | undefined,
  until: string | null | undefined,
): string {
  const fmt = (s: string) =>
    parseAllocationDate(s)?.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) || ''
  if (from && until) return `${fmt(from)} – ${fmt(until)}`
  if (until) return `until ${fmt(until)}`
  if (from) return `from ${fmt(from)}`
  return 'ongoing'
}

export function suggestNextStartDate(
  assetId: string,
  allocations: GoalAllocation[],
): string {
  const ends = allocations
    .filter(a => a.asset_id === assetId && a.effective_until)
    .map(a => parseAllocationDate(a.effective_until)!)
  if (ends.length === 0) return ''
  const maxEnd = new Date(Math.max(...ends.map(d => d.getTime())))
  maxEnd.setDate(maxEnd.getDate() + 1)
  return maxEnd.toISOString().split('T')[0]
}

export function allocationAmount(assetValue: number, pct: number): number {
  return Math.round(Number(assetValue) * Number(pct) / 100)
}

export function computeGoalFundedAmount(
  goalId: string,
  allocations: GoalAllocation[],
  assets: AssetRow[],
  extraCash = 0,
  asOf: Date = new Date(),
): number {
  const assetMap = new Map(assets.map(a => [a.id, a]))
  let total = Number(extraCash) || 0
  for (const row of allocations.filter(a => a.goal_id === goalId)) {
    if (!isAllocationActive(row, asOf)) continue
    const asset = assetMap.get(row.asset_id)
    if (asset) total += allocationAmount(asset.value, row.allocation_pct)
  }
  return total
}

export function computeGoalProgressPct(funded: number, target: number): number {
  if (!target || target <= 0) return 0
  return Math.min(100, Math.round((funded / target) * 100))
}

/** Sum of % allocated to the same asset in overlapping time windows. */
export function assetAllocatedPctInPeriod(
  assetId: string,
  effectiveFrom: string | null | undefined,
  effectiveUntil: string | null | undefined,
  allocations: GoalAllocation[],
  excludeAllocationId?: string,
): number {
  return allocations
    .filter(a => a.asset_id === assetId && a.id !== excludeAllocationId)
    .filter(a => rangesOverlap(
      a.effective_from,
      a.effective_until,
      effectiveFrom,
      effectiveUntil,
    ))
    .reduce((sum, a) => sum + Number(a.allocation_pct), 0)
}

export function maxAllowedPctInPeriod(
  assetId: string,
  effectiveFrom: string | null | undefined,
  effectiveUntil: string | null | undefined,
  allocations: GoalAllocation[],
  excludeAllocationId?: string,
): number {
  const used = assetAllocatedPctInPeriod(
    assetId,
    effectiveFrom,
    effectiveUntil,
    allocations,
    excludeAllocationId,
  )
  return Math.max(0, 100 - used)
}

export function validateAllocation(
  assetId: string,
  pct: number,
  effectiveFrom: string | null | undefined,
  effectiveUntil: string | null | undefined,
  allocations: GoalAllocation[],
  excludeAllocationId?: string,
): string | null {
  if (pct <= 0 || pct > 100) return 'Allocation must be between 1 and 100%'

  const fromD = parseAllocationDate(effectiveFrom ?? null)
  const untilD = parseAllocationDate(effectiveUntil ?? null)
  if (effectiveFrom && !fromD) return 'Invalid start date'
  if (effectiveUntil && !untilD) return 'Invalid end date'
  if (fromD && untilD && fromD > untilD) return 'Start date must be on or before end date'

  const other = assetAllocatedPctInPeriod(
    assetId,
    effectiveFrom,
    effectiveUntil,
    allocations,
    excludeAllocationId,
  )
  if (other + pct > 100) {
    return `Overlapping period: ${other}% already allocated (${100 - other}% max available)`
  }
  return null
}

/** @deprecated use maxAllowedPctInPeriod with dates */
export function maxAllowedPct(
  assetId: string,
  allocations: GoalAllocation[],
  excludeGoalId?: string,
): number {
  return maxAllowedPctInPeriod(
    assetId,
    null,
    null,
    allocations.filter(a => a.goal_id !== excludeGoalId),
  )
}

/** @deprecated use assetAllocatedPctInPeriod */
export function assetAllocatedPct(
  assetId: string,
  allocations: GoalAllocation[],
  excludeGoalId?: string,
): number {
  return assetAllocatedPctInPeriod(
    assetId,
    null,
    null,
    allocations.filter(a => a.goal_id !== excludeGoalId),
  )
}

export function sortAssetsForGoal(assets: AssetRow[], category: string): AssetRow[] {
  const hints = GOAL_ASSET_HINTS[category] || []
  if (hints.length === 0) return [...assets]
  return [...assets].sort((a, b) => {
    const ai = hints.indexOf(a.type)
    const bi = hints.indexOf(b.type)
    const ar = ai === -1 ? 999 : ai
    const br = bi === -1 ? 999 : bi
    if (ar !== br) return ar - br
    return a.name.localeCompare(b.name)
  })
}

export function getAssetGoalLabels(
  assetId: string,
  allocations: GoalAllocation[],
  goals: GoalRow[],
  asOf: Date = new Date(),
): string[] {
  const goalMap = new Map(goals.map(g => [g.id, g.name]))
  return allocations
    .filter(a => a.asset_id === assetId)
    .map(a => {
      const name = goalMap.get(a.goal_id) || 'Goal'
      const period = formatAllocationPeriod(a.effective_from, a.effective_until)
      const status = allocationStatus(a, asOf)
      const statusTag = status === 'active' ? '' : status === 'upcoming' ? ' · upcoming' : ' · ended'
      return `${name} (${a.allocation_pct}%, ${period}${statusTag})`
    })
}
