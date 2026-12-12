import { createClient } from '@supabase/supabase-js'
import type { AdministrationDatabase } from '@/types/administration.types'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const supabase = url && publishableKey
  ? createClient<AdministrationDatabase>(url, publishableKey, {
      auth: { flowType: 'pkce', detectSessionInUrl: false },
    })
  : null

/** Validate the legacy email token pair without installing a session on mismatch. */
export async function restorePasswordSession(tokens: { access_token: string; refresh_token: string }, currentUser?: string) {
  if (!supabase || !url || !publishableKey) return null
  const transient = createClient(url, publishableKey, {
    auth: { flowType: 'pkce', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const original = await transient.auth.getClaims(tokens.access_token)
  const originalClaims = original.data?.claims
  if (original.error || !originalClaims?.sub || typeof originalClaims.session_id !== 'string' ||
    (currentUser && currentUser !== originalClaims.sub)) return null

  const refreshed = await transient.auth.refreshSession({ refresh_token: tokens.refresh_token })
  const session = refreshed.data.session
  if (refreshed.error || !session || session.user.id !== originalClaims.sub) return null
  const resulting = await transient.auth.getClaims(session.access_token)
  if (resulting.error || resulting.data?.claims.session_id !== originalClaims.session_id ||
    resulting.data.claims.sub !== originalClaims.sub) return null

  const installed = await supabase.auth.setSession({
    access_token: session.access_token, refresh_token: session.refresh_token,
  })
  return installed.error ? null : installed.data.session
}
