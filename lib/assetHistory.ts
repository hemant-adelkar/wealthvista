import type { SupabaseClient } from '@supabase/supabase-js'

export async function recordAssetSnapshot(
  supabase: SupabaseClient,
  userId: string,
  asset: {
    id: string
    value: number
    nav?: number | null
    units?: number | null
    monthly_sip?: number | null
  },
) {
  const { error } = await supabase.from('asset_history').insert({
    asset_id: asset.id,
    user_id: userId,
    value: Number(asset.value),
    nav: Number(asset.nav || 0) || null,
    units: Number(asset.units || 0) || null,
    monthly_sip: Number(asset.monthly_sip || 0) || null,
  })

  if (error) {
    console.warn('Could not record asset history snapshot:', error.message)
  }
}

export async function loadAssetHistory(
  supabase: SupabaseClient,
  userId: string,
  assetIds: string[],
) {
  if (assetIds.length === 0) return {}

  const { data, error } = await supabase
    .from('asset_history')
    .select('asset_id, value, nav, recorded_at')
    .eq('user_id', userId)
    .in('asset_id', assetIds)
    .order('recorded_at', { ascending: true })

  if (error) {
    console.warn('Could not load asset history:', error.message)
    return {}
  }

  const grouped: Record<string, { value: number; nav?: number | null; recorded_at: string }[]> = {}
  for (const row of data || []) {
    if (!grouped[row.asset_id]) grouped[row.asset_id] = []
    grouped[row.asset_id].push({
      value: Number(row.value),
      nav: row.nav,
      recorded_at: row.recorded_at,
    })
  }
  return grouped
}
