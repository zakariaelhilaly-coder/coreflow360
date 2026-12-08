import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { calculateStudy } from '../../../packages/msa-engine/index.ts'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'private, no-store',
  'Vary': 'Authorization',
}
const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

Deno.serve(async request => {
  const reply = (status: number, code: string) => Response.json({ code }, { status, headers })
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply(405, 'method')
  const authorization = request.headers.get('authorization')
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!authorization || !token) return reply(401, 'access')
  const url = Deno.env.get('SUPABASE_URL')
  const publicKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serverKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !publicKey || !serverKey) return reply(503, 'unavailable')
  try {
    const caller = createClient(url, publicKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: auth, error: authError } = await caller.auth.getUser(token)
    if (authError || !auth.user) return reply(401, 'access')
    const input = await request.json().catch(() => null)
    if (typeof input?.study !== 'string' || !uuid.test(input.study)
        || (input.profile != null && (typeof input.profile !== 'string' || !uuid.test(input.profile)))) return reply(400, 'invalid')
    const { data, error } = await caller.rpc('msa_entree_calcul', { p_etude: input.study })
    if (error || !data) return reply(error?.code === '42501' ? 403 : 503, 'unavailable')
    let calculation
    try {
      calculation = calculateStudy(data)
    } catch (error) {
      return reply(422, error instanceof Error ? error.message : 'invalid')
    }
    const server = createClient(url, serverKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const result = await server.rpc('msa_resultat_serveur', {
      p_etude: input.study, p_acteur: auth.user.id, p_etag: data.etag, p_calcul: calculation, p_profil: input.profile ?? null,
    })
    if (result.error) return reply(result.error.code === '40001' ? 409 : 422, result.error.message)
    return Response.json({ etag: result.data }, { headers })
  } catch {
    return reply(503, 'unavailable')
  }
})
