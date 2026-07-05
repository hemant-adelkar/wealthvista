export type PremiumFrequency = 'monthly' | 'quarterly' | 'half_yearly' | 'yearly' | 'one_time'

export const PREMIUM_FREQUENCIES: { value: PremiumFrequency; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half_yearly', label: 'Half-yearly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'one_time', label: 'One-time (single premium)' },
]

export function isPremiumFrequency(v: string | null | undefined): v is PremiumFrequency {
  return PREMIUM_FREQUENCIES.some(f => f.value === v)
}

/** Payments per year for this frequency. */
export function paymentsPerYear(frequency: PremiumFrequency): number {
  switch (frequency) {
    case 'monthly': return 12
    case 'quarterly': return 4
    case 'half_yearly': return 2
    case 'yearly': return 1
    case 'one_time': return 0
    default: return 0
  }
}

/** Label for amount field, e.g. "Quarterly premium (₹)". */
export function premiumAmountLabel(frequency: PremiumFrequency): string {
  switch (frequency) {
    case 'monthly': return 'Monthly premium (₹)'
    case 'quarterly': return 'Quarterly premium (₹)'
    case 'half_yearly': return 'Half-yearly premium (₹)'
    case 'yearly': return 'Yearly premium (₹)'
    case 'one_time': return 'Single premium / lump sum (₹)'
    default: return 'Premium amount (₹)'
  }
}

function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null
  const trimmed = String(s).split('T')[0]
  const d = new Date(`${trimmed}T12:00:00`)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Count premium payments from start to asOf (capped at end date). */
export function countPremiumPayments(
  frequency: PremiumFrequency,
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  asOf = new Date(),
): number {
  if (frequency === 'one_time') return startDate ? 1 : 0
  const start = parseDate(startDate)
  if (!start) return 0
  const end = parseDate(endDate)
  const cap = end && end < asOf ? end : asOf
  if (cap < start) return 0

  const perYear = paymentsPerYear(frequency)
  if (perYear === 0) return 0

  const monthsPerPayment = 12 / perYear
  let count = 0
  const cursor = new Date(start)
  while (cursor <= cap) {
    count++
    cursor.setMonth(cursor.getMonth() + monthsPerPayment)
  }
  return count
}

/** Total payments from start to maturity. */
export function countTotalPremiumPayments(
  frequency: PremiumFrequency,
  startDate: string | null | undefined,
  endDate: string | null | undefined,
): number {
  if (frequency === 'one_time') return 1
  if (!parseDate(startDate) || !parseDate(endDate)) return 0
  return countPremiumPayments(frequency, startDate, endDate, parseDate(endDate)!)
}

/** Compound rate per payment period from annual return %. */
export function periodRateFromAnnual(annualPct: number, frequency: PremiumFrequency): number {
  if (annualPct <= 0 || frequency === 'one_time') return 0
  const perYear = paymentsPerYear(frequency)
  if (perYear <= 0) return 0
  return Math.pow(1 + annualPct / 100, 1 / perYear) - 1
}

/** Count full payment periods from `from` (exclusive of period 0) to `to`. */
export function countPeriodsBetween(
  from: Date,
  to: Date,
  frequency: PremiumFrequency,
): number {
  if (to <= from || frequency === 'one_time') return 0
  const perYear = paymentsPerYear(frequency)
  if (perYear <= 0) return 0
  const monthsPerPayment = 12 / perYear
  let periods = 0
  const cursor = new Date(from)
  cursor.setMonth(cursor.getMonth() + monthsPerPayment)
  while (cursor <= to) {
    periods++
    cursor.setMonth(cursor.getMonth() + monthsPerPayment)
  }
  return periods
}

/** Effective return % per payment period (e.g. quarterly slice of 6.5% p.a.). */
export function periodRatePercent(annualPct: number, frequency: PremiumFrequency): number {
  return periodRateFromAnnual(annualPct, frequency) * 100
}

