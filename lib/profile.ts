import { supabase } from './supabase'

export type UserProfile = {
  id: string
  full_name: string | null
  mobile: string | null
  pan: string | null
  pan_verified_at: string | null
}

export async function getProfile(userId: string): Promise<UserProfile | null> {
  const { data } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  return data
}

export function profileNeedsCompletion(profile: UserProfile | null): boolean {
  if (!profile) return true
  return !profile.full_name?.trim()
}

export async function upsertProfile(
  userId: string,
  fields: { full_name?: string; mobile?: string | null; pan?: string | null },
) {
  const { data, error } = await supabase
    .from('user_profiles')
    .upsert({ id: userId, ...fields }, { onConflict: 'id' })
    .select()
    .single()
  return { data, error }
}

/** After login: go to profile if incomplete, else dashboard */
export async function getPostLoginPath(userId: string): Promise<string> {
  const profile = await getProfile(userId)
  return profileNeedsCompletion(profile) ? '/profile' : '/dashboard'
}
