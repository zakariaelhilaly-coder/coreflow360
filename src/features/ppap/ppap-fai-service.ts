import { z } from 'zod'
import { rpc } from './ppap-profile-service'

const fields = z.record(z.string(), z.string().max(4000))
const row = z.object({
  id: z.guid(), values: fields, preuve: z.guid().nullable().optional(),
  caracteristique: z.guid().nullable().optional(), revision_caracteristique: z.guid().nullable().optional(),
})
const draft = z.object({ form1: fields, form2: row.array().max(250), form3: row.array().max(250) })
const revision = z.number().int().nonnegative()
const record = z.object({
  version: z.guid(), numero: z.number().int().positive(), statut: z.string(), revision, editable: z.boolean(),
  identification: z.object({ reference: z.string(), piece: z.string(), designation: z.string(), client: z.string(), dossier: z.guid() }).nullable(),
  donnees: draft.nullable(),
})
export type FaiDraft = z.infer<typeof draft>
export type FaiRow = z.infer<typeof row>
export type FaiRecord = z.infer<typeof record>

export async function loadPpapFai(version: string) {
  return record.parse(await rpc('ppap_fai_lire', { p_version: z.guid().parse(version) }))
}

export async function savePpapFai(version: string, expected: number, request: string, input: FaiDraft) {
  return record.parse(await rpc('ppap_fai_enregistrer', {
    p_version: z.guid().parse(version), p_revision: revision.parse(expected),
    p_demande: z.uuid().parse(request), p_donnees: draft.parse(input),
  }))
}