/** Accrued FV today — each premium compounds at the frequency-matched period rate. */
export function computePremiumAccruedFV(
  premiumAmount: number,
  frequency: PremiumFrequency,
  startDate: string | null | undefined,
  premiumEndDate: string | null | undefined,
  annualReturnPct: number,
  asOf = new Date(),
): number {
  const amount = Number(premiumAmount || 0)
  const start = parseDate(startDate)
  if (amount <= 0 || !start || asOf < start) return 0

  if (frequency === 'one_time') {
    const rate = annualReturnPct > 0 ? annualReturnPct / 100 : 0
    const years = (asOf.getTime() - start.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
    return Math.round(amount * Math.pow(1 + rate, Math.max(0, years)))
  }

  const premiumEnd = parseDate(premiumEndDate)
  if (!premiumEnd) return 0

  const cap = asOf < premiumEnd ? asOf : premiumEnd
  const perYear = paymentsPerYear(frequency)
  const monthsPerPayment = 12 / perYear
  const periodRate = periodRateFromAnnual(annualReturnPct, frequency)
  const paymentsMade = countPremiumPayments(frequency, startDate, premiumEndDate, asOf)

  if (periodRate <= 0) return Math.round(amount * paymentsMade)

  let fv = 0
  const cursor = new Date(start)
  while (cursor <= cap) {
    const periodsHeld = countPeriodsBetween(cursor, asOf, frequency)
    fv += amount * Math.pow(1 + periodRate, periodsHeld)
    cursor.setMonth(cursor.getMonth() + monthsPerPayment)
  }
  return Math.round(fv)
}

/** FV at target date — premiums during PPT compound at period rate until target (e.g. maturity). */
export function computePremiumStreamFVToTarget(
  premiumAmount: number,
  frequency: PremiumFrequency,
  startDate: string | null | undefined,
  premiumEndDate: string | null | undefined,
  targetDate: string | null | undefined,
  annualReturnPct: number,
): number {
  const amount = Number(premiumAmount || 0)
  const start = parseDate(startDate)
  const target = parseDate(targetDate)
  if (amount <= 0 || !start || !target || target < start) return 0

  if (frequency === 'one_time') {
    return computePremiumStreamFV(amount, frequency, startDate, targetDate, annualReturnPct)
  }

  const premiumEnd = parseDate(premiumEndDate)
  if (!premiumEnd) return 0

  const perYear = paymentsPerYear(frequency)
  const monthsPerPayment = 12 / perYear
  const periodRate = periodRateFromAnnual(annualReturnPct, frequency)
  const totalPayments = countTotalPremiumPayments(frequency, startDate, premiumEndDate)

  if (totalPayments <= 0) return 0
  if (periodRate <= 0) return Math.round(amount * totalPayments)

  let fv = 0
  const cursor = new Date(start)
  while (cursor <= premiumEnd) {
    const periodsToTarget = countPeriodsBetween(cursor, target, frequency)
    fv += amount * Math.pow(1 + periodRate, periodsToTarget)
    cursor.setMonth(cursor.getMonth() + monthsPerPayment)
  }
  return Math.round(fv)
}

/** Future value of all premiums from start to end (payment period). */
export function computePremiumStreamFV(
  premiumAmount: number,
  frequency: PremiumFrequency,
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  annualReturnPct: number,
): number {
  const amount = Number(premiumAmount || 0)
  const start = parseDate(startDate)
  const end = parseDate(endDate)
  if (amount <= 0 || !start) return 0

  if (frequency === 'one_time') {
    if (!end || end < start) {
      const rate = annualReturnPct > 0 ? annualReturnPct / 100 : 0
      const years = (Date.now() - start.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
      return Math.round(amount * Math.pow(1 + rate, Math.max(0, years)))
    }
    const rate = periodRateFromAnnual(annualReturnPct, 'yearly')
    const totalPeriods = Math.max(1, Math.round((end.getTime() - start.getTime()) / (365.25 * 24 * 60 * 60 * 1000)))
    return Math.round(amount * Math.pow(1 + rate, totalPeriods))
  }

  if (!end || end < start) return 0
  const totalPayments = countTotalPremiumPayments(frequency, startDate, endDate)
  const rate = periodRateFromAnnual(annualReturnPct, frequency)
  if (totalPayments <= 0) return 0
  if (rate <= 0) return Math.round(amount * totalPayments)

  let fv = 0
  for (let t = 0; t < totalPayments; t++) {
    fv += amount * Math.pow(1 + rate, totalPayments - t - 1)
  }
  return Math.round(fv)
}
