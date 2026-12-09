import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { contextKey, type AccessContext } from '@/services/permissions/access'

const projectRows = z.array(z.object({ id: z.guid(), entreprise_id: z.guid(), site_id: z.guid(), statut: z.string() }))
export type ProjectStatuses = { states: Map<string, string>; evaluatedAt: string }

export async function loadProjectStatuses(contexts: AccessContext[], signal: AbortSignal): Promise<ProjectStatuses> {
  const eligible = contexts.filter(context => context.projet_id).slice(0, 100)
  const scope = new Set(eligible.map(contextKey))
  if (!supabase || !scope.size) throw new Error('project-status-unavailable')
  const result = await supabase.from('projet').select('id,entreprise_id,site_id,statut')
    .in('id', eligible.map(context => context.projet_id!)).abortSignal(signal)
  if (result.error) throw result.error
  const states = new Map<string, string>()
  for (const row of projectRows.parse(result.data)) {
    const key = [row.entreprise_id, row.site_id, row.id].join('/')
    if (scope.has(key)) states.set(key, row.statut)
  }
  return { states, evaluatedAt: new Date().toISOString() }
}
