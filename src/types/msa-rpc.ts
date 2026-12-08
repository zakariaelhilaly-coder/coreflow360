import type { Json } from './database.types'

type Rpc<Args, Returns = Json> = { Args: Args; Returns: Returns }
type Context = { p_site: string; p_projet: string | null }

// Candidat M06.2. Les types générés du socle restent ceux des migrations actives.
export type MsaRpc = {
  msa_lire: Rpc<Context>
  msa_instrument: Rpc<{ p_site: string; p_input: Json; p_instrument?: string }, string>
  msa_reserver_certificat: Rpc<{ p_site: string; p_instrument: string }>
  msa_enregistrer_etalonnage: Rpc<{ p_id: string; p_effet: string; p_echeance: string; p_decision: string }, string>
  msa_creer: Rpc<Context & { p_input: Json }, string>
  msa_action: Rpc<{ p_etude: string; p_etag: number; p_action: string; p_input?: Json }, number>
  msa_reviser: Rpc<{ p_etude: string; p_effet: string; p_echeance: string | null; p_motif: string }, string>
}
