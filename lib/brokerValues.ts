/** Persist broker invested/current in notes when DB column is unavailable. */
const BROKER_MARKER = /\n?\[wv-broker:([\d.]+),([\d.]+)\]\s*$/

export type BrokerSnapshot = {
  invested: number
  current: number
}

export function stripBrokerFromNotes(notes: string | null | undefined): string {
  if (!notes) return ''
  return notes.replace(BROKER_MARKER, '').trimEnd()
}

export function embedBrokerInNotes(
  notes: string | null | undefined,
  invested: number,
  current: number,
): string {
  const clean = stripBrokerFromNotes(notes)
  if (invested <= 0 || current <= 0) return clean
  const marker = `[wv-broker:${invested},${current}]`
  return clean ? `${clean}\n${marker}` : marker
}

export function parseBrokerFromNotes(notes: string | null | undefined): BrokerSnapshot | null {
  if (!notes) return null
  const match = notes.match(BROKER_MARKER)
  if (!match) return null
  const invested = Number(match[1])
  const current = Number(match[2])
  if (invested <= 0 || current <= 0) return null
  return { invested, current }
}

export function resolveBrokerInvested(record: {
  total_invested?: number | string | null
  notes?: string | null
}): number {
  const fromColumn = Number(record.total_invested || 0)
  if (fromColumn > 0) return fromColumn
  return parseBrokerFromNotes(record.notes)?.invested ?? 0
}

export function resolveBrokerCurrent(record: {
  value?: number | string | null
  total_invested?: number | string | null
  notes?: string | null
  value_is_manual?: boolean | null
}): number {
  const invested = resolveBrokerInvested(record)
  const fromNotes = parseBrokerFromNotes(record.notes)
  if (fromNotes && invested > 0) return fromNotes.current
  const value = Number(record.value || 0)
  if (invested > 0 && value > 0) return value
  if (record.value_is_manual && value > 0) return value
  return 0
}

export function hasBrokerPnLData(record: {
  total_invested?: number | string | null
  notes?: string | null
}): boolean {
  return resolveBrokerInvested(record) > 0
}

export function brokerCurrentFromPnL(invested: number, pnl: number): number {
  if (invested <= 0) return 0
  return invested + pnl
}
