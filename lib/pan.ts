/** Indian PAN format: AAAAA9999A */
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/

export function normalizePan(value: string): string {
  return value.trim().toUpperCase()
}

export function isValidPan(value: string): boolean {
  if (!value.trim()) return true
  return PAN_REGEX.test(normalizePan(value))
}

export function formatPanInput(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)
}
