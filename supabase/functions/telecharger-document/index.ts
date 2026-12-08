import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

const bucket = 'coreflow-documents-prives'
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vary': 'Authorization',
  'X-Content-Type-Options': 'nosniff',
}

function reply(status: number, message: string) {
  return Response.json({ message }, { status, headers })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply(405, 'Méthode non autorisée')

  const authorization = request.headers.get('authorization')
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!token || !authorization) return reply(401, 'Authentification requise')

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const publicKey = Deno.env.get('SUPABASE_ANON_KEY')
    const storageKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !publicKey || !storageKey) return reply(503, 'Service indisponible')

    const caller = createClient(url, publicKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: auth, error: authError } = await caller.auth.getUser(token)
    if (authError || !auth.user) return reply(401, 'Authentification requise')

    const input = await request.json().catch(() => null)
    if (!input || !['version', 'piece', 'certificat', 'amdec'].includes(input.categorie)
        || typeof input.id !== 'string'
        || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.id)) {
      return reply(400, 'Référence de document invalide')
    }

    const parameters = { categorie: input.categorie, objet: input.id }
    const authorize = () => input.categorie === 'amdec'
      ? caller.rpc('amdec_preuve_lecture', { p_preuve: input.id })
      : caller.rpc('autoriser_telechargement', parameters)
    const { data: path, error } = await authorize()
    if (error) return reply(503, 'Service indisponible')
    if (typeof path !== 'string') return reply(404, 'Document indisponible')

    const segments = path.split('/')
    if (segments.some(segment => !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(segment))) {
      return reply(404, 'Document indisponible')
    }

    const objectUrl = new URL(
      '/storage/v1/object/authenticated/' + bucket + '/' + segments.map(encodeURIComponent).join('/'),
      url,
    )
    const upstream = await fetch(objectUrl, {
      headers: { apikey: storageKey, Authorization: `Bearer ${storageKey}` },
      redirect: 'error',
    })
    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel()
      return reply(404, 'Document indisponible')
    }

    // Revalider après l'appel Storage avant de livrer le premier octet.
    const current = await authorize()
    if (current.error || current.data !== path) {
      await upstream.body.cancel()
      return reply(current.error ? 503 : 404, current.error ? 'Service indisponible' : 'Document indisponible')
    }

    return new Response(upstream.body, {
      headers: {
        ...headers,
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${segments.at(-1)}"`,
      },
    })
  } catch {
    return reply(503, 'Service indisponible')
  }
})
