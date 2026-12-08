import { z } from 'zod'
import type { Calculation } from '../../../packages/msa-engine'
import { supabase } from '@/lib/supabase'
import type { AccessContext } from '@/services/permissions/access'
import type { Json } from '@/types/database.types'

export const method = z.enum(['anova', 'moyenne_etendue', 'kappa'])
const id = z.guid()
const observations = z.array(z.object({
  part: z.string(), operator: id, trial: z.number().int(), value: z.union([z.string(), z.number()]),
  reference: z.string().nullish().transform(value => value ?? undefined),
}))
const calculation = z.custom<Calculation>(value => value !== null && typeof value === 'object'
  && 'engineVersion' in value && 'result' in value && value.result !== null && typeof value.result === 'object'
  && 'kind' in value.result && ['attribute', 'variable'].includes(String(value.result.kind)))
const dataSchema = z.object({
  instruments: z.array(z.object({
    id, code: z.string(), designation: z.string().nullable(), type: z.string(), unite: z.string().nullable(),
    resolution: z.number().nullable(), msa_applicable: z.boolean(), etalonnage_applicable: z.boolean(), jeton: z.number().int(),
  })),
  calibrations: z.array(z.object({
    id, instrument_id: id, date_effet: z.string(), echeance: z.string(), decision: z.enum(['accepte', 'refuse']),
  })),
  studies: z.array(z.object({
    id, instrument_id: id, revision_caracteristique_id: id, version_id: id, methode: z.string(), title: z.string(),
    date_effet: z.string(), echeance: z.string().nullable(), status: z.string(), number: z.number(),
    author: id.nullable(), etag: z.number().nullable(), calculation: calculation.nullable(),
    interpretation: z.string().nullable(), decision: z.string(), restrictions: z.string().nullable(),
    profile: id.nullable(), measurements: observations,
    decisions: z.array(z.object({ etape: z.string(), decision: z.string(), date_decision: z.string() })),
  })),
  revisions: z.array(z.object({ id, designation: z.string(), numero: z.number(), type: z.string(), unite: z.string().nullable(),
    usl: z.number().nullable(), lsl: z.number().nullable() })),
  profiles: z.array(z.object({ id, reference: z.string(), revision: z.number(), method, criteria: z.record(z.string(), z.unknown()) })),
  operators: z.array(z.object({ id, nom: z.string() })),
  qualifications: z.array(z.object({
    instrumentId: id, revisionId: id, method, context: z.string(), allowed: z.boolean(), state: z.string(),
    reason: z.string().nullish(), restrictions: z.string().nullish(), validUntil: z.string().nullish(),
  })),
})

export type MsaData = z.infer<typeof dataSchema>
export type Study = MsaData['studies'][number]

function db() {
  if (!supabase) throw new Error('unavailable')
  return supabase
}

function checked<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message)
  if (result.data === null || result.data === undefined) throw new Error('unavailable')
  return result.data
}

export async function loadMsa(context: AccessContext) {
  const result = await db().rpc('msa_lire', { p_site: context.site_id, p_projet: context.projet_id })
  return dataSchema.parse(checked(result))
}

export async function saveInstrument(site: string, input: Json, instrument?: string) {
  return checked(await db().rpc('msa_instrument', { p_site: site, p_input: input, p_instrument: instrument }))
}

export async function recordCalibration(site: string, instrument: string, file: File, effect: string, expiry: string, decision: string) {
  if (Date.parse(expiry) <= Date.parse(effect)) throw new Error('invalid')
  if (!file.size || file.size > 10 * 1024 * 1024
      || new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()) !== '%PDF-') throw new Error('msa_certificate')
  const reservation = z.object({ id, path: z.string() }).parse(checked(await db().rpc('msa_reserver_certificat', {
    p_site: site, p_instrument: instrument,
  })))
  const storage = db().storage.from('coreflow-documents-prives')
  checked(await storage.upload(reservation.path, file, { contentType: 'application/pdf', upsert: false }))
  return checked(await db().rpc('msa_enregistrer_etalonnage', {
    p_id: reservation.id, p_effet: effect, p_echeance: expiry, p_decision: decision,
  }))
}

export async function downloadCertificate(id: string) {
  const pdf = checked(await db().functions.invoke<Blob>('telecharger-document', { body: { categorie: 'certificat', id } }))
  const url = URL.createObjectURL(pdf)
  const link = document.createElement('a')
  link.href = url
  link.download = 'certificat.pdf'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function createStudy(context: AccessContext, input: Json) {
  return checked(await db().rpc('msa_creer', { p_site: context.site_id, p_projet: context.projet_id, p_input: input }))
}

export async function changeStudy(study: Study, action: string, input: Json = {}) {
  if (study.etag === null) throw new Error('msa_workflow')
  return checked(await db().rpc('msa_action', { p_etude: study.id, p_etag: study.etag, p_action: action, p_input: input }))
}

export async function reviseStudy(study: string, effect: string, expiry: string | null, reason: string) {
  return checked(await db().rpc('msa_reviser', {
    p_etude: study, p_effet: effect, p_echeance: expiry, p_motif: reason,
  }))
}

export async function calculateOnServer(study: string, profile: string | null) {
  const reply = await db().functions.invoke<{ etag: number }>('msa-calculer', { body: { study, profile } })
  if (reply.error?.context instanceof Response) {
    const payload = await reply.error.context.json().catch(() => null)
    if (typeof payload?.code === 'string') throw new Error(payload.code)
  }
  return checked(reply).etag
}
