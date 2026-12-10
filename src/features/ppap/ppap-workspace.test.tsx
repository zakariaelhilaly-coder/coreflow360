import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import '@/i18n'
import type { AccessContext } from '@/services/permissions/access'
import type { PpapData, PpapDossier } from './ppap-types'
import type { PpapProfile } from './ppap-profile-service'
import type { Psw } from './ppap-psw-service'
import type { FaiRecord } from './ppap-fai-service'
import type { PpapDelivery } from './ppap-delivery-service'
import { PPAPWorkspace } from './ppap-workspace'
import { afterEach } from 'vitest'

const { loadPPAP, loadPPAPApprovals, downloadPPAPProof, createPPAP } = vi.hoisted(() => ({
  loadPPAP: vi.fn(), loadPPAPApprovals: vi.fn(), downloadPPAPProof: vi.fn(), createPPAP: vi.fn(),
}))
vi.mock('@/features/ppap/ppap-service', () => ({ loadPPAP, loadPPAPApprovals, downloadPPAPProof, createPPAP }))

const profileApi = vi.hoisted(() => ({
  rpc: vi.fn(),
  loadPpapProfiles: vi.fn(), loadPpapCompleteness: vi.fn(), publishPpapProfile: vi.fn(),
  applyPpapProfile: vi.fn(),
  loadPpapProofStates: vi.fn(), searchPpapProofs: vi.fn(), changePpapProof: vi.fn(),
}))
vi.mock('./ppap-profile-service', async importOriginal => ({
  ...await importOriginal<typeof import('./ppap-profile-service')>(),
  ...profileApi,
}))
const pswApi = vi.hoisted(() => ({
  loadPsw: vi.fn(), savePsw: vi.fn(), submitPsw: vi.fn(), decidePsw: vi.fn(), revisePsw: vi.fn(),
}))
vi.mock('./ppap-psw-service', async importOriginal => ({
  ...await importOriginal<typeof import('./ppap-psw-service')>(),
  ...pswApi,
}))
const faiApi = vi.hoisted(() => ({ loadPpapFai: vi.fn(), savePpapFai: vi.fn() }))
vi.mock('./ppap-fai-service', () => faiApi)
const deliveryApi = vi.hoisted(() => ({
  loadPpapDelivery: vi.fn(), preparePpapDelivery: vi.fn(), revokePpapDelivery: vi.fn(),
}))
vi.mock('./ppap-delivery-service', () => deliveryApi)

const projectId = '11111111-1111-4111-8111-111111111111'
const productId = '22222222-2222-4222-8222-222222222222'
const documentId = '33333333-3333-4333-8333-333333333333'
const versionId = '44444444-4444-4444-8444-444444444444'
const companyId = '55555555-5555-4555-8555-555555555555'
const siteId = '66666666-6666-4666-8666-666666666666'

function dossier(id: string, label: string, status: string, level: number, proofsCount: number, versionCount = 1): PpapDossier {
  const versions = Array.from({ length: versionCount }, (_, index) => ({
    id: index ? `${versionId.slice(0, -1)}${index}` : versionId,
    document_id: documentId, projet_id: projectId, numero: index + 1,
    statut: index === 0 ? status : 'brouillon', instantane: null, fichier: null, proofsCount: 0,
  }))
  const elements = Array.from({ length: 18 }, (_, index) => ({
    id: `77777777-7777-4777-8777-${String(index + 1).padStart(12, '0')}`,
    version_id: versions[0]!.id, projet_id: projectId, numero: index + 1, applicabilite: index !== 12,
    statut: index < proofsCount ? 'preuve_liee' : 'a_fournir', proofs: index < proofsCount ? [{
      element_id: `77777777-7777-4777-8777-${String(index + 1).padStart(12, '0')}`, version_document_id: versionId, projet_id: projectId,
      version: { id: versionId, document_id: documentId, projet_id: projectId, numero: 2, statut: 'approuve', instantane: null, fichier: null },
      document: { id: documentId, projet_id: projectId, type: 'qualite', libelle: `Preuve-EDR-P${index + 1}-R02` },
    }] : [],
    justification: index === 12 ? 'Pièce non visible dans ce scénario.' : null,
  }))
  return {
    id, projet_id: projectId, document_id: documentId, niveau: level, statut: status,
    project: { id: projectId, entreprise_id: companyId, site_id: siteId, produit_id: productId, client: 'Atlas Motors', statut: 'actif' },
    product: { id: productId, reference: 'EDR-42', designation: 'Réducteur électrique e-Drive' },
    document: { id: documentId, projet_id: projectId, type: 'ppap', libelle: label },
    versions, elements, versionIsAmbiguous: versionCount > 1,
  }
}

