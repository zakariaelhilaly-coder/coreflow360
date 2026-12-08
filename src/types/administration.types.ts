import type { Database } from './database.types'
import type { MsaRpc } from './msa-rpc'

type Functions = Database['public']['Functions']
type ModifyAssignment = Functions['admin_modifier_affectation']

// Le générateur déclare un UUID non nullable, alors que la RPC accepte NULL pour le site entier.
export type AdministrationDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Functions'> & {
    Functions: Omit<Functions, 'admin_modifier_affectation'> & MsaRpc & {
      admin_modifier_affectation: Omit<ModifyAssignment, 'Args'> & {
        Args: Omit<ModifyAssignment['Args'], 'p_projet'> & { p_projet: string | null }
      }
    }
  }
}
