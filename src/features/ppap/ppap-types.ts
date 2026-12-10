import type { Database } from '@/types/database.types'

type Tables = Database['public']['Tables']

export type PpapProjectRow = Pick<Tables['projet']['Row'], 'id' | 'entreprise_id' | 'site_id' | 'produit_id' | 'client' | 'statut'> & { peut_creer?: boolean }
export type PpapProductRow = Pick<Tables['produit']['Row'], 'id' | 'reference' | 'designation'>
export type PpapDocumentRow = Pick<Tables['document']['Row'], 'id' | 'projet_id' | 'type' | 'libelle'>
export type PpapVersionRow = Pick<Tables['version_document']['Row'], 'id' | 'document_id' | 'projet_id' | 'numero' | 'statut' | 'fichier'>
export type PpapDossierRow = Pick<Tables['dossier_ppap']['Row'], 'id' | 'projet_id' | 'document_id' | 'niveau' | 'statut'>
export type PpapElementRow = Pick<Tables['element_ppap']['Row'], 'id' | 'version_id' | 'projet_id' | 'numero' | 'applicabilite' | 'statut'>
export type PpapProofRow = Pick<Tables['preuve_ppap']['Row'], 'element_id' | 'version_document_id' | 'projet_id'>
export type PpapProof = PpapProofRow & { version?: PpapVersionRow | null; document?: PpapDocumentRow | null }

export type PpapVersion = PpapVersionRow & { proofsCount: number }
export type PpapApproval = {
  id: string
  etape: 'verification' | 'approbation'
  decision: 'accepte' | 'refuse'
  date_decision: string
}
export type PpapElement = PpapElementRow & { proofs: PpapProof[]; justification?: string | null }
export type PpapCustomerRequirement = {
  client: string
  version: string
  effectiveDate: string
  level: number
  elementNumber: number
  required: boolean
  document: string
  previewOnly: true
}
export type PpapDossier = PpapDossierRow & {
  project: PpapProjectRow | null
  product: PpapProductRow | null
  document: PpapDocumentRow | null
  versions: PpapVersion[]
  elements: PpapElement[]
  versionIsAmbiguous: boolean
}

export type PpapData = {
  dossiers: PpapDossier[]
  projects: PpapProjectRow[]
  products: PpapProductRow[]
  unavailable: string[]
  /** Read-only client examples are supplied only by the isolated preview fixture. */
  customerRequirements?: PpapCustomerRequirement[]
  /** True only for the local, non-production fixture adapter. */
  previewOnly?: true
}

export type PpapTab = 'overview' | 'elements' | 'requirements' | 'psw' | 'fai' | 'customer' | 'history'
export type PpapCreationDraft = {
  projet_id: string
  reference: string
  niveau: number | ''
  motif: string
}

export const ppapTabKeys: PpapTab[] = ['overview', 'elements', 'requirements', 'psw', 'fai', 'customer', 'history']

export function getPpapEvidenceStatus(element?: PpapElement) {
  if (!element) return 'unknown'
  if (element.statut === 'applicabilite_a_definir') return 'applicabilite_a_definir'
  if (!element.applicabilite) return 'non_applicable'
  if (element.statut === 'preuve_invalide' || element.statut === 'invalide') return 'preuve_invalide'
  if (!element.proofs.length) return 'a_fournir'
  return element.proofs.some(proof => proof.version?.statut === 'approuve' || proof.version?.statut === 'publie')
    ? 'preuve_liee'
    : 'preuve_a_verifier'
}
