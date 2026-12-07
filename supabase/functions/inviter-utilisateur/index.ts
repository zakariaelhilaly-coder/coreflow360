import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const reply = (status: number, error?: string) => Response.json({ ok: !error, error }, { status, headers })
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply(405, 'method')
  if (Deno.env.get('QNEXUS_EMAIL_INVITES') !== 'true') return reply(503, 'invitation_disabled')
  const authorization = request.headers.get('authorization')
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!token || !authorization) return reply(401, 'unauthenticated')
  const input = await request.json().catch(() => null)
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : ''
  if (typeof input?.siteId !== 'string' || !uuid.test(input.siteId)
    || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || !['interne', 'consultant', 'externe'].includes(input.type)) return reply(400, 'invalid_request')

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const publicKey = Deno.env.get('SUPABASE_ANON_KEY')
    const adminKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const appOrigin = Deno.env.get('NEXQUAL_APP_URL')
    if (!url || !publicKey || !adminKey || !appOrigin) return reply(503, 'configuration')

    const auth = { persistSession: false, autoRefreshToken: false }
    const caller = createClient(url, publicKey, { auth, global: { headers: { Authorization: authorization } } })
    const { data, error } = await caller.auth.getClaims(token)
    const actor = data?.claims.sub
    const session = data?.claims.session_id
    if (error || typeof actor !== 'string' || typeof session !== 'string' || !uuid.test(session)) {
      return reply(401, 'unauthenticated')
    }
    const check = await caller.rpc('admin_autoriser_invitation', { p_site: input.siteId })
    if (check.error || check.data !== true) return reply(403, 'forbidden')

    const admin = createClient(url, adminKey, { auth })
    const redirectTo = new URL('/invitation', appOrigin).href
    const invitation = await admin.auth.admin.inviteUserByEmail(email, { redirectTo })
    if (invitation.error && !['email_exists', 'user_already_exists'].includes(invitation.error.code ?? '')) {
      return reply(invitation.error.status === 429 ? 429 : 502, 'invitation_unavailable')
    }
    const result = await admin.rpc('admin_enregistrer_invitation', {
      p_site: input.siteId, p_email: email, p_type: input.type, p_acteur: actor, p_session: session,
    })
    if (result.error) return reply(result.error.code === '42501' ? 403 : 503, 'invitation_unavailable')
    return reply(200)
  } catch {
    return reply(503, 'unavailable')
  }
})