const one = dossier('dossier-one', 'PPAP EDR-42', 'approuve', 3, 9)
const two = { ...dossier('dossier-two', 'PPAP HAP-08', 'brouillon', 1, 0, 2), project: { ...dossier('dossier-two', 'PPAP HAP-08', 'brouillon', 1, 0, 2).project!, client: 'Aster Lubrifiants' }, product: { ...dossier('dossier-two', 'PPAP HAP-08', 'brouillon', 1, 0, 2).product!, reference: 'HAP-08', designation: 'Pompe à huile haute pression' } }
const fixture: PpapData = {
  dossiers: [one, two], projects: [one.project!], products: [one.product!], unavailable: [], previewOnly: true,
  customerRequirements: [
    { client: 'Atlas Motors', version: 'Atlas PPAP 2026.1', effectiveDate: '2026-01-15', level: 3, elementNumber: 1, required: true, document: 'Plan de définition révision C', previewOnly: true },
    { client: 'Atlas Motors', version: 'Atlas PPAP 2026.1', effectiveDate: '2026-01-15', level: 3, elementNumber: 13, required: false, document: 'Exemption aspect client', previewOnly: true },
  ],
}
const context: AccessContext = {
  entreprise_id: companyId, entreprise: 'Atlas', site_id: siteId, site: 'Kénitra', projet_id: null,
  projet: null, droits: ['ppap:R', 'ppap:C'],
}
const projectProfile: PpapProfile = {
  id: '88888888-8888-4888-8888-888888888888', projet_id: projectId, client: 'Atlas Motors', niveau: 3,
  version: 1, contrat: 'CSR-3', publie_le: '2026-12-10T09:00:00Z',
  exigences: Array.from({ length: 18 }, (_, index) => ({
    numero: index + 1,
    decision: index === 0 ? 'soumettre' : index === 5 ? 'conserver' : 'non_applicable',
    justification: index === 0 || index === 5 ? null : 'Exemption contractuelle',
    attendu: index === 0 ? 'Document R03' : null,
  })),
}
const persistedPsw: Psw = {
  version: versionId, statut: 'approuve', revision: 1, courante: true, peut_modifier: true, peut_decider: false,
  identification: {
    reference: 'Dossier PPAP réel', piece: 'R-030', designation: 'Produit de recette', client: 'Atlas Motors',
    niveau: 3, dossier: 'abababab-abab-4bab-8bab-abababababab', numero: 1,
  },
  donnees: {
    fournisseur: 'Fournisseur A', site: 'Site A', motif: 'Soumission initiale', resultats: 'Rapport R3',
    ecarts: 'Aucun écart déclaré', declaration: 'Déclaration sans signature', revision_piece: 'R3', commentaires: '',
  },
  fige_le: '2026-12-10T09:30:00Z', profil: projectProfile.id,
  preuves: [{ categorie: 6, etat: 'valide', version: projectProfile.id }],
  decisions: [
    { etape: 'verification', decision: 'accepte', acteur: 'Vérificateur A', date: '2026-12-10T10:00:00Z', motif: null },
    { etape: 'approbation', decision: 'accepte', acteur: 'Approbateur B', date: '2026-12-10T10:30:00Z', motif: null },
  ],
}

afterEach(async () => {
  cleanup()
  await (await import('@/i18n')).default.changeLanguage('fr')
})

function open(access = context) {
  return render(<PPAPWorkspace context={access} />)
}

