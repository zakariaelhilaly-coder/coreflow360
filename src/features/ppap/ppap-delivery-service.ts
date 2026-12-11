import { z } from 'zod'
import { rpc } from './ppap-profile-service'

const category = z.number().int().min(1).max(18)
const id = z.guid()
const date = z.iso.datetime({ offset: true })
const selection = z.object({ categorie: category, version: id })
const candidate = selection.extend({ libelle: z.string(), numero: z.number().int().positive() })
const manifest = z.discriminatedUnion('visible', [
  candidate.extend({ visible: z.literal(true) }),
  z.object({ categorie: category, visible: z.literal(false) }),
])
const preparation = z.object({
  id, version: id, destinataire: z.string(), destinataire_actif: z.boolean(),
  expiration: date, cree_le: date, revoque_le: date.nullable(), motif: z.string().nullable(),
  etat: z.enum(['preparation','expire','revoque']),
  manifeste: manifest.array(),
})
const decision = z.object({
  id, partage: id, version: id, acteur: z.string(), date,
  decision: z.string(), motif: z.string().nullable(), preuve: id.nullable(),
  conditions: z.string().nullish(), actions: z.string().nullish(), echeance: date.nullish(), quantite: z.number().int().nullish(),
})
const overview = z.object({
  preparable: z.boolean(), peut_modifier: z.boolean(),
  blocages: z.enum(['signature_publication','mandat_client']).array(),
  destinataires: z.object({ id, nom: z.string() }).array(),
  candidats: candidate.array(), partages: preparation.array(), decisions: decision.array(),
})
export type PpapDelivery = z.infer<typeof overview>
export type PpapPreparation = z.infer<typeof preparation>

export async function loadPpapDelivery(version: string) {
  return overview.parse(await rpc('ppap_partages_lire', { p_version: id.parse(version) }))
}

export async function preparePpapDelivery(input: {
  version: string; recipient: string; expires: string; proofs: z.infer<typeof selection>[]; request: string
}) {
  return id.parse(await rpc('ppap_partage_preparer', {
    p_version: id.parse(input.version), p_destinataire: id.parse(input.recipient), p_expiration: date.parse(input.expires),
    p_choix: selection.array().min(1).max(500).parse(input.proofs), p_demande: z.uuid().parse(input.request),
  }))
}

export async function revokePpapDelivery(preparationId: string, reason: string) {
  await rpc('ppap_partage_revoquer', { p_partage: id.parse(preparationId), p_motif: z.string().trim().min(1).max(1000).parse(reason) })
}
