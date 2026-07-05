export type GoalRecurrence = 'none' | 'monthly' | 'quarterly' | 'yearly'

export const RECURRENCE_OPTIONS: { value: GoalRecurrence; label: string; short: string }[] = [
  { value: 'none', label: 'One-time', short: 'One-time' },
  { value: 'monthly', label: 'Monthly (repeats every month)', short: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly (repeats every quarter)', short: 'Quarterly' },
  { value: 'yearly', label: 'Yearly (repeats every year)', short: 'Yearly' },
]

export function isRecurringGoal(recurrence: string | null | undefined): boolean {
  return recurrence === 'monthly' || recurrence === 'quarterly' || recurrence === 'yearly'
}

export function formatRecurrenceShort(recurrence: string | null | undefined): string {
  return RECURRENCE_OPTIONS.find(o => o.value === recurrence)?.short || 'One-time'
}

export function recurrencePeriodSuffix(recurrence: string | null | undefined): string {
  switch (recurrence) {
    case 'monthly': return '/ month'
    case 'quarterly': return '/ quarter'
    case 'yearly': return '/ year'
    default: return ''
  }
}

/** Current period label e.g. "May 2026", "Q2 2026", "2026" */
export function getCurrentPeriodLabel(
  recurrence: string | null | undefined,
  asOf: Date = new Date(),
): string {
  if (!isRecurringGoal(recurrence)) return ''
  const y = asOf.getFullYear()
  const m = asOf.getMonth()
  if (recurrence === 'monthly') {
    return asOf.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  }
  if (recurrence === 'quarterly') {
    return `Q${Math.floor(m / 3) + 1} ${y}`
  }
  if (recurrence === 'yearly') {
    return String(y)
  }
  return ''
}

export function getGoalTargetLabel(
  targetAmount: number,
  recurrence: string | null | undefined,
): string {
  const fmt = (n: number) => '₹' + n.toLocaleString('en-IN')
  const suffix = recurrencePeriodSuffix(recurrence)
  return `${fmt(targetAmount)}${suffix}`
}

export function getGoalProgressCaption(
  recurrence: string | null | undefined,
  asOf: Date = new Date(),
): string {
  if (!isRecurringGoal(recurrence)) return 'Funded now'
  const period = getCurrentPeriodLabel(recurrence, asOf)
  return period ? `Funded this period (${period})` : 'Funded this period'
}
