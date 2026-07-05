/** Raw holding shape from MF Central / aggregator API */
export type MfCentralRawHolding = {
  folio: string
  schemeName: string
  isin?: string
  amfiCode?: number
  units: number
  nav: number
  value: number
  monthlySip?: number
  registrar?: string
}

/** Holding ready for review UI and DB import */
export type ImportableHolding = MfCentralRawHolding & {
  externalId: string
  schemeCode: number | null
  schemeNameResolved: string
  linked: boolean
}

export type MfCentralSyncResponse = {
  mode: 'mock' | 'live'
  holdings: ImportableHolding[]
}

export type MfCentralApplyResult = {
  inserted: number
  updated: number
  skipped: number
}
