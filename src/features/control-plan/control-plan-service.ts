import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import type { AdministrationDatabase } from '@/types/administration.types'
import type { Json } from '@/types/database.types'
import type { AccessContext } from '@/services/permissions/access'
import { actionResult, planData, planRow, planType, qualificationResult, stationControls,
  type PlanAction, type PlanRow, type PlanType } from './control-plan-model'

type PlanFunctions = {
  plan_surveillance_lire: { Args: { p_projet: string; p_pfmea?: string }; Returns: Json }
  plan_surveillance_creer: { Args: { p_projet: string; p_document: string; p_label: string; p_type: string; p_criteria: string }; Returns: string }
  plan_surveillance_action: { Args: { p_projet: string; p_version: string; p_etag: number; p_action: PlanAction; p_input: Json }; Returns: Json }
  plan_surveillance_qualifier: { Args: { p_projet: string; p_instrument: string; p_revision: string; p_methode: string; p_domaine: string }; Returns: Json }
  plan_surveillance_poste: { Args: { p_projet: string; p_poste: string }; Returns: Json }
}
type PlanDatabase = {
  public: Omit<AdministrationDatabase['public'], 'Functions'> & {
    Functions: AdministrationDatabase['public']['Functions'] & PlanFunctions
  }
}

function client() {
  if (!supabase) throw new Error('unconfigured')
  // Le contrat des RPC candidates est isolé des types du schéma distant.
  return supabase as unknown as SupabaseClient<PlanDatabase>
}

export async function loadPlanProjects(context: Pick<AccessContext, 'entreprise_id' | 'site_id' | 'projet_id'>) {
  let query = client().from('projet').select('id,client').eq('entreprise_id', context.entreprise_id).eq('site_id', context.site_id)
  if (context.projet_id) query = query.eq('id', context.projet_id)
  const { data, error } = await query.order('client').order('id')
  if (error) throw error
  return z.array(z.object({ id: z.guid(), client: z.string() })).parse(data)
}

export async function loadControlPlans(project: string, pfmea?: string) {
  const { data, error } = await client().rpc('plan_surveillance_lire', { p_projet: project, p_pfmea: pfmea })
  if (error) throw error
  return planData.parse(data)
}

export async function createControlPlan(project: string, document: string, label: string, type: PlanType, criteria: string) {
  const { data, error } = await client().rpc('plan_surveillance_creer', {
    p_projet: project, p_document: document, p_label: z.string().trim().min(1).max(160).parse(label),
    p_type: planType.parse(type), p_criteria: z.string().max(4000).parse(criteria),
  })
  if (error) throw error
  return z.guid().parse(data)
}

export async function actOnPlan(project: string, version: string, etag: number, action: PlanAction, input: Json = {}) {
  const { data, error } = await client().rpc('plan_surveillance_action', {
    p_projet: project, p_version: version, p_etag: etag, p_action: action, p_input: input,
  })
  if (error) throw error
  return actionResult.parse(data)
}

const draftSchema = z.object({ rows: planRow.array().max(2000), criteria: z.string().max(4000) })

export function draftPayload(rows: PlanRow[], criteria: string) {
  return draftSchema.safeParse({ rows, criteria })
}

export async function checkQualification(project: string, row: PlanRow) {
  const { data, error } = await client().rpc('plan_surveillance_qualifier', {
    p_projet: project, p_instrument: z.guid().parse(row.instrument), p_revision: row.revision,
    p_methode: row.method?.trim() ?? '', p_domaine: row.msaDomain?.trim() ?? '',
  })
  if (error) throw error
  return qualificationResult.parse(data)
}

export async function loadStationControls(project: string, station: string) {
  const { data, error } = await client().rpc('plan_surveillance_poste', { p_projet: project, p_poste: station })
  if (error) throw error
  const rows = stationControls.parse(data)
  if (rows.some(row => row.station !== station) || new Set(rows.map(row => row.line)).size !== rows.length) {
    throw new Error('invalid-station-controls')
  }
  return rows
}

export function isPlanTransportError(error: unknown) {
  if (navigator.onLine === false) return true
  if (!error || typeof error !== 'object' || !('message' in error) || typeof error.message !== 'string') return false
  return /failed to fetch|networkerror|network request failed|load failed/i.test(error.message)
}

export function controlPlanErrorKey(error: unknown) {
  if (typeof error !== 'object' || !error) return 'unavailable'
  const code = 'code' in error ? error.code : undefined
  if (code === 'PGRST202') return 'backendPending'
  if (code === '42501' || code === 'PGRST301' || code === 'PGRST303'
    || ('status' in error && (error.status === 401 || error.status === 403))) return 'permission'
  if (code === '40001') return 'conflict'
  switch ('message' in error ? error.message : undefined) {
    case 'plan_legacy': return 'legacy'
    case 'plan_unqualified': return 'unqualified'
    case 'plan_effective': return 'effectiveError'
    case 'plan_incomplete': return 'incomplete'
    case 'plan_source_mismatch': return 'sourceMismatch'
    case 'plan_source_fixed': return 'sourceFixed'
    case 'plan_replacement_review': return 'replacementReviewRequired'
    case 'plan_refusal_reason': return 'refusalReasonRequired'
    case 'plan_decision': return 'decisionConflict'
    case 'plan_revision_exists': return 'obsoleteVersion'
    case 'plan_state': return 'versionState'
  }
  return typeof code === 'string' && (code.startsWith('22') || code.startsWith('23'))
    ? 'invalid' : 'unavailable'
}
