import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { AccessContext } from '@/services/permissions/access'
import type { AdministrationDatabase } from '@/types/administration.types'
import type { Json } from '@/types/database.types'
import type { PpapApproval, PpapData, PpapDossier, PpapDocumentRow, PpapElementRow, PpapProductRow, PpapProjectRow, PpapProof, PpapProofRow, PpapVersionRow } from './ppap-types'

const projectSchema = z.object({ id: z.guid(), entreprise_id: z.guid(), site_id: z.guid(), produit_id: z.guid(), client: z.string(), statut: z.string(), peut_creer: z.boolean().optional() })
const productSchema = z.object({ id: z.guid(), reference: z.string(), designation: z.string() })
const documentSchema = z.object({ id: z.guid(), projet_id: z.guid(), type: z.string(), libelle: z.string() })
const versionSchema = z.object({ id: z.guid(), document_id: z.guid(), projet_id: z.guid(), numero: z.number().int(), statut: z.string(), fichier: z.string().nullable() })
const dossierSchema = z.object({ id: z.guid(), projet_id: z.guid(), document_id: z.guid(), niveau: z.number().int().min(1).max(5), statut: z.string() })
const elementSchema = z.object({ id: z.guid(), version_id: z.guid(), projet_id: z.guid(), numero: z.number().int().min(1).max(18), applicabilite: z.boolean(), statut: z.string() })
const versionColumns = 'id,document_id,projet_id,numero,statut,fichier'
const proofSchema = z.object({ element_id: z.guid(), version_document_id: z.guid(), projet_id: z.guid() })
const approvalSchema = z.object({
  id: z.guid(), etape: z.enum(['verification', 'approbation']), decision: z.enum(['accepte', 'refuse']),
  date_decision: z.iso.datetime({ offset: true }),
})
const creationInput = z.object({
  projectId: z.guid(), requestId: z.uuid(), reference: z.string().trim().min(1).max(160),
  level: z.number().int().min(1).max(5), reason: z.string().trim().max(4000),
})
const creationResult = z.object({ dossier: z.guid(), version: z.guid() })
type PpapDatabase = {
  public: Omit<AdministrationDatabase['public'], 'Functions'> & {
    Functions: AdministrationDatabase['public']['Functions'] & {
      ppap_projets: { Args: { p_entreprise: string; p_site: string; p_projet?: string }; Returns: PpapProjectRow[] }
      ppap_creer: { Args: { p_projet: string; p_demande: string; p_reference: string; p_niveau: number; p_motif: string }; Returns: Json }
    }
  }
}

function getClient() {
  if (!supabase) throw new Error('unconfigured')
  return supabase as unknown as SupabaseClient<PpapDatabase>
}

function throwIfError(result: { error: { message: string } | null }) {
  if (result.error) throw result.error
}

