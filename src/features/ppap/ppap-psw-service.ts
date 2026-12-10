import { z } from 'zod'
import { rpc } from './ppap-profile-service'

const text = z.string().trim().min(1).max(4000)
const shortText = z.string().trim().min(1).max(160)
export const pswFields = z.object({
  fournisseur: shortText, site: shortText, motif: text, resultats: text, ecarts: text, declaration: text,
  revision_piece: z.string().max(160), commentaires: z.string().max(4000),
})
const decision = z.enum(['accepte', 'refuse'])
const step = z.enum(['verification', 'approbation'])
const revisionNumber = z.number().int().nonnegative()
const psw = z.object({
  version: z.guid(),
  statut: z.enum(['brouillon', 'verification', 'approuve', 'publie']),
  revision: revisionNumber,
  identification: z.object({
    reference: z.string(), piece: z.string(), designation: z.string(), client: z.string(),
    niveau: z.number().int().min(1).max(5), dossier: z.guid(), numero: z.number().int().positive(),
  }).nullable(),
  donnees: pswFields.nullable(),
  fige_le: z.iso.datetime({ offset: true }).nullable(),
  profil: z.guid().nullable(),
  preuves: z.object({
    categorie: z.number().int().min(1).max(18), version: z.guid().optional(),
    libelle: z.string().optional(), numero: z.number().int().positive().optional(),
    etat: z.enum(['valide', 'invalide', 'obsolete', 'invisible', 'plan_en_attente']),
  }).array(),
  decisions: z.object({
    etape: step, decision, acteur: z.string(), date: z.iso.datetime({ offset: true }), motif: z.string().nullable(),
  }).array(),
  courante: z.boolean(),
  peut_modifier: z.boolean(),
  peut_decider: z.boolean(),
})

export type PswFields = z.infer<typeof pswFields>
export type Psw = z.infer<typeof psw>
export type PswStep = z.infer<typeof step>
export type PswDecision = z.infer<typeof decision>

export async function loadPsw(version: string) {
  return psw.parse(await rpc('ppap_psw_lire', { p_version: z.guid().parse(version) }))
}

export async function savePsw(version: string, revision: number, input: PswFields) {
  return psw.parse(await rpc('ppap_psw_enregistrer', {
    p_version: z.guid().parse(version), p_revision: revisionNumber.parse(revision), p_donnees: pswFields.parse(input),
  }))
}

export async function submitPsw(version: string, revision: number) {
  return psw.parse(await rpc('ppap_psw_soumettre', {
    p_version: z.guid().parse(version), p_revision: revisionNumber.parse(revision),
  }))
}

export async function decidePsw(version: string, phase: PswStep, outcome: PswDecision, reason: string) {
  return psw.parse(await rpc('ppap_psw_decider', {
    p_version: z.guid().parse(version), p_etape: step.parse(phase), p_decision: decision.parse(outcome),
    p_motif: z.string().trim().max(4000).parse(reason),
  }))
}

export async function revisePsw(version: string) {
  return z.guid().parse(await rpc('ppap_psw_reviser', { p_version: z.guid().parse(version) }))
}
