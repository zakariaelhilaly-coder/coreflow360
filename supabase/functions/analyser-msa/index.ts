import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
function json(status: number, payload: object) {
  return Response.json(payload, { status, headers: { ...cors, 'Cache-Control': 'no-store' } })
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' })
  const auth = request.headers.get('Authorization')
  if (!auth?.startsWith('Bearer ')) return json(401, { error: 'unauthorized' })
  const reader = request.body?.getReader()
  if (!reader) return json(400, { error: 'invalid_request' })
  const decoder = new TextDecoder()
  let bytes = 0
  let body = ''
  let id: unknown
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > 128) {
        await reader.cancel()
        return json(413, { error: 'invalid_request' })
      }
      body += decoder.decode(value, { stream: true })
    }
    id = JSON.parse(body + decoder.decode()).id
  } catch {
    return json(400, { error: 'invalid_request' })
  }
  if (typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
    return json(400, { error: 'invalid_study' })
  }
  const url = Deno.env.get('SUPABASE_URL')
  const callerKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serverKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !callerKey || !serverKey) return json(503, { error: 'service_unavailable' })
  const caller = createClient(url, callerKey, { global: { headers: { Authorization: auth } } })
  const { data: identity, error: identityError } = await caller.auth.getUser(auth.slice(7))
  if (identityError || !identity.user) return json(401, { error: 'unauthorized' })
  const { data: source, error: sourceError } = await caller.rpc('msa_entree_analyse', { p_etude: id })
  if (sourceError || !source) return json(sourceError?.code === '42501' ? 403 : 422, { error: 'study_unavailable' })
  const vercelScope = Deno.env.get('MSA_VERCEL_STUDY_IDS') ?? Deno.env.get('MSA_VERCEL_STUDY_ID') ?? ''
  const useVercel = Deno.env.get('MSA_VERCEL_ENABLED') === 'true' &&
    vercelScope.split(',').some(study => study.trim().toLowerCase() === id.toLowerCase())
  const token = Deno.env.get(useVercel ? 'MSA_VERCEL_ENGINE_TOKEN' : 'MSA_ENGINE_TOKEN')
  const address = Deno.env.get(useVercel ? 'MSA_VERCEL_PREVIEW_ORIGIN' : 'MSA_ENGINE_URL')
  if (!token || !address) return json(503, { error: 'engine_unavailable' })
  try {
    const endpoint = new URL(address)
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) return json(503, { error: 'engine_unavailable' })
    if (endpoint.hostname.endsWith('.trycloudflare.com')) {
      const allowlist = (Deno.env.get('MSA_ENGINE_DEMO_STUDIES') ?? '').split(',').map(value => value.trim())
      if (!allowlist.includes(id)) return json(403, { error: 'demo_scope_required' })
    }
    const headers = new Headers({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' })
    if (useVercel) {
      const bypass = Deno.env.get('MSA_VERCEL_BYPASS_SECRET')
      if (!bypass || !/^https:\/\/q-nexus-recette-[a-z0-9]+(?:-[a-z0-9]+)*\.vercel\.app\/?$/.test(address)) {
        return json(503, { error: 'engine_unavailable' })
      }
      headers.set('x-vercel-protection-bypass', bypass)
    }
    const response = await fetch(new URL('/v1/analyze', endpoint), {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers,
      body: JSON.stringify(source.request),
    })
    if (response.status === 422) return json(422, { error: 'invalid_design' })
    if (!response.ok) return json(503, { error: 'engine_unavailable' })
    const analysis = await response.json()
    const server = createClient(url, serverKey)
    const { error } = await server.rpc('msa_enregistrer_analyse', {
      p_etude: id, p_revision: source.revision, p_acteur: identity.user.id, p_analyse: analysis,
    })
    if (error) return json(error.code === '40001' ? 409 : 403, { error: 'analysis_not_saved' })
    return json(200, analysis)
  } catch {
    return json(503, { error: 'engine_unavailable' })
  }
})
