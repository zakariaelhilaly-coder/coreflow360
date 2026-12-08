import type { MsaFunctions } from './msa.types'
import type { Database } from './database.types'

type Functions = Database['public']['Functions']
type ModifyAssignment = Functions['admin_modifier_affectation']

// Le générateur déclare un UUID non nullable, alors que la RPC accepte NULL pour le site entier.
export type AdministrationDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Functions'> & {
    Functions: MsaFunctions & Omit<Functions, 'admin_modifier_affectation'> & {
      admin_modifier_affectation: Omit<ModifyAssignment, 'Args'> & {
        Args: Omit<ModifyAssignment['Args'], 'p_projet'> & { p_projet: string | null }
      }
    }
  }
}
