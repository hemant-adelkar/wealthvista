import {
  type PremiumFrequency,
  isPremiumFrequency,
  countPremiumPayments,
  countTotalPremiumPayments,
  computePremiumAccruedFV,
  computePremiumStreamFVToTarget,
  periodRatePercent,
} from './contributionFrequency'
import { computeSimplePnL, type MfPnL } from './mfValue'
import { annualizeReturn, yearsHeldSince } from './propertyAsset'

export function isLicAssetType(type: string): boolean {
  return type === 'LIC'
}

export type LicInputs = {
  premiumAmount: number
  premiumFrequency: PremiumFrequency
  startDate?: string | null
  endDate?: string | null
  premiumPaymentTermYears?: number
  policyTermYears?: number
  sumAssured?: number
  returnRatePct: number
}

export type LicMetrics = {
  paymentsElapsed: number
  paymentsTotal: number
  paymentsRemaining: number
  frequencyLabel: string
  sumAssured: number
  policyTermYears: number
  premiumPaymentTermYears: number
  invested: number
  totalPremiumsAtMaturity: number
  projectedMaturity: number
  projectedGain: number
  currentValue: number
  currentPnL: number | null
  pnl: MfPnL | null
  yearlyGainPct: number | null
  yearsHeld: number
  yearsToMaturity: number
}

function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null
  const trimmed = String(s).split('T')[0]
  const d = new Date(`${trimmed}T12:00:00`)
  return Number.isNaN(d.getTime()) ? null : d
}

function formatDate(d: Date): string {
  return d.toISOString().split('T')[0]
}

function yearsBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
}

export function addYearsToDate(startDate: string | null | undefined, years: number): string | null {
  const start = parseDate(startDate)
  if (!start || years <= 0) return null
  const d = new Date(start)
  d.setFullYear(d.getFullYear() + years)
  return formatDate(d)
}

export function inferYearsBetweenDates(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
): number {
  const start = parseDate(startDate)
  const end = parseDate(endDate)
  if (!start || !end || end <= start) return 0
  return Math.max(1, Math.round(yearsBetween(start, end)))
}

function resolvePolicyTermYears(input: LicInputs): number {
  const stored = Number(input.policyTermYears || 0)
  if (stored > 0) return stored
  return inferYearsBetweenDates(input.startDate, input.endDate)
}

function resolvePremiumPaymentTermYears(input: LicInputs, policyTermYears: number): number {
  const stored = Number(input.premiumPaymentTermYears || 0)
  if (stored > 0) return Math.min(stored, policyTermYears || stored)
  return policyTermYears || 0
}

export function resolveLicPremiumEndDate(input: LicInputs): string | null {
  const policyTerm = resolvePolicyTermYears(input)
  const ppt = resolvePremiumPaymentTermYears(input, policyTerm)
  if (ppt > 0) return addYearsToDate(input.startDate, ppt)
  return input.endDate || null
}

export function resolveLicMaturityDate(input: LicInputs): string | null {
  const policyTerm = resolvePolicyTermYears(input)
  if (policyTerm > 0) return addYearsToDate(input.startDate, policyTerm)
  return input.endDate || null
}

/** Projected value at maturity — each premium compounds at period rate until maturity. */
export function computeLicMaturityFV(input: LicInputs): number {
  const amount = Number(input.premiumAmount || 0)
  const start = parseDate(input.startDate)
  if (amount <= 0 || !start) return 0

  const maturityDate = resolveLicMaturityDate(input)
  const premiumEndDate = resolveLicPremiumEndDate(input)
  const annualReturnPct = Number(input.returnRatePct || 0)
  const freq = input.premiumFrequency

  return computePremiumStreamFVToTarget(
    amount,
    freq,
    input.startDate,
    premiumEndDate,
    maturityDate,
    annualReturnPct,
  )
}

export function inferLicFrequency(asset: any): PremiumFrequency {
  const stored = asset.premium_frequency
  if (isPremiumFrequency(stored)) return stored
  if (Number(asset.quarterly_contribution || 0) > 0) return 'quarterly'
  if (Number(asset.monthly_sip || 0) > 0) return 'monthly'
  if (Number(asset.yearly_contribution || 0) > 0) return 'yearly'
  return 'quarterly'
}

export function inferLicPremiumAmount(asset: any, frequency: PremiumFrequency): number {
  const stored = Number(asset.premium_amount || 0)
  if (stored > 0) return stored
  if (frequency === 'monthly') return Number(asset.monthly_sip || 0)
  if (frequency === 'quarterly') return Number(asset.quarterly_contribution || 0)
  if (frequency === 'yearly') return Number(asset.yearly_contribution || 0)
  if (frequency === 'one_time') return Number(asset.total_invested || 0) || Number(asset.value || 0)
  return 0
}

export function computeLicInvested(input: LicInputs, asOf = new Date()): number {
  const amount = Number(input.premiumAmount || 0)
  if (amount <= 0) return 0

  if (input.premiumFrequency === 'one_time') {
    return amount
  }

  const premiumEndDate = resolveLicPremiumEndDate(input)
  const paid = countPremiumPayments(
    input.premiumFrequency,
    input.startDate,
    premiumEndDate,
    asOf,
  )
  return Math.round(amount * paid)
}