describe('PPAPWorkspace', () => {
  beforeEach(() => {
    loadPPAP.mockReset().mockResolvedValue(fixture)
    loadPPAPApprovals.mockReset().mockResolvedValue([])
    downloadPPAPProof.mockReset()
    createPPAP.mockReset()
    profileApi.loadPpapProfiles.mockReset().mockResolvedValue({ profils: [], peut_publier: false })
    profileApi.rpc.mockReset().mockResolvedValue({ etat: 'plan_en_attente' })
    profileApi.loadPpapCompleteness.mockReset().mockResolvedValue(null)
    profileApi.publishPpapProfile.mockReset()
    profileApi.applyPpapProfile.mockReset()
    profileApi.loadPpapProofStates.mockReset().mockResolvedValue([])
    profileApi.searchPpapProofs.mockReset().mockResolvedValue([])
    profileApi.changePpapProof.mockReset()
    pswApi.loadPsw.mockReset().mockResolvedValue(persistedPsw)
    pswApi.savePsw.mockReset()
    pswApi.submitPsw.mockReset()
    pswApi.decidePsw.mockReset()
    pswApi.revisePsw.mockReset()
    faiApi.loadPpapFai.mockReset()
    faiApi.savePpapFai.mockReset()
    deliveryApi.loadPpapDelivery.mockReset()
    deliveryApi.preparePpapDelivery.mockReset()
    deliveryApi.revokePpapDelivery.mockReset()
  })

  it('affiche le dashboard depuis les dossiers réellement chargés', async () => {
    open()
    expect(await screen.findByText('PPAP · Dossier de soumission')).toBeTruthy()
    expect(screen.getByText('Dossiers accessibles')).toBeTruthy()
    expect(screen.getByText('Niveau 5')).toBeTruthy()
    expect(screen.getAllByText('En préparation').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Approuv\u00e9s').length).toBeGreaterThan(0)
    expect(screen.getByText('53%')).toBeTruthy()
  })

  it('recherche avec ou sans accents', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Dossiers PPAP' }))
    expect(screen.queryByText(projectId)).toBeNull()
    expect(screen.getByText(/EDR-42 · Réducteur électrique e-Drive · Atlas Motors/)).toBeTruthy()
    const search = screen.getByPlaceholderText(/Rechercher référence/)
    fireEvent.change(search, { target: { value: 'reducteur' } })
    expect(screen.getByTestId('ppap-results-count').textContent).toContain('1 / 2 dossiers')
    expect(screen.getByText('PPAP EDR-42')).toBeTruthy()
    fireEvent.change(search, { target: { value: 'Réducteur' } })
    expect(screen.getByTestId('ppap-results-count').textContent).toContain('1 / 2 dossiers')
  })

  it('filtre par statut et niveau et compte les résultats', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Dossiers PPAP' }))
    fireEvent.change(screen.getByLabelText('Tous les statuts'), { target: { value: 'approuve' } })
    fireEvent.change(screen.getByLabelText('Tous les niveaux'), { target: { value: '3' } })
    expect(screen.getByText('1 / 2 dossiers')).toBeTruthy()
    expect(screen.getByText('PPAP EDR-42')).toBeTruthy()
  })

  it('ouvre le détail et navigue entre les onglets disponibles et en attente', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Dossiers PPAP' }))
    fireEvent.click(await screen.findByRole('button', { name: /Détail du dossier PPAP EDR-42/ }))
    expect(screen.getByRole('heading', { name: 'PPAP EDR-42' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'PSW' }))
    expect(screen.getByRole('heading', { name: 'Mandat de soumission de pièce (PSW)' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'FAI' }))
    expect(screen.getByRole('heading', { name: 'Formulaire 1 · Identification et responsabilité de la pièce' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Vue d’ensemble' }))
    expect(screen.getAllByText(/ne constitue pas une approbation officielle/).length).toBeGreaterThan(0)
  })

  it('prépare et imprime uniquement un brouillon PSW et maintient les actions serveur désactivées', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    try {
      open()
      fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
      fireEvent.click(screen.getByRole('button', { name: 'PSW' }))
      const psw = within(screen.getByRole('heading', { name: 'Mandat de soumission de pièce (PSW)' }).closest('section')!)
      fireEvent.change(psw.getByLabelText('Révision de conception'), { target: { value: 'Révision D' } })
      for (const label of ['Générer le PSW', 'Soumettre à vérification', 'Signer le PSW', 'Télécharger le PSW']) {
        const button = psw.getByRole('button', { name: label }) as HTMLButtonElement
        expect(button.disabled).toBe(true)
        expect(document.getElementById(button.getAttribute('aria-describedby')!)?.textContent).toBeTruthy()
      }
      expect(psw.getByText(/deux personnes habilitées distinctes/)).toBeTruthy()
      expect(psw.getByText(/Aucune signature PSW traçable/)).toBeTruthy()
      fireEvent.click(psw.getByRole('button', { name: 'Afficher l’aperçu imprimable' }))
      const printable = within(document.querySelector('.ppap-psw-print') as HTMLElement)
      expect(printable.getByText(/Brouillon non officiel/)).toBeTruthy()
      expect(printable.getByText('Révision D')).toBeTruthy()
      expect(printable.getByText(/Les liens documentaires ne déterminent/)).toBeTruthy()
      fireEvent.click(psw.getByRole('button', { name: 'Imprimer le brouillon' }))
      expect(print).toHaveBeenCalledOnce()
      expect(downloadPPAPProof).not.toHaveBeenCalled()
    } finally {
      print.mockRestore()
    }
  })

  it('prépare les trois formulaires FAI avec des lignes locales conservées entre onglets', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: 'FAI' }))
    const fai = within(screen.getByRole('heading', { name: /Préparation de l’inspection/ }).closest('section')!)
    fireEvent.change(fai.getByLabelText('Référence du rapport FAI'), { target: { value: 'FAI-42' } })
    fireEvent.click(fai.getByRole('button', { name: 'Formulaire 2' }))
    const form2 = within(fai.getByRole('group', { name: 'Ligne 1' }))
    fireEvent.change(form2.getByLabelText('Catégorie'), { target: { value: 'ppapFaiMaterial' } })
    fireEvent.click(fai.getByRole('button', { name: 'Formulaire 3' }))
    fireEvent.click(fai.getByRole('button', { name: 'Ajouter une ligne' }))
    const form3 = within(fai.getByRole('group', { name: 'Ligne 2' }))
    fireEvent.change(form3.getByLabelText('Résultat constaté'), { target: { value: '12,01' } })
    fireEvent.change(form3.getByLabelText('Unité'), { target: { value: 'mm' } })
    expect(form3.getByLabelText('Référence du moyen de contrôle')).toBeTruthy()
    expect(form3.getByLabelText('Écarts et références des non-conformités')).toBeTruthy()
    expect(form3.getByLabelText('Références documentaires à vérifier')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'PSW' }))
    fireEvent.click(screen.getByRole('button', { name: 'FAI' }))
    expect(fai.getByDisplayValue('FAI-42')).toBeTruthy()
    expect(form3.getByDisplayValue('12,01')).toBeTruthy()
    fireEvent.click(form3.getByRole('button', { name: /Retirer la ligne/ }))
    expect(fai.queryByDisplayValue('12,01')).toBeNull()
    fireEvent.click(fai.getByRole('button', { name: 'Formulaire 2' }))
    expect((form2.getByLabelText('Catégorie') as HTMLSelectElement).value).toBe('ppapFaiMaterial')
  })

  it('garde la préparation PSW et FAI en lecture seule sans droit de création ou de modification', async () => {
    open({ ...context, droits: ['ppap:R'] })
    fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: 'PSW' }))
    expect((screen.getByRole('textbox', { name: 'Fournisseur' }) as HTMLInputElement).readOnly).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'FAI' }))
    fireEvent.click(screen.getByRole('button', { name: 'Formulaire 3' }))
    expect((screen.getByRole('textbox', { name: 'Résultat constaté' }) as HTMLInputElement).readOnly).toBe(true)
    expect(screen.queryByRole('button', { name: 'Ajouter une ligne' })).toBeNull()
  })

  it('ne reporte pas les saisies ou preuves PSW sur une autre version du dossier', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP HAP-08/ }))
    fireEvent.click(screen.getByRole('button', { name: 'PSW' }))
    const select = screen.getByRole('combobox', { name: 'Choisir une version à consulter' })
    fireEvent.change(select, { target: { value: versionId } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Fournisseur' }), { target: { value: 'Fournisseur v1' } })
    fireEvent.change(select, { target: { value: two.versions[1]!.id } })
    expect((screen.getByRole('textbox', { name: 'Fournisseur' }) as HTMLInputElement).value).toBe('')
    expect(screen.getByText('v2')).toBeTruthy()
  })

  it('consulte les preuves à examiner et prépare un retour client sans transmission ni décision enregistrée', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Soumission client' }))
    expect(screen.getByRole('heading', { name: 'Décision client' })).toBeTruthy()
    expect(screen.getByText(/Aucune décision client n’est accessible/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Transmettre au client' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Enregistrer la décision client' })).toHaveProperty('disabled', true)
    expect(screen.getByText('Preuve-EDR-P1-R02', { exact: false })).toBeTruthy()
    expect(screen.getByText(/liste officielle des pièces à envoyer/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Réserves à consigner'), { target: { value: 'Confirmer avec le client' } })
    fireEvent.click(screen.getByRole('button', { name: 'Vue d’ensemble' }))
    fireEvent.click(screen.getByRole('button', { name: 'Soumission client' }))
    expect(screen.getByDisplayValue('Confirmer avec le client')).toBeTruthy()
    expect(loadPPAPApprovals).not.toHaveBeenCalled()
    expect(downloadPPAPProof).not.toHaveBeenCalled()
  })

  it('lit et distingue les décisions internes de la version explicitement consultée', async () => {
    loadPPAPApprovals.mockResolvedValueOnce([
      { id: 'review', etape: 'verification', decision: 'accepte', date_decision: '2026-12-01T12:00:00Z' },
    ])
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP HAP-08/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Historique et versions' }))
    expect(screen.getByText(/Sélectionnez une version pour consulter ses décisions/)).toBeTruthy()
    expect(loadPPAPApprovals).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Consulter la version 1' }))
    expect(await screen.findByText('Acceptée')).toBeTruthy()
    expect(loadPPAPApprovals).toHaveBeenCalledWith(versionId)
    fireEvent.click(screen.getByRole('button', { name: 'Consulter la version 2' }))
    expect(await screen.findByText(/Aucune décision interne visible/)).toBeTruthy()
    expect(screen.queryByText('Acceptée')).toBeNull()
    expect(loadPPAPApprovals).toHaveBeenLastCalledWith(two.versions[1]!.id)
  })

  it('signale un échec de lecture historique et permet la reprise', async () => {
    loadPPAPApprovals.mockRejectedValueOnce(new Error('failed'))
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Historique et versions' }))
    expect((await screen.findByRole('alert')).textContent).toContain('La lecture des décisions internes a échoué.')
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText(/Aucune décision interne visible/)).toBeTruthy()
  })

  it('ne sélectionne pas arbitrairement la version courante si plusieurs existent', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Dossiers PPAP' }))
    fireEvent.click(screen.getByRole('button', { name: /Détail du dossier PPAP HAP-08/ }))
    expect(screen.getByText(/Plusieurs versions existent/)).toBeTruthy()
    expect(screen.getByLabelText('Choisir une version à consulter')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Choisir une version à consulter'), { target: { value: versionId } })
    fireEvent.click(screen.getByRole('button', { name: '18 éléments' }))
    expect(screen.getAllByText('Aucune preuve liée').length).toBeGreaterThan(0)
  })

  it('affiche le catalogue métier et filtre les 18 éléments par source, statut et applicabilité', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Dossiers PPAP' }))
    fireEvent.click(screen.getByRole('button', { name: /Détail du dossier PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: '18 éléments' }))
    expect(screen.getByRole('heading', { name: 'Dossier de conception' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'PSW' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'PSW' }).closest('.ppap-element-card')?.textContent).toContain('Applicable')
    expect(screen.getByText(/Pièce non visible dans ce scénario\./)).toBeTruthy()
    expect(screen.getAllByText(/Preuve-EDR-P/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getAllByText(/Preuve-EDR-P/)[0]!)
    expect(screen.getAllByText('qualite').length).toBeGreaterThan(0)
    fireEvent.change(screen.getByLabelText('Module source'), { target: { value: 'amdec' } })
    expect(screen.getByText('2 / 18 éléments')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Module source'), { target: { value: 'all' } })
    fireEvent.change(screen.getByLabelText('Statut documentaire'), { target: { value: 'non_applicable' } })
    fireEvent.change(screen.getByLabelText('Applicabilité'), { target: { value: 'false' } })
    expect(screen.getByText('1 / 18 éléments')).toBeTruthy()
  })

  it('distingue preuve invalide, version invisible et élément sans enregistrement', async () => {
    const elements = one.elements.slice(0, 17).map((element, index) => {
      if (index === 0) return { ...element, statut: 'preuve_invalide' }
      if (index === 1) return { ...element, proofs: element.proofs.map(proof => ({ ...proof, version: null, document: null })) }
      return element
    })
    loadPPAP.mockResolvedValue({ ...fixture, dossiers: [{ ...one, elements }] })
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
    expect(screen.queryByText(/\d+%/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '18 éléments' }))
    expect(screen.getByRole('heading', { name: 'Dossier de conception' }).closest('article')?.textContent).toContain('Preuve invalide')
    expect(screen.getByRole('heading', { name: 'Modifications techniques approuvées' }).closest('article')?.textContent).toContain('Preuve à vérifier')
    expect(screen.getByRole('heading', { name: 'PSW' }).closest('article')?.textContent).toContain('Élément non renseigné ou non visible')
    expect(screen.getByText('18 / 18 éléments')).toBeTruthy()
  })

  it('ne charge aucun exemple client hors prévisualisation', async () => {
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined })
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Niveaux et exigences' }))
    expect(screen.queryByText(/Atlas PPAP 2026\.1/)).toBeNull()
  })

  it('présente les cinq niveaux sans règle universelle et balise les exemples réservés à la prévisualisation', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Dossiers PPAP' }))
    fireEvent.click(screen.getByRole('button', { name: /Détail du dossier PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Niveaux et exigences' }))
    expect(screen.getAllByText(/Niveau [1-5]/).length).toBeGreaterThanOrEqual(5)
    expect(screen.getByText(/EXEMPLE FICTIF DE PRÉVISUALISATION/)).toBeTruthy()
    expect(screen.getByText(/Atlas PPAP 2026\.1/)).toBeTruthy()
    expect(screen.getByText(/Repères généraux à titre indicatif/)).toBeTruthy()
  })

  it('traduit les intitulés et statuts PPAP en anglais', async () => {
    const i18n = (await import('@/i18n')).default
    await i18n.changeLanguage('en')
    open()
    expect(await screen.findByText('PPAP · Submission dossier')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'PPAP dossiers' }))
    fireEvent.click(screen.getByRole('button', { name: /Dossier details PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: '18 elements' }))
    expect(screen.getByRole('heading', { name: 'Design records' })).toBeTruthy()
    expect(screen.getAllByText('Proof linked').length).toBeGreaterThan(0)
  })

  it('indique les données manquantes sans inventer de version ni de date', async () => {
    loadPPAP.mockResolvedValue({ ...fixture, dossiers: [{ ...two, versions: [], elements: [] }] })
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Dossiers PPAP' }))
    fireEvent.click(screen.getByRole('button', { name: /Détail du dossier PPAP HAP-08/ }))
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
    expect(screen.getByText('Aucune version documentaire visible.')).toBeTruthy()
  })

  it('affiche un état erreur avec une action de reprise', async () => {
    loadPPAP.mockRejectedValueOnce(new Error('failed'))
    open()
    expect(await screen.findByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    await waitFor(() => expect(loadPPAP).toHaveBeenCalledTimes(2))
  })

  it('garde la création désactivée et ne confond pas couverture et approbation', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: /Préparer un dossier/ }))
    expect(screen.getByRole('button', { name: 'Création désactivée' }).hasAttribute('disabled')).toBe(true)
    fireEvent.change(screen.getByLabelText('Projet APQP'), { target: { value: projectId } })
    fireEvent.change(screen.getByLabelText('Référence (libellé du document)'), { target: { value: 'PPAP-TEST' } })
    fireEvent.change(screen.getByLabelText('Niveau de soumission'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Vérifier les champs' }))
    expect(screen.getByText(/Vérification locale uniquement : aucun dossier n’a été créé/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    fireEvent.click(screen.getByRole('button', { name: 'Dossiers PPAP' }))
    fireEvent.click(screen.getByRole('button', { name: /Détail du dossier PPAP EDR-42/ }))
    expect(screen.getAllByText('Approuv\u00e9').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/ne constitue pas une approbation officielle/).length).toBeGreaterThan(0)
  })

  it.each(['fr', 'en'])('ouvre le brouillon créé et conserve les exigences en attente (%s)', async (language) => {
    const { default: i18n } = await import('@/i18n')
    await i18n.changeLanguage(language)
    const draft = dossier('dossier-cree', 'PPAP-TEST', 'brouillon', 3, 0)
    draft.elements = draft.elements.map(element => ({ ...element, applicabilite: true, statut: 'applicabilite_a_definir' }))
    const initial = { ...fixture, previewOnly: undefined, projects: [{ ...one.project!, peut_creer: true }] }
    loadPPAP.mockResolvedValueOnce(initial).mockResolvedValue({ ...initial, dossiers: [draft] })
    createPPAP.mockResolvedValue({ dossier: draft.id, version: draft.versions[0]!.id })

    open()
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('ppapCreate') }))
    fireEvent.change(screen.getByLabelText(i18n.t('ppapProject')), { target: { value: projectId } })
    fireEvent.change(screen.getByLabelText(i18n.t('ppapReferenceForm')), { target: { value: 'PPAP-TEST' } })
    fireEvent.change(screen.getByLabelText(i18n.t('ppapLevel')), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapCreateDraft') }))

    expect(await screen.findByText(i18n.t('ppapCreated'))).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'PPAP-TEST' })).toBeTruthy()
    expect(loadPPAP).toHaveBeenCalledTimes(2)
    expect(createPPAP).toHaveBeenCalledTimes(1)
  })

  it('réutilise la demande après une réponse de création non confirmée', async () => {
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined, projects: [{ ...one.project!, peut_creer: true }] })
    createPPAP.mockRejectedValue(new Error('connection lost'))
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Préparer un dossier' }))
    fireEvent.change(screen.getByLabelText('Projet APQP'), { target: { value: projectId } })
    fireEvent.change(screen.getByLabelText('Référence (libellé du document)'), { target: { value: 'PPAP-TEST' } })
    fireEvent.change(screen.getByLabelText('Niveau de soumission'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Créer le brouillon' }))
    expect(await screen.findByText(/La création n’a pas pu être confirmée/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Créer le brouillon' }))
    await waitFor(() => expect(createPPAP).toHaveBeenCalledTimes(2))
    expect(createPPAP.mock.calls[1]).toEqual(createPPAP.mock.calls[0])
  })

  it('prépare une nouvelle version contractuelle à partir des 18 décisions existantes', async () => {
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined })
    profileApi.loadPpapProfiles.mockResolvedValue({ profils: [projectProfile], peut_publier: true })
    profileApi.publishPpapProfile.mockResolvedValue({ ...projectProfile, id: 'v2', version: 2, contrat: 'CSR-R04' })
    open({ ...context, droits: ['ppap:R', 'ppap:U'] })
    fireEvent.click(await screen.findByRole('button', { name: 'Profils client' }))
    fireEvent.change(screen.getByLabelText('Projet APQP'), { target: { value: projectId } })
    fireEvent.change(screen.getByLabelText('Niveau de soumission'), { target: { value: '3' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Préparer une nouvelle version' }))
    expect(screen.getAllByLabelText('Applicabilité')).toHaveLength(18)
    expect(screen.getAllByLabelText('Justification')).toHaveLength(16)
    fireEvent.change(screen.getByLabelText('Référence du contrat client'), { target: { value: 'CSR-R04' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publier le profil' }))
    expect(await screen.findByText('v2 · CSR-R04', { selector: 'strong' })).toBeTruthy()
    expect(profileApi.publishPpapProfile).toHaveBeenCalledWith({
      project: projectId, level: 3, contract: 'CSR-R04', requirements: projectProfile.exigences, base: projectProfile.id,
    })
    fireEvent.change(screen.getByLabelText('Version du profil'), { target: { value: projectProfile.id } })
    expect(screen.getByText('v1 · CSR-3', { selector: 'strong' })).toBeTruthy()
  })

  it.each(['fr', 'en'])('associe le profil exact et affiche la complétude renvoyée par le serveur (%s)', async (language) => {
    const { default: i18n } = await import('@/i18n')
    await i18n.changeLanguage(language)
    const draft = dossier('m063', 'PPAP-TEST', 'brouillon', 3, 0)
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined, dossiers: [draft] })
    profileApi.loadPpapProfiles.mockResolvedValue({ profils: [projectProfile], peut_publier: true })
    profileApi.loadPpapCompleteness.mockResolvedValueOnce(null).mockResolvedValue({
      profil: projectProfile, complet: false, attendus: 2, satisfaits: 1,
      elements: projectProfile.exigences.map(row => ({ ...row, satisfaite: row.numero !== 1 })),
    })
    profileApi.applyPpapProfile.mockResolvedValue(undefined)
    open({ ...context, droits: ['ppap:R', 'ppap:U'] })
    fireEvent.click(await screen.findByRole('button', { name: /PPAP-TEST/ }))
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapRequirements') }))
    fireEvent.change(await screen.findByLabelText(i18n.t('ppapProfileVersion')), { target: { value: projectProfile.id } })
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapProfileApply') }))
    expect(await screen.findByText(i18n.t('ppapProfileMissing'), { exact: false })).toBeTruthy()
    expect(screen.getByText(i18n.t('ppapProfileCompleteness', { satisfied: 1, total: 2 }), { exact: false })).toBeTruthy()
    expect(screen.getByText(i18n.t('ppapProfileIncomplete'), { exact: false })).toBeTruthy()
    expect(screen.getByRole('button', { name: i18n.t('ppapPswOpen') })).toBeTruthy()
    expect(profileApi.applyPpapProfile).toHaveBeenCalledWith(versionId, projectProfile.id)
  })

  it.each(['fr', 'en'])('recherche, associe une version précise et réutilise la demande après une réponse incertaine (%s)', async (language) => {
    const { default: i18n } = await import('@/i18n')
    await i18n.changeLanguage(language)
    const draft = dossier('m063b', 'PPAP-TEST', 'brouillon', 3, 0)
    draft.elements[0] = { ...draft.elements[0]!, statut: 'profil_soumettre' }
    draft.elements[6] = { ...draft.elements[6]!, statut: 'profil_soumettre' }
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined, dossiers: [draft] })
    const candidate = { id: '99999999-9999-4999-8999-999999999999', numero: 2, libelle: 'Document contractuel', type: 'apqp', statut: 'approuve' }
    profileApi.searchPpapProofs.mockResolvedValue([candidate])
    profileApi.changePpapProof.mockRejectedValueOnce(new Error('connection lost')).mockResolvedValue({
      profil: projectProfile, satisfaits: 1, attendus: 2,
    })
    open({ ...context, droits: ['ppap:R', 'ppap:U'] })
    fireEvent.click(await screen.findByRole('button', { name: /PPAP-TEST/ }))
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapElements') }))
    expect(await screen.findByText(i18n.t('ppapPlan7_plan_en_attente'))).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapProofManage') }))
    fireEvent.change(screen.getByLabelText(i18n.t('ppapProofSearch')), { target: { value: 'contrat' } })
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapProofSearchAction') }))
    expect(await screen.findByText(/Document contractuel · v2/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapProofAdd') }))
    expect(await screen.findByText(i18n.t('ppapProofActionError'))).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapProofAdd') }))
    expect(await screen.findByText(i18n.t('ppapProfileCompleteness', { satisfied: 1, total: 2 }))).toBeTruthy()
    expect(profileApi.searchPpapProofs).toHaveBeenCalledWith(draft.elements[0]!.id, 'contrat', 0)
    expect(profileApi.changePpapProof.mock.calls[0]).toEqual([draft.elements[0]!.id, candidate.id, true, expect.any(String)])
    expect(profileApi.changePpapProof.mock.calls[1]).toEqual(profileApi.changePpapProof.mock.calls[0])
  })

  it.each(['fr', 'en'])('confirme la version Plan exacte avec sa date et son décalage (%s)', async language => {
    const { default: i18n } = await import('@/i18n')
    await i18n.changeLanguage(language)
    const draft = dossier('plan7', 'PPAP-PLAN', 'brouillon', 3, 0)
    draft.elements[6] = { ...draft.elements[6]!, statut: 'profil_soumettre' }
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined, dossiers: [draft] })
    const document = '77777777-7777-4777-8777-777777777777'
    const published = '88888888-8888-4888-8888-888888888888'
    const options = [{ id: document, libelle: 'Plan A' }]
    profileApi.rpc.mockImplementation(async (rpcName, args) => {
      if (rpcName === 'ppap_plan7_associer') return null
      if (args.p_production) return { etat: 'valide', options, modifiable: true, version_id: published, date_effet: '2026-12-10T11:00:00+00:00' }
      return { etat: 'selection_absente', options, modifiable: true }
    })
    open({ ...context, droits: ['ppap:R', 'ppap:U'] })
    fireEvent.click(await screen.findByRole('button', { name: /PPAP-PLAN/ }))
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapElements') }))
    fireEvent.change(await screen.findByLabelText(i18n.t('ppapPlan7Document')), { target: { value: document } })
    fireEvent.change(screen.getByLabelText(i18n.t('ppapPlan7Production')), { target: { value: '2026-12-10T12:00' } })
    fireEvent.change(screen.getByLabelText(i18n.t('ppapPlan7Offset')), { target: { value: '+01:00' } })
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapPlan7Check') }))
    expect(await screen.findByText(published)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapPlan7Attach') }))
    expect(profileApi.rpc).toHaveBeenCalledWith('ppap_plan7_associer', {
      p_version: versionId, p_document: document, p_production: '2026-12-10T12:00+01:00', p_attendue: published,
    })
  })

  it.each(['mandate', 'source', 'permission'])('retire les options périmées de l’élément 7 (%s)', async denial => {
    const { default: i18n } = await import('@/i18n')
    const draft = dossier('plan7', 'PPAP-PLAN', 'brouillon', 3, 0)
    draft.elements[6] = { ...draft.elements[6]!, statut: 'profil_soumettre' }
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined, dossiers: [draft] })
    const document = '77777777-7777-4777-8777-777777777777'
    const options = [{ id: document, libelle: 'Plan A' }]
    profileApi.rpc.mockImplementation(async (_rpcName, args) => {
      if (!args.p_production) return { etat: 'selection_absente', options, modifiable: true }
      if (denial === 'permission') throw { code: '42501' }
      if (denial === 'source') return { etat: 'source_invisible', options: [], modifiable: true }
      return { etat: 'mandat_absent', options, modifiable: false }
    })
    open({ ...context, droits: ['ppap:R', 'ppap:U'] })
    fireEvent.click(await screen.findByRole('button', { name: /PPAP-PLAN/ }))
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapElements') }))
    fireEvent.change(await screen.findByLabelText(i18n.t('ppapPlan7Document')), { target: { value: document } })
    fireEvent.change(screen.getByLabelText(i18n.t('ppapPlan7Production')), { target: { value: '2026-12-10T12:00' } })
    fireEvent.change(screen.getByLabelText(i18n.t('ppapPlan7Offset')), { target: { value: '+01:00' } })
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapPlan7Check') }))
    await waitFor(() => expect(screen.queryByRole('option', { name: 'Plan A' })).toBeNull())
    const attach = screen.queryByRole('button', { name: i18n.t('ppapPlan7Attach') })
    if (denial === 'source') expect(attach?.hasAttribute('disabled')).toBe(true)
    else expect(attach).toBeNull()
  })

  it('masque les métadonnées d’une preuve invisible dans un dossier soumis', async () => {
    const submitted = dossier('m063b-submitted', 'PPAP soumis', 'verification', 3, 1)
    submitted.elements[0] = { ...submitted.elements[0]!, statut: 'profil_soumettre' }
    const evidence = submitted.elements[0]!.proofs[0]!
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined, dossiers: [submitted] })
    profileApi.loadPpapProofStates.mockResolvedValue([{
      element_id: submitted.elements[0]!.id, version_document_id: evidence.version_document_id, etat: 'invisible',
    }])
    open({ ...context, droits: ['ppap:R', 'ppap:U'] })
    fireEvent.click(await screen.findByRole('button', { name: /PPAP soumis/ }))
    fireEvent.click(screen.getByRole('button', { name: '18 éléments' }))
    await waitFor(() => expect(screen.getAllByText('Preuve liée hors de vos droits de lecture').length).toBeGreaterThan(0))
    expect(screen.queryByText(evidence.document!.libelle)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Gérer les preuves' })).toBeNull()
  })

  it.each(['fr', 'en'])('imprime le PSW enregistré avec le statut interne et ses références, sans le présenter comme signé (%s)', async language => {
    const { default: i18n } = await import('@/i18n')
    await i18n.changeLanguage(language)
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined })
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    try {
      open()
      fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
      fireEvent.click(screen.getByRole('button', { name: 'PSW' }))
      expect(await screen.findByText(i18n.t('ppapPswUnsigned'))).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapPswPreview') }))
      const paper = document.querySelector('.ppap-psw-print')
      expect(paper?.textContent).toContain(i18n.t('ppapPswUnsigned'))
      expect(paper?.textContent).toContain(i18n.t('ppapPswInternallyApproved'))
      expect(paper?.textContent).toContain(versionId)
      expect(paper?.textContent).toContain('Approbateur B')
      expect(paper?.textContent).toContain(projectProfile.id)
      fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapPswPrintUnsigned') }))
      expect(print).toHaveBeenCalledOnce()
      expect(pswApi.decidePsw).not.toHaveBeenCalled()
    } finally {
      print.mockRestore()
    }
  })

  it('transmet la révision exacte au serveur et affiche son refus si les preuves sont incomplètes', async () => {
    const draft = dossier('m064-draft', 'PPAP PSW TEST', 'brouillon', 3, 0)
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined, dossiers: [draft] })
    pswApi.loadPsw.mockResolvedValue({ ...persistedPsw, statut: 'brouillon', fige_le: null, profil: null, preuves: [], decisions: [] })
    pswApi.submitPsw.mockRejectedValue({ message: 'ppap_requirements_incomplete', code: '23514' })
    open({ ...context, droits: ['ppap:R', 'ppap:U'] })
    fireEvent.click(await screen.findByRole('button', { name: /PPAP PSW TEST/ }))
    fireEvent.click(screen.getByRole('button', { name: 'PSW' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Soumettre à vérification' }))
    expect(await screen.findByText(/Soumission bloquée/)).toBeTruthy()
    expect(pswApi.submitPsw).toHaveBeenCalledWith(versionId, 1)
  })

  it.each(['fr','en'])('recharge, corrige et imprime les trois formulaires FAI de la version exacte (%s)', async language => {
    const { default: i18n } = await import('@/i18n')
    await i18n.changeLanguage(language)
    const draftDossier = dossier('fai-local', 'PPAP FAI', 'brouillon', 3, 0)
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined, dossiers: [draftDossier] })
    const savedFai: FaiRecord = {
      version: versionId, numero: 1, statut: 'brouillon', revision: 1, editable: true,
      identification: { reference: 'PPAP FAI', piece: 'P-1', designation: 'Pièce FAI', client: 'Atlas Motors', dossier: projectId },
      donnees: {
        form1: { ppapFaiReport: 'FAI-42', ppapSupplier: 'Atelier', ppapFaiResponsibility: 'Contrôle A' },
        form2: [{ id: projectId, values: { category: 'ppapFaiMaterial', ppapFaiItem: 'Matière contrôlée' }, preuve: versionId }],
        form3: [{ id: documentId, values: { ppapFaiCharacteristic: 'Diamètre', ppapFaiSpecification: 'DP-02' } }],
      },
    }
    faiApi.loadPpapFai.mockResolvedValue(savedFai)
    faiApi.savePpapFai.mockImplementation(async (_, __, ___, donnees) => ({ ...savedFai, revision: 2, donnees }))
    const print = vi.spyOn(window,'print').mockImplementation(() => undefined)
    try {
      open()
      fireEvent.click(await screen.findByRole('button', { name: /PPAP FAI/ }))
      fireEvent.click(screen.getByRole('button', { name: 'FAI' }))
      expect(await screen.findByDisplayValue('FAI-42')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapFaiFormNumber', { number: 3 }) }))
      fireEvent.change(screen.getByLabelText(i18n.t('ppapFaiCharacteristic')), { target: { value: 'Diamètre confirmé' } })
      fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapFaiSave') }))
      expect(await screen.findByText(i18n.t('ppapFaiSaved'))).toBeTruthy()
      expect(faiApi.savePpapFai).toHaveBeenCalledWith(versionId, 1, expect.any(String), expect.objectContaining({
        form3: [{ id: documentId, values: { ppapFaiCharacteristic: 'Diamètre confirmé', ppapFaiSpecification: 'DP-02' } }],
      }))
      fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapPswPreview') }))
      const printable = document.querySelector('.ppap-psw-print')
      for (const expected of ['FAI-42', 'Matière contrôlée', 'Diamètre confirmé', versionId, i18n.t('ppapFaiProvisional')])
        expect(printable?.textContent).toContain(expected)
      fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapPswPrintUnsigned') }))
      expect(print).toHaveBeenCalledOnce()
    } finally {
      print.mockRestore()
    }
  })

  it.each(['fr','en'])('prépare une version exacte sans transmission et masque les preuves invisibles (%s)', async language => {
    const { default: i18n } = await import('@/i18n')
    await i18n.changeLanguage(language)
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined })
    const proof = { categorie: 6, version: projectId, libelle: 'Rapport documentaire', numero: 2 }
    const initial: PpapDelivery = {
      preparable: true, peut_modifier: true, blocages: ['signature_publication','mandat_client'],
      destinataires: [{ id: siteId, nom: 'Interlocuteur A' }], candidats: [proof], partages: [], decisions: [],
    }
    deliveryApi.loadPpapDelivery.mockResolvedValueOnce(initial).mockResolvedValue({
      ...initial, partages: [{
        id: documentId, version: versionId, destinataire: 'Interlocuteur A', destinataire_actif: true,
        expiration: '2099-01-10T09:00:00Z', cree_le: '2026-12-10T09:00:00Z', revoque_le: null, motif: null,
        etat: 'preparation', manifeste: [{ ...proof, visible: true }, { categorie: 8, visible: false }],
      }],
    })
    deliveryApi.preparePpapDelivery.mockResolvedValue(documentId)
    deliveryApi.revokePpapDelivery.mockResolvedValue(undefined)
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapCustomerSubmission') }))
    expect(await screen.findByText(i18n.t('ppapSharePublicationBlocked'))).toBeTruthy()
    fireEvent.change(await screen.findByLabelText(i18n.t('ppapShareRecipient')), { target: { value: siteId } })
    fireEvent.change(screen.getByLabelText(i18n.t('ppapShareExpiration')), { target: { value: '2099-01-10T09:00' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /Rapport documentaire/ }))
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapShareSave') }))
    expect(await screen.findByText(i18n.t('ppapShareSaved'))).toBeTruthy()
    expect(await screen.findByText(new RegExp(projectId))).toBeTruthy()
    expect(screen.getByText(new RegExp(i18n.t('ppapProofHidden')))).toBeTruthy()
    expect(deliveryApi.preparePpapDelivery).toHaveBeenCalledWith(expect.objectContaining({
      version: versionId, recipient: siteId, proofs: [{ categorie: 6, version: projectId }], request: expect.any(String),
    }))
    expect(screen.queryByRole('button', { name: i18n.t('ppapDeliverySend') })).toBeNull()
    expect(screen.queryByRole('button', { name: i18n.t('ppapDeliveryRecordDecision') })).toBeNull()
    fireEvent.change(screen.getByLabelText(i18n.t('ppapShareRevocationReason', { recipient:'Interlocuteur A' })),
      { target: { value: 'Annulation de recette' } })
    fireEvent.click(screen.getByRole('button', { name: i18n.t('ppapShareRevoke') }))
    expect(await screen.findByText(i18n.t('ppapShareRevocationSaved'))).toBeTruthy()
    expect(deliveryApi.revokePpapDelivery).toHaveBeenCalledWith(documentId, 'Annulation de recette')
  })

  it('affiche une erreur de lecture, puis le blocage et une trace client de consultation simulée', async () => {
    loadPPAP.mockResolvedValue({ ...fixture, previewOnly: undefined })
    deliveryApi.loadPpapDelivery.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({
      preparable: false, peut_modifier: false, blocages: ['signature_publication','mandat_client'],
      destinataires: [], candidats: [], partages: [], decisions: [{
        id: projectId, partage: documentId, version: versionId, acteur: 'Représentant de recette',
        date: '2026-12-10T10:00:00Z', decision: 'Décision de fixture', motif: 'Trace de consultation', preuve: null,
      }],
    })
    open()
    fireEvent.click(await screen.findByRole('button', { name: /PPAP EDR-42/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Soumission client' }))
    expect(await screen.findByText(/Impossible de consulter la préparation/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText('Décision de fixture')).toBeTruthy()
    expect(screen.getByText(/La préparation requiert la version courante/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Enregistrer la préparation' })).toBeNull()
  })

  it('applique les permissions frontend et ne charge pas les données sans lecture PPAP', async () => {
    open({ ...context, droits: ['apqp:R'] })
    expect(await screen.findByText(/ne permet pas de consulter le PPAP/)).toBeTruthy()
    expect(loadPPAP).not.toHaveBeenCalled()
  })
})
