import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { can, loadAccess } from '@/services/permissions/access'
import { measurementSchema, permitSchema, type Scope } from '@/offline/sync/contracts'
import { payloadFingerprint } from '@/offline/local-store/vault'
import type { Transport } from '@/offline/sync/queue'

const selections = z.object({
  configs: z.array(z.object({ id: z.uuid(), revision: z.string(), chart: z.string(), active: z.boolean(), station: z.uuid() })),
  lines: z.array(z.object({ id: z.uuid(), label: z.string(), method: z.string(), instrument: z.uuid(), reaction: z.string() })),
  orders: z.array(z.object({ id: z.uuid(), code: z.string() })),
})
export type Selections = z.infer<typeof selections>

export async function loadSelections(scope: Scope, config: string | null, signal: AbortSignal) {
  if (!supabase) throw new Error('unavailable')
  const response = await supabase.rpc('spc_atelier', { p_projet: scope.project, p_configuration: config }).abortSignal(signal)
  if (response.error) throw response.error
  return selections.parse(response.data)
}

export async function prepareMobile(scope: Scope, configuration: string, line: string, order: string, signal: AbortSignal) {
  if (!supabase) throw new Error('unavailable')
  const response = await supabase.rpc('mobile_preparer_spc', {
    p_projet: scope.project, p_configuration: configuration, p_ligne: line, p_ordre: order,
  }).abortSignal(signal)
  if (response.error) throw response.error
  return permitSchema.parse(response.data)
}

export const confirmationTransport: Transport = {
  async authorize(scope) {
    if (!supabase || !navigator.onLine) return 'unavailable'
    const user = await supabase.auth.getUser()
    if (user.error) return user.error.status === 401 || user.error.status === 403 ? 'denied' : 'unavailable'
    if (user.data.user?.id !== scope.actor) return 'denied'
    const access = await loadAccess()
    const context = access.contexts.find(item => item.entreprise_id === scope.company
      && item.site_id === scope.site && item.projet_id === scope.project)
    return can(context, 'spc', 'C') && can(context, 'spc', 'R') ? 'allowed' : 'denied'
  },
  async confirm(payload, scope) {
    if (!supabase) return { state: 'temporary', detail: 'unavailable' }
    const { data: { session }, error } = await supabase.auth.getSession()
    if (error || !session) return { state: 'temporary', detail: 'session-unavailable' }
    if (session.user.id !== scope.actor) return { state: 'temporary', detail: 'scope-changed' }
    const response = await supabase.functions.invoke('confirmer-spc', {
      body: measurementSchema.parse(payload), headers: { Authorization: 'Bearer ' + session.access_token },
    })
    const status = z.object({ status: z.string(), reason: z.string().max(80).optional(),
      sample: measurementSchema.shape.sample.optional() }).safeParse(response.data)
    if (status.success && status.data.status === 'refused') return { state: 'refused', detail: status.data.reason ?? 'refused' }
    if (status.success && status.data.status === 'confirmed' && status.data.sample
      && await payloadFingerprint({ ...payload, sample: status.data.sample }) === await payloadFingerprint(payload)) {
      return { state: 'confirmed' }
    }
    const http = response.error?.context
    if (http instanceof Response) {
      if (http.status === 409) {
        const body = await http.clone().json().catch(() => null)
        return body?.status === 'conflict'
          ? { state: 'conflict', detail: 'idempotency-conflict' } : { state: 'temporary', detail: 'history-changed' }
      }
      if ([401,403].includes(http.status)) return { state: 'refused', detail: 'access-denied' }
      if ([400,422].includes(http.status)) return { state: 'refused', detail: 'configuration-or-measurement-refused' }
    }
    return { state: 'temporary', detail: 'unverified-response' }
  },
}