/** Accrued policy value — each premium compounded at frequency-matched period rate. */
export function computeLicCurrentValue(input: LicInputs, asOf = new Date()): number {
  const amount = Number(input.premiumAmount || 0)
  if (amount <= 0) return 0

  return computePremiumAccruedFV(
    amount,
    input.premiumFrequency,
    input.startDate,
    resolveLicPremiumEndDate(input),
    Number(input.returnRatePct || 0),
    asOf,
  )
}

export function licPeriodRateLabel(frequency: PremiumFrequency, annualPct: number): string {
  if (annualPct <= 0 || frequency === 'one_time') return `${annualPct || 0}% p.a.`
  const perPeriod = periodRatePercent(annualPct, frequency)
  const freqLabel = frequency === 'half_yearly' ? 'half-year' : frequency.replace('_', '-')
  return `${annualPct}% p.a. (~${perPeriod.toFixed(2)}% per ${freqLabel})`
}

export function licInputFromForm(form: any): LicInputs {
  return {
    premiumAmount: Number(form.premium_amount || 0),
    premiumFrequency: (form.premium_frequency || 'quarterly') as PremiumFrequency,
    startDate: form.purchase_date || null,
    endDate: form.maturity_date || null,
    policyTermYears: Number(form.policy_term_years || 0) || undefined,
    premiumPaymentTermYears: Number(form.premium_payment_term_years || 0) || undefined,
    sumAssured: Number(form.sum_assured || 0) || undefined,
    returnRatePct: Number(form.interest_rate || 0),
  }
}

export function withAutoLicValue(form: any): any {
  if (!isLicAssetType(form.type)) return form
  const input = licInputFromForm(form)
  const invested = computeLicInvested(input)
  const currentValue = computeLicCurrentValue(input)
  return {
    ...form,
    total_invested: invested > 0 ? String(invested) : '',
    value: currentValue > 0 ? String(currentValue) : (invested > 0 ? String(invested) : ''),
  }
}

export function computeLicMetrics(input: LicInputs, asOf = new Date()): LicMetrics | null {
  const amount = Number(input.premiumAmount || 0)
  const start = parseDate(input.startDate)
  if (amount <= 0 || !start) return null

  const freq = input.premiumFrequency
  const policyTermYears = resolvePolicyTermYears(input)
  const premiumPaymentTermYears = resolvePremiumPaymentTermYears(input, policyTermYears)
  const premiumEndDate = resolveLicPremiumEndDate(input)
  const maturityDate = resolveLicMaturityDate(input)

  const paymentsElapsed = countPremiumPayments(freq, input.startDate, premiumEndDate, asOf)
  const paymentsTotal = freq === 'one_time'
    ? 1
    : countTotalPremiumPayments(freq, input.startDate, premiumEndDate)
  const paymentsRemaining = Math.max(0, paymentsTotal - paymentsElapsed)
  const invested = computeLicInvested(input, asOf)
  const totalPremiumsAtMaturity = paymentsTotal > 0 ? Math.round(amount * paymentsTotal) : amount
  const projectedMaturity = computeLicMaturityFV(input)
  const projectedGain = projectedMaturity > 0 && totalPremiumsAtMaturity > 0
    ? projectedMaturity - totalPremiumsAtMaturity
    : 0
  const currentValue = computeLicCurrentValue(input, asOf)
  const pnl = invested > 0 && currentValue > 0 ? computeSimplePnL(invested, currentValue) : null
  const currentPnL = pnl ? pnl.pnlAmount : null
  const yearsHeld = yearsHeldSince(input.startDate)
  const yearlyGainPct = pnl && yearsHeld > 0 ? annualizeReturn(pnl.pnlPercent, yearsHeld) : null

  const maturity = parseDate(maturityDate)
  let yearsToMaturity = 0
  if (maturity && maturity > asOf) {
    yearsToMaturity = yearsBetween(asOf, maturity)
  }

  const frequencyLabel = freq === 'half_yearly' ? 'Half-yearly' : freq.charAt(0).toUpperCase() + freq.slice(1).replace('_', '-')

  return {
    paymentsElapsed,
    paymentsTotal,
    paymentsRemaining,
    frequencyLabel,
    sumAssured: Number(input.sumAssured || 0),
    policyTermYears,
    premiumPaymentTermYears,
    invested,
    totalPremiumsAtMaturity,
    projectedMaturity,
    projectedGain,
    currentValue,
    currentPnL,
    pnl,
    yearlyGainPct,
    yearsHeld,
    yearsToMaturity,
  }
}

export function licInputFromRecord(asset: any): LicInputs {
  const premiumFrequency = inferLicFrequency(asset)
  return {
    premiumAmount: inferLicPremiumAmount(asset, premiumFrequency),
    premiumFrequency,
    startDate: asset.purchase_date || null,
    endDate: asset.maturity_date || null,
    policyTermYears: Number(asset.policy_term_years || 0) || undefined,
    premiumPaymentTermYears: Number(asset.premium_payment_term_years || 0) || undefined,
    sumAssured: Number(asset.sum_assured || 0) || undefined,
    returnRatePct: Number(asset.interest_rate || 0),
  }
}

export function formatYearsRemaining(years: number): string {
  if (years <= 0) return 'matured'
  if (years < 1) return `${Math.round(years * 12)} mo`
  return `${years.toFixed(1)} yr`
}
