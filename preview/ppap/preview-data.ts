import type { AccessContext } from '@/services/permissions/access'
import type { PpapData, PpapDossier } from '@/features/ppap/ppap-types'

const companyId = 'a1000000-0000-4000-8000-000000000001'
const siteId = 'a2000000-0000-4000-8000-000000000001'
const productDrive = 'a3000000-0000-4000-8000-000000000001'
const productPump = 'a3000000-0000-4000-8000-000000000002'
const projectDrive = 'a4000000-0000-4000-8000-000000000001'
const projectPump = 'a4000000-0000-4000-8000-000000000002'

export const ppapPreviewContext: AccessContext = {
  entreprise_id: companyId, entreprise: 'Atlas Mobility · Jeu fictif', site_id: siteId, site: 'Kénitra · Preview',
  projet_id: null, projet: null, droits: ['ppap:R', 'ppap:C'],
}

const projectRows = [
  { id: projectDrive, entreprise_id: companyId, site_id: siteId, produit_id: productDrive, client: 'Atlas Motors', statut: 'actif' },
  { id: projectPump, entreprise_id: companyId, site_id: siteId, produit_id: productPump, client: 'Aster Lubricants', statut: 'actif' },
]
const productRows = [
  { id: productDrive, reference: 'EDR-42', designation: 'Réducteur électrique e-Drive' },
  { id: productPump, reference: 'HAP-08', designation: 'Pompe à huile haute pression' },
]

function makeDossier(index: number, projectIndex: number, level: number, status: string, proofCount: number, versionCount = 1): PpapDossier {
  const project = projectRows[projectIndex]!
  const product = productRows[projectIndex]!
  const dossierId = `b1000000-0000-4000-8000-${String(index).padStart(12, '0')}`
  const documentId = `b2000000-0000-4000-8000-${String(index).padStart(12, '0')}`
  const versions = Array.from({ length: versionCount }, (_, versionIndex) => ({
    id: `b3000000-0000-4000-8000-${String(index * 10 + versionIndex + 1).padStart(12, '0')}`,
    document_id: documentId, projet_id: project.id, numero: versionIndex + 1,
    statut: versionIndex === 0 ? status : 'brouillon', instantane: null, fichier: null, proofsCount: 0,
  }))
  const elements = versions.flatMap(version => Array.from({ length: 18 }, (_, elementIndex) => {
    const elementId = `b4000000-0000-4000-8000-${String(index * 1000 + version.numero * 100 + elementIndex + 1).padStart(12, '0')}`
    // Demo scenario: no customer appearance approval is required for the
    // internal, non-visible component; the PSW (element 18) remains applicable.
    const applicable = elementIndex !== 12
    const hasProof = applicable && elementIndex < proofCount
    return {
      id: elementId, version_id: version.id, projet_id: project.id, numero: elementIndex + 1,
      applicabilite: applicable, statut: hasProof ? 'preuve_liee' : applicable ? 'a_fournir' : 'non_applicable',
      justification: !applicable ? 'Pièce interne non visible ; aucune finition d’aspect client demandée dans ce scénario fictif.' : null,
      proofs: hasProof ? (() => {
        const proofVersionId = `b5000000-0000-4000-8000-${String(index * 1000 + elementIndex + 1).padStart(12, '0')}`
        const proofDocumentId = `b6000000-0000-4000-8000-${String(index * 1000 + elementIndex + 1).padStart(12, '0')}`
        return [{
          element_id: elementId, version_document_id: proofVersionId, projet_id: project.id,
          version: { id: proofVersionId, document_id: proofDocumentId, projet_id: project.id, numero: 1, statut: 'approuve', instantane: null, fichier: null },
          document: { id: proofDocumentId, projet_id: project.id, type: 'qualite', libelle: `${product.reference}-P${elementIndex + 1}-R01` },
        }]
      })() : [],
    }
  }))
  return {
    id: dossierId, projet_id: project.id, document_id: documentId, niveau: level, statut: status,
    project, product, document: { id: documentId, projet_id: project.id, type: 'ppap', libelle: `PPAP-${product.reference}-L${level}-${String(index).padStart(2, '0')}` },
    versions: versions.map(version => ({ ...version, proofsCount: elements.filter(element => element.version_id === version.id).reduce((count, element) => count + element.proofs.length, 0) })),
    elements, versionIsAmbiguous: versionCount > 1,
  }
}

export const ppapPreviewData: PpapData = {
  projects: projectRows,
  products: productRows,
  dossiers: [
    makeDossier(1, 0, 3, 'brouillon', 7),
    makeDossier(2, 0, 4, 'verification', 14, 2),
    makeDossier(3, 1, 2, 'approuve', 17),
    makeDossier(4, 1, 3, 'publie', 17),
    makeDossier(5, 0, 1, 'brouillon', 2),
  ],
  unavailable: [],
  previewOnly: true,
  customerRequirements: [
    { client: 'Atlas Motors', version: 'Atlas PPAP 2026.1', effectiveDate: '2026-01-15', level: 3, elementNumber: 1, required: true, document: 'Plan de définition pièce révision C', previewOnly: true },
    { client: 'Atlas Motors', version: 'Atlas PPAP 2026.1', effectiveDate: '2026-01-15', level: 3, elementNumber: 4, required: true, document: 'DFMEA approuvée — révision B', previewOnly: true },
    { client: 'Atlas Motors', version: 'Atlas PPAP 2026.1', effectiveDate: '2026-01-15', level: 3, elementNumber: 6, required: true, document: 'PFMEA approuvée — révision D', previewOnly: true },
    { client: 'Atlas Motors', version: 'Atlas PPAP 2026.1', effectiveDate: '2026-01-15', level: 3, elementNumber: 7, required: true, document: 'Plan de surveillance publié — révision C', previewOnly: true },
    { client: 'Atlas Motors', version: 'Atlas PPAP 2026.1', effectiveDate: '2026-01-15', level: 3, elementNumber: 13, required: false, document: 'Rapport d’aspect : exemption client documentée', previewOnly: true },
    { client: 'Atlas Motors', version: 'Atlas PPAP 2026.1', effectiveDate: '2026-01-15', level: 3, elementNumber: 18, required: true, document: 'PSW préparé pour revue (non signé)', previewOnly: true },
  ],
}
