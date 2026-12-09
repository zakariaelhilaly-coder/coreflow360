import type { Json } from './database.types'

export type MsaFunctions = {
  msa_reserver_certificat: { Args: { p_site:string; p_instrument:string }; Returns:Json }
  msa_enregistrer_etalonnage: {
    Args: { p_id:string; p_effet:string; p_echeance:string; p_decision:string }; Returns:string
  }
  msa_statut_instrument: { Args: { p_instrument:string; p_statut:string; p_motif:string }; Returns:undefined }
  msa_registre: { Args: { p_site:string; p_projet:string|null }; Returns:Json }
  msa_creer_instrument: {
    Args: { p_site: string; p_code: string; p_type: string; p_fabricant: string; p_unite: string;
      p_resolution: number | null; p_min: number | null; p_max: number | null }
    Returns: string
  }
  msa_creer_etude: {
    Args: { p_projet:string; p_instrument:string; p_revision:string; p_titre:string; p_methode:string;
      p_mesure:string; p_domaine:string; p_tolerance:number|null }
    Returns:string
  }
  msa_sauver_mesure: {
    Args: { p_etude:string; p_revision:number; p_piece:string; p_operateur:string; p_essai:number;
      p_valeur:number|null; p_resultat:string|null; p_reference:string|null; p_motif:string|null }
    Returns:number
  }
  msa_importer_mesures: { Args: { p_etude:string; p_revision:number; p_mesures:Json }; Returns:number }
  msa_workflow: {
    Args: { p_etude:string; p_revision:number; p_action:string; p_decision?:string; p_restrictions?:string;
      p_echeance?:string; p_critere?:Json }
    Returns:undefined
  }
  msa_qualification: {
    Args: { p_instrument: string; p_projet: string; p_revision: string; p_methode: string; p_domaine: string; p_date: string }
    Returns: Json
  }
}
