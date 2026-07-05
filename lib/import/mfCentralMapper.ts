import { searchMfSchemes, fetchMfBySchemeCode } from '../mfMarketData'
import type { ImportableHolding, MfCentralRawHolding } from './mfCentralTypes'

export function buildExternalId(holding: MfCentralRawHolding): string {
  const key = holding.isin || holding.amfiCode?.toString() || holding.schemeName
  return `mf_central:${holding.folio}:${key}`
}

export async function resolveSchemeForHolding(
  holding: MfCentralRawHolding,
): Promise<{ schemeCode: number | null; schemeName: string; linked: boolean }> {
  if (holding.amfiCode) {
    const scheme = await fetchMfBySchemeCode(holding.amfiCode)
    if (scheme) {
      return { schemeCode: scheme.schemeCode, schemeName: scheme.schemeName, linked: true }
    }
  }

  const query = holding.schemeName.replace(/\s+/g, ' ').trim()
  const results = await searchMfSchemes(query)
  if (results.length > 0) {
    return { schemeCode: results[0].schemeCode, schemeName: results[0].schemeName, linked: true }
  }

  return { schemeCode: null, schemeName: holding.schemeName, linked: false }
}

export async function mapRawHoldings(raw: MfCentralRawHolding[]): Promise<ImportableHolding[]> {
  const mapped: ImportableHolding[] = []
  for (const holding of raw) {
    const resolved = await resolveSchemeForHolding(holding)
    mapped.push({
      ...holding,
      externalId: buildExternalId(holding),
      schemeCode: resolved.schemeCode,
      schemeNameResolved: resolved.schemeName,
      linked: resolved.linked,
    })
  }
  return mapped
}

export function toAssetInsert(
  holding: ImportableHolding,
  userId: string,
  syncedAt: string,
) {
  const hasSip = (holding.monthlySip || 0) > 0
  const hasUnits = holding.units > 0
  return {
    user_id: userId,
    name: holding.schemeNameResolved,
    type: 'Mutual Fund',
    value: Math.round(holding.value),
    units: hasUnits ? holding.units : 0,
    nav: holding.nav,
    avg_nav: holding.nav,
    value_is_manual: false,
    monthly_sip: hasSip ? holding.monthlySip! : 0,
    scheme_code: holding.schemeCode,
    scheme_name: holding.schemeNameResolved,
    source: 'mf_central',
    external_id: holding.externalId,
    last_synced_at: syncedAt,
    notes: `Imported from MF Central · Folio ${holding.folio}${holding.registrar ? ` · ${holding.registrar}` : ''}`,
  }
}