export async function loadPPAP(context: AccessContext): Promise<PpapData> {
  const db = getClient()
  const scoped = await db.rpc('ppap_projets', {
    p_entreprise: context.entreprise_id, p_site: context.site_id, p_projet: context.projet_id ?? undefined,
  })
  const creationUnavailable = scoped.error?.code === 'PGRST202'
  let projectResult = scoped
  if (creationUnavailable) {
    const query = db.from('projet').select('id,entreprise_id,site_id,produit_id,client,statut')
      .eq('entreprise_id', context.entreprise_id).eq('site_id', context.site_id)
    if (context.projet_id) query.eq('id', context.projet_id)
    projectResult = await query.order('client')
  }
  throwIfError(projectResult)
  const projects = projectSchema.array().parse(projectResult.data ?? [])
  const unavailable = creationUnavailable ? ['creation'] : []

  if (!projects.length) return { dossiers: [], projects, products: [], unavailable: [...unavailable, 'project_scope'] }

  const projectIds = projects.map(project => project.id)
  const productIds = [...new Set(projects.map(project => project.produit_id))]
  const dossierResult = await db.from('dossier_ppap').select('id,projet_id,document_id,niveau,statut').in('projet_id', projectIds)
  throwIfError(dossierResult)
  const dossiers = dossierSchema.array().parse(dossierResult.data ?? [])
  const dossierDocumentIds = [...new Set(dossiers.map(dossier => dossier.document_id))]
  const [documentResult, productResult] = await Promise.all([
    dossierDocumentIds.length
      ? db.from('document').select('id,projet_id,type,libelle').in('id', dossierDocumentIds)
      : Promise.resolve({ data: [], error: null }),
    db.from('produit').select('id,reference,designation').eq('entreprise_id', context.entreprise_id).in('id', productIds).order('reference'),
  ])
  throwIfError(documentResult)
  const documents = documentSchema.array().parse(documentResult.data ?? []) as PpapDocumentRow[]
  const products = productResult.error ? [] : productSchema.array().parse(productResult.data ?? []) as PpapProductRow[]
  const documentsById = new Map(documents.map(document => [document.id, document]))
  const projectsById = new Map(projects.map(project => [project.id, project]))
  const productsById = new Map(products.map(product => [product.id, product]))

  const versionResult = dossierDocumentIds.length
    ? await db.from('version_document').select(versionColumns).in('document_id', dossierDocumentIds)
    : { data: [], error: null }
  throwIfError(versionResult)
  const versions = versionSchema.array().parse(versionResult.data ?? []) as PpapVersionRow[]
  const versionIds = versions.map(version => version.id)
  const elementResult = versionIds.length
    ? await db.from('element_ppap').select('id,version_id,projet_id,numero,applicabilite,statut').in('version_id', versionIds)
    : { data: [], error: null }
  throwIfError(elementResult)
  const elements = elementSchema.array().parse(elementResult.data ?? []) as PpapElementRow[]
  const elementIds = elements.map(element => element.id)
  const proofResult = elementIds.length
    ? await db.from('preuve_ppap').select('element_id,version_document_id,projet_id').in('element_id', elementIds)
    : { data: [], error: null }
  throwIfError(proofResult)
  const proofs = proofSchema.array().parse(proofResult.data ?? []) as PpapProofRow[]
  const linkedVersionIds = [...new Set(proofs.map(proof => proof.version_document_id))]
  const linkedVersionsResult = linkedVersionIds.length
    ? await db.from('version_document').select(versionColumns).in('id', linkedVersionIds)
    : { data: [], error: null }
  const linkedVersions = linkedVersionsResult.error ? [] : versionSchema.array().parse(linkedVersionsResult.data ?? []) as PpapVersionRow[]
  const linkedDocumentIds = [...new Set(linkedVersions.map(version => version.document_id))]
  const linkedDocumentsResult = linkedDocumentIds.length
    ? await db.from('document').select('id,projet_id,type,libelle').in('id', linkedDocumentIds)
    : { data: [], error: null }
  const linkedDocuments = linkedDocumentsResult.error ? [] : documentSchema.array().parse(linkedDocumentsResult.data ?? []) as PpapDocumentRow[]
  const linkedDocumentsById = new Map(linkedDocuments.map(document => [document.id, document]))
  const linkedVersionsById = new Map(linkedVersions.map(version => [version.id, version]))
  const proofsByElement = new Map<string, PpapProof[]>()
  for (const proof of proofs) {
    const version = linkedVersionsById.get(proof.version_document_id)
    const document = version ? linkedDocumentsById.get(version.document_id) : undefined
    // Keep only metadata in the same project scope; never surface storage paths or signed URLs.
    const scopedProof: PpapProof = {
      ...proof,
      version: version?.projet_id === proof.projet_id ? version : null,
      document: version?.projet_id === proof.projet_id && document?.projet_id === proof.projet_id ? document : null,
    }
    proofsByElement.set(proof.element_id, [...(proofsByElement.get(proof.element_id) ?? []), scopedProof])
  }

  const versionsByDocument = new Map<string, PpapVersionRow[]>()
  for (const version of versions) versionsByDocument.set(version.document_id, [...(versionsByDocument.get(version.document_id) ?? []), version])
  const elementsByVersion = new Map<string, PpapElementRow[]>()
  for (const element of elements) elementsByVersion.set(element.version_id, [...(elementsByVersion.get(element.version_id) ?? []), element])
  const dossiersWithRelations: PpapDossier[] = dossiers.map(dossier => {
    const versionsForDocument = versionsByDocument.get(dossier.document_id) ?? []
    const attachedElements = versionsForDocument.flatMap(version => elementsByVersion.get(version.id) ?? [])
    return {
      ...dossier,
      project: projectsById.get(dossier.projet_id) ?? null,
      product: productsById.get(projectsById.get(dossier.projet_id)?.produit_id ?? '') ?? null,
      document: documentsById.get(dossier.document_id) ?? null,
      versions: versionsForDocument.map(version => ({
        ...version,
        proofsCount: attachedElements.filter(element => element.version_id === version.id)
          .reduce((count, element) => count + (proofsByElement.get(element.id)?.length ?? 0), 0),
      })).sort((left, right) => left.numero - right.numero),
      elements: attachedElements.map(element => ({ ...element, proofs: proofsByElement.get(element.id) ?? [] }))
        .sort((left, right) => left.version_id.localeCompare(right.version_id) || left.numero - right.numero),
      // No current-version FK exists. Multiple versions are presented without selecting one.
      versionIsAmbiguous: versionsForDocument.length > 1,
    }
  })
  return {
    dossiers: dossiersWithRelations,
    projects,
    products,
    unavailable: [
      ...unavailable,
      ...(products.length < productIds.length ? ['products'] : []),
      ...(documents.length < dossiers.length ? ['documents'] : []),
      ...(linkedVersionsResult.error || linkedDocumentsResult.error ? ['proof_documents'] : []),
    ],
  }
}

export async function createPPAP(input: z.input<typeof creationInput>) {
  const request = creationInput.parse(input)
  const { data, error } = await getClient().rpc('ppap_creer', {
    p_projet: request.projectId, p_demande: request.requestId, p_reference: request.reference,
    p_niveau: request.level, p_motif: request.reason,
  })
  if (error) throw error
  return creationResult.parse(data)
}

/** The approbation RLS policy inherits the exact document version's read scope. */
export async function loadPPAPApprovals(versionId: string): Promise<PpapApproval[]> {
  const { data, error } = await getClient().from('approbation')
    .select('id,etape,decision,date_decision').eq('version_id', z.guid().parse(versionId))
    .order('date_decision', { ascending: false }).order('id')
  if (error) throw error
  return approvalSchema.array().parse(data)
}

/** Uses the authenticated Edge Function, which checks the caller's current RLS-scoped document access. */
export async function downloadPPAPProof(versionId: string): Promise<Blob> {
  if (!z.guid().safeParse(versionId).success) throw new Error('invalid_reference')
  const { data, error } = await getClient().functions.invoke('telecharger-document', {
    body: { categorie: 'version', id: versionId },
  })
  if (error) throw error
  if (!(data instanceof Blob)) throw new Error('invalid_document_response')
  return data
}
