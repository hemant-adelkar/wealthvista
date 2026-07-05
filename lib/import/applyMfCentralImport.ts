import type { SupabaseClient } from '@supabase/supabase-js'
import { toAssetInsert } from './mfCentralMapper'
import type { ImportableHolding, MfCentralApplyResult } from './mfCentralTypes'

export async function applyMfCentralImport(
  supabase: SupabaseClient,
  userId: string,
  holdings: ImportableHolding[],
): Promise<MfCentralApplyResult> {
  const syncedAt = new Date().toISOString()
  let inserted = 0
  let updated = 0
  let skipped = 0

  for (const holding of holdings) {
    const payload = toAssetInsert(holding, userId, syncedAt)

    const { data: existing } = await supabase
      .from('assets')
      .select('id')
      .eq('user_id', userId)
      .eq('external_id', holding.externalId)
      .maybeSingle()

    if (existing?.id) {
      const { error } = await supabase.from('assets').update(payload).eq('id', existing.id)
      if (error) skipped++
      else updated++
    } else {
      const { error } = await supabase.from('assets').insert(payload)
      if (error) skipped++
      else inserted++
    }
  }

  return { inserted, updated, skipped }
}

export function profileReadyForImport(profile: {
  pan?: string | null
  mobile?: string | null
} | null): { ready: boolean; missing: string[] } {
  const missing: string[] = []
  if (!profile?.pan?.trim()) missing.push('PAN')
  if (!profile?.mobile?.trim()) missing.push('mobile')
  return { ready: missing.length === 0, missing }
}
