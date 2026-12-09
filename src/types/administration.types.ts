import type { MsaFunctions } from './msa.types'
import type { Database } from './database.types'

type Functions = Database['public']['Functions']
type ModifyAssignment = Functions['admin_modifier_affectation']

// Le générateur déclare un UUID non nullable, alors que la RPC accepte NULL pour le site entier.
export type AdministrationDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Functions'> & {
    Functions: MsaFunctions & Omit<Functions, 'admin_modifier_affectation'> & {
      plan_surveillance_lire: {
        Args: { p_projet: string; p_pfmea?: string }
        Returns: unknown
      }
      spc_atelier: {
        Args: { p_projet: string; p_configuration: string | null }
        Returns: unknown
      }
      mobile_preparer_spc: {
        Args: { p_projet: string; p_configuration: string; p_ligne: string; p_ordre: string }
        Returns: unknown
      }
      qualite_contexte_spc: {
        Args: { p_entreprise: string; p_site: string; p_projet: string; p_configuration: string; p_ligne: string; p_date: string }
        Returns: { plan: string; domain: string; revision: string }
      }
      admin_modifier_affectation: Omit<ModifyAssignment, 'Args'> & {
        Args: Omit<ModifyAssignment['Args'], 'p_projet'> & { p_projet: string | null }
      }
    }
  }
}
