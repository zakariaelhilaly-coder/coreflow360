import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { z } from 'npm:zod@4.6.7'
import { engineVersion, establish } from '../../../packages/spc-engine/index.ts'
import { allRules, evaluateSeries, ruleSeverity } from '../../../src/features/spc/evaluate.ts'

const uuid = z.uuid()
const sample = z.union([z.array(z.number().min(-1e50).max(1e50)).min(1).max(1000),
  z.strictObject({ count: z.int().min(0).max(2147483647), size: z.int().min(1).max(2147483647) })])
const payloadSchema = z.strictObject({
  syncId: uuid, configurationId: uuid, lineId: uuid, orderId: uuid, instrumentId: uuid,
  measuredAt: z.iso.datetime({ offset: true }), unit: z.string().max(40).nullable(), sample,
})
const chart = z.enum(['Xbar-R', 'Xbar-S', 'I-MR', 'p', 'np', 'c', 'u'])
const limits = z.object({ center: z.number(), lower: z.number(), upper: z.number() })
  .refine(value => value.lower <= value.center && value.center <= value.upper)
const activationSchema = z.strictObject({
  operation: z.literal('activate'), lineId: uuid, chart, size: z.int().min(1).max(1000),
  baseline: z.array(sample).min(20).max(250), rules: z.array(z.enum(allRules)).max(12),
  referenceName: z.string().trim().min(1).max(160), domain: z.string().trim().min(1).max(160),
  comparability: z.string().trim().max(4000).optional(),
})
const snapshotSchema = z.object({
  reference: z.object({ chart, version: z.literal(engineVersion), size: z.int().positive(),
    primary: limits, dispersion: limits.optional(), sigmaWithin: z.number().nonnegative().optional() }),
  rules: z.array(z.enum(allRules)),
  spec: z.object({ lower: z.number().nullable(), upper: z.number().nullable() }),
  version: z.literal(engineVersion), chart, size: z.int().positive(), unit: z.string().nullable(),
  snapshot: z.string(),
  history: z.array(z.object({ id: uuid, sample })),
})
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (status: number, body: object) => Response.json(body, { status, headers: { ...cors, 'Cache-Control': 'no-store' } })

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' })
  const header = request.headers.get('Authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return reply(401, { error: 'unauthorized' })
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return reply(503, { error: 'service_unavailable' })
  const server = createClient(url, key)
  const { data: verified, error: verificationError } = await server.auth.getClaims(token)
  const session = uuid.safeParse(verified?.claims?.session_id)
  const actor = uuid.safeParse(verified?.claims?.sub)
  if (verificationError || !session.success || !actor.success) return reply(401, { error: 'unauthorized' })
  let incoming: unknown
  try {
    if (!request.body) throw new Error()
    const reader = request.body.getReader()
    const decoder = new TextDecoder()
    let length = 0
    let body = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > 32000) {
        await reader.cancel()
        return reply(413, { error: 'payload_too_large' })
      }
      body += decoder.decode(value, { stream: true })
    }
    incoming = JSON.parse(body + decoder.decode())
  } catch {
    return reply(400, { error: 'invalid_json' })
  }
  const identity = { p_acteur: actor.data, p_session: session.data }
  const activation = activationSchema.safeParse(incoming)
  if (activation.success) {
    const input = activation.data
    let reference
    try {
      reference = establish(input.chart, input.baseline, input.size)
    } catch {
      return reply(422, { error: 'invalid_baseline' })
    }
    const activated = await server.rpc('spc_activer', {
      ...identity, p_ligne: input.lineId, p_reference: reference, p_regles: [...new Set(input.rules)],
      p_reference_nom: input.referenceName, p_domaine: input.domain, p_decision: input.comparability ?? null,
    })
    if (activated.error) return reply(activated.error.code === '42501' ? 403 : 422, { error: 'activation_refused' })
    return reply(201, { configurationId: activated.data })
  }
  const parsed = payloadSchema.safeParse(incoming)
  if (!parsed.success) return reply(422, { error: 'invalid_measurement' })
  const payload = { ...parsed.data, measuredAt: new Date(parsed.data.measuredAt).toISOString() }
  const payloadHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload)))
  const hash = Array.from(new Uint8Array(payloadHash), byte => byte.toString(16).padStart(2, '0')).join('')
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await server.rpc('spc_entree_confirmation', { ...identity, p_configuration: payload.configurationId })
    if (error) return reply(error.code === '42501' ? 403 : 503, { error: 'configuration_unavailable' })
    const parsedSnapshot = snapshotSchema.safeParse(data)
    if (!parsedSnapshot.success) return reply(422, { error: 'invalid_configuration' })
    const snapshot = parsedSnapshot.data
    if (snapshot.chart !== snapshot.reference.chart || snapshot.size !== snapshot.reference.size) {
      return reply(422, { error: 'inconsistent_reference' })
    }
    let evaluation
    try {
      evaluation = evaluateSeries(snapshot.reference, [...snapshot.history.map(item => item.sample), payload.sample], snapshot.rules)
    } catch {
      return reply(422, { error: 'invalid_subgroup' })
    }
    const measurements = Array.isArray(payload.sample) ? payload.sample : []
    const outOfSpec = measurements.flatMap((value, index) =>
      ((snapshot.spec.lower !== null && value < snapshot.spec.lower) ||
      (snapshot.spec.upper !== null && value > snapshot.spec.upper)) ? [index + 1] : [])
    const commit = await server.rpc('spc_confirmer', {
      ...identity, p_payload: payload, p_hash: hash, p_snapshot: snapshot.snapshot,
      p_resultat: { engineVersion, point: evaluation.points.at(-1), signals: evaluation.signals.map(signal => ({ ...signal, severity: ruleSeverity(signal.rule),
        referencePoints: signal.pointIndices.map(index => snapshot.history[index]?.id ?? payload.syncId) })), outOfSpec },
    })
    if (commit.error?.code === '40001') continue
    if (commit.error) return reply(commit.error.code === '42501' ? 403 : 422, { error: 'confirmation_failed' })
    return reply(commit.data.status === 'conflict' ? 409 : 200, commit.data)
  }
  return reply(409, { error: 'history_changed' })
})
