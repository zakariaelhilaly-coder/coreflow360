import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import type { Json } from '@/types/database.types'

export const requirementDecision = z.enum(['soumettre', 'conserver', 'non_applicable'])
export type RequirementDecision = z.infer<typeof requirementDecision>
const category = z.number().int().min(1).max(18)
const level = z.number().int().min(1).max(5)
const requirement = z.object({
  numero: category,
  decision: requirementDecision,
  justification: z.string().max(4000).nullable(),
  attendu: z.string().max(1000).nullable(),
})
const requirements = requirement.array().length(18).refine(rows => new Set(rows.map(row => row.numero)).size === 18)
export const profilePublication = z.object({
  project: z.guid(),
  level,
  contract: z.string().trim().min(1).max(160),
  requirements: requirements.refine(rows => rows.every(row => row.decision !== 'non_applicable' || row.justification?.trim())),
  base: z.guid().optional(),
})
const profile = z.object({
  id: z.guid(),
  projet_id: z.guid(),
  client: z.string(),
  niveau: level,
  version: z.number().int().positive(),
  contrat: z.string(),
  publie_le: z.iso.datetime({ offset: true }),
  exigences: requirements,
})
const profileList = z.object({ profils: profile.array(), peut_publier: z.boolean() })
const completeness = z.object({
  profil: profile,
  complet: z.boolean(),
  attendus: z.number().int().min(0).max(18),
  satisfaits: z.number().int().min(0).max(18),
  elements: z.object({ numero: category, decision: requirementDecision, satisfaite: z.boolean() }).array().length(18),
})
export type PpapProfile = z.infer<typeof profile>
export type PpapProfileList = z.infer<typeof profileList>
export type PpapCompleteness = z.infer<typeof completeness>
const linkedProof = z.object({
  element_id: z.guid(),
  version_document_id: z.guid(),
  etat: z.enum(['valide', 'invalide', 'invisible', 'obsolete', 'plan_en_attente']),
})
const proofCandidate = z.object({
  id: z.guid(), numero: z.number().int().positive(), libelle: z.string(), type: z.string(),
  statut: z.enum(['approuve', 'publie']),
})
export type PpapLinkedProof = z.infer<typeof linkedProof>
export type PpapProofCandidate = z.infer<typeof proofCandidate>

type ProfileRpc = {
  ppap_profils: { p_projet: string; p_niveau: number }
  ppap_publier_profil: { p_projet: string; p_niveau: number; p_contrat: string; p_exigences: Json; p_base?: string }
  ppap_associer_profil: { p_version: string; p_profil: string }
  ppap_completude: { p_version: string }
  ppap_etat_preuves: { p_version: string }
  ppap_preuves_disponibles: { p_element: string; p_filtre: string; p_offset: number }
  ppap_modifier_preuve: { p_element: string; p_preuve: string; p_ajouter: boolean; p_demande: string }
  ppap_responsable_candidats: { p_dossier: string }
  ppap_responsable_modifier: { p_dossier: string; p_responsable: string | null; p_motif: string }
  ppap_mandats_catalogue: { p_site: string }
  ppap_habilitation_responsable_modifier: {
    p_dossier: string; p_chef: string | null; p_processus: string | null; p_profil: string | null
    p_type_plan: string | null; p_exigence_client: string | null; p_motif: string
  }
  ppap_mandat_client_modifier: { p_partage: string; p_actif: boolean; p_motif: string }
  ppap_psw_pdf_lire: { p_version: string }
  ppap_psw_pdf_deposer: { p_version: string; p_pdf: string }
  ppap_psw_pdf_verifier: { p_version: string; p_sha256: string; p_attestation: string }
  ppap_client_dossier: { p_partage: string }
  ppap_client_decider: {
    p_partage: string; p_decision: string; p_motif: string | null; p_conditions: string | null
    p_actions: string | null; p_echeance: string | null; p_quantite: number | null
  }
  ppap_psw_lire: { p_version: string }
  ppap_psw_enregistrer: { p_version: string; p_revision: number; p_donnees: Json }
  ppap_psw_soumettre: { p_version: string; p_revision: number }
  ppap_psw_decider: { p_version: string; p_etape: string; p_decision: string; p_motif?: string }
  ppap_psw_reviser: { p_version: string }
  ppap_fai_lire: { p_version: string }
  ppap_fai_enregistrer: { p_version: string; p_revision: number; p_demande: string; p_donnees: Json }
  ppap_partages_lire: { p_version: string }
  ppap_partage_preparer: { p_version: string; p_destinataire: string; p_expiration: string; p_choix: Json; p_demande: string }
  ppap_partage_revoquer: { p_partage: string; p_motif: string }
  ppap_plan7_lire: { p_version: string; p_document?: string; p_production?: string }
  ppap_plan7_associer: { p_version: string; p_document: string; p_production: string; p_attendue: string }
}

export async function rpc<Name extends keyof ProfileRpc>(name: Name, args: ProfileRpc[Name]) {
  if (!supabase) throw new Error('unconfigured')
  const client = supabase as unknown as {
    rpc: (name: Name, args: ProfileRpc[Name]) => PromiseLike<{ data: unknown; error: unknown }>
  }
  const { data, error } = await client.rpc(name, args)
  if (error) throw error
  return data
}

export async function loadPpapProfiles(project: string, submissionLevel: number) {
  const data = await rpc('ppap_profils', {
    p_projet: z.guid().parse(project), p_niveau: level.parse(submissionLevel),
  })
  return profileList.parse(data)
}

export async function publishPpapProfile(input: z.input<typeof profilePublication>) {
  const { project, level: submissionLevel, contract, requirements: rows, base } = profilePublication.parse(input)
  const data = await rpc('ppap_publier_profil', {
    p_projet: project, p_niveau: submissionLevel, p_contrat: contract, p_exigences: rows, p_base: base,
  })
  return profile.parse(data)
}

export async function loadPpapCompleteness(version: string) {
  const data = await rpc('ppap_completude', { p_version: z.guid().parse(version) })
  return completeness.nullable().parse(data)
}

export async function applyPpapProfile(version: string, profileId: string) {
  await rpc('ppap_associer_profil', {
    p_version: z.guid().parse(version), p_profil: z.guid().parse(profileId),
  })
}

export async function loadPpapProofStates(version: string) {
  return linkedProof.array().parse(await rpc('ppap_etat_preuves', { p_version: z.guid().parse(version) }))
}

export async function searchPpapProofs(element: string, filter: string, offset: number) {
  return proofCandidate.array().max(26).parse(await rpc('ppap_preuves_disponibles', {
    p_element: z.guid().parse(element), p_filtre: z.string().trim().max(160).parse(filter),
    p_offset: z.number().int().min(0).parse(offset),
  }))
}

export async function changePpapProof(element: string, proof: string, add: boolean, request: string) {
  return completeness.parse(await rpc('ppap_modifier_preuve', {
    p_element: z.guid().parse(element), p_preuve: z.guid().parse(proof), p_ajouter: add,
    p_demande: z.uuid().parse(request),
  }))
}
