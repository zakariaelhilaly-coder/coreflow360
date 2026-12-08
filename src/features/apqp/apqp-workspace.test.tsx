import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import i18n from 'i18next'
import '@/i18n'
import type { AccessContext } from '@/services/permissions/access'
import type { APQPData } from './apqp-service'
import { APQPWorkspace } from './apqp-workspace'

const service = vi.hoisted(() => ({ load: vi.fn() }))

vi.mock('@/features/apqp/apqp-service', () => ({ loadAPQP: service.load }))

const projectId = '10000000-0000-4000-8000-000000000001'
const phaseId = '20000000-0000-4000-8000-000000000001'
const characteristicId = '30000000-0000-4000-8000-000000000001'
const context: AccessContext = {
  entreprise_id: '40000000-0000-4000-8000-000000000001', entreprise: 'Atlas test',
  site_id: '50000000-0000-4000-8000-000000000001', site: 'Site test',
  projet_id: null, projet: null, droits: ['apqp:R', 'apqp:C', 'apqp:U', 'apqp:V'],
}

const fixture: APQPData = {
  projects: [{
    id: projectId, entreprise_id: context.entreprise_id, site_id: context.site_id,
    produit_id: '60000000-0000-4000-8000-000000000001', client: 'Atlas Motors', statut: 'actif', modele_id: null,
  }, {
    id: '10000000-0000-4000-8000-000000000002', entreprise_id: context.entreprise_id, site_id: context.site_id,
    produit_id: '60000000-0000-4000-8000-000000000002', client: 'Atlas Motors', statut: 'brouillon', modele_id: null,
  }],
  phases: [{ id: phaseId, projet_id: projectId, numero: 1, libelle: 'Planification', responsable_id: null,
    debut: '2026-12-01', echeance: '2027-01-15', statut: 'en_cours' }],
  deliverables: [{ id: '70000000-0000-4000-8000-000000000001', projet_id: projectId, phase_id: phaseId,
    libelle: 'Cahier des charges', responsable_id: null, echeance: '2027-01-10', statut: 'planifie' }],
  milestones: [{ id: '80000000-0000-4000-8000-000000000001', projet_id: projectId, phase_id: phaseId,
    libelle: 'Revue de faisabilité', responsable_id: null, echeance: '2027-01-12', statut: 'termine',
    decision: 'go', checklist: [{ label: 'Exigences revues', completed: true }, { label: 'Ressources confirmées', completed: false }], signature: { signataire: 'Claire Test', date_signature: '2027-01-12', decision: 'go' } }],
  characteristics: [{ id: characteristicId, projet_id: projectId, reference: 'CC-01' }],
  revisions: [{ id: '90000000-0000-4000-8000-000000000001', caracteristique_id: characteristicId,
    projet_id: projectId, numero: 1, designation: 'Diamètre extérieur', categorie: 'CC', symbole_client: '◆',
    nominal: 12, lsl: null, usl: 12.05, unite: 'mm', type: 'variable', critere_attribut: null, statut: 'approuve' }],
  products: [
    { id: '60000000-0000-4000-8000-000000000001', reference: 'EDR-42', designation: 'Réducteur électrique e-Drive' },
    { id: '60000000-0000-4000-8000-000000000002', reference: 'HAP-08', designation: 'Pompe à huile haute pression' },
  ],
  models: [{ id: 'a0000000-0000-4000-8000-000000000001', client: 'AIAG', type: 'APQP', version: 1 }],
  owners: {},
}

function open() { render(<APQPWorkspace context={context} />) }

beforeEach(async () => {
  vi.resetAllMocks()
  service.load.mockResolvedValue(fixture)
  await i18n.changeLanguage('fr')
})
afterEach(cleanup)

test('charge les projets et affiche les indicateurs depuis les lectures', async () => {
  open()
  expect(await screen.findByRole('button', { name: /EDR-42/ })).toBeTruthy()
  expect(screen.getByText('0 sur 1 livrables terminés')).toBeTruthy()
  expect(screen.getByText(/2 \/ 2 projets/)).toBeTruthy()
  expect(service.load).toHaveBeenCalledWith(context)
})

test('recherche par nom, référence et client en ignorant casse et accents, puis filtre les statuts', async () => {
  open()
  await screen.findByRole('button', { name: /EDR-42/ })
  const search = screen.getByPlaceholderText('Rechercher un projet…')
  fireEvent.change(search, { target: { value: 'reducteur' } })
  expect(screen.getByRole('button', { name: /EDR-42/ })).toBeTruthy()
  expect(screen.getByText(/1 \/ 2 projets/)).toBeTruthy()
  fireEvent.change(search, { target: { value: 'edr-42' } })
  expect(screen.getByRole('button', { name: /EDR-42/ })).toBeTruthy()
  fireEvent.change(search, { target: { value: 'ATLAS' } })
  expect(screen.getByText(/2 \/ 2 projets/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Filtrer par statut'), { target: { value: 'brouillon' } })
  expect(screen.getByRole('button', { name: /HAP-08/ })).toBeTruthy()
  expect(screen.getByText(/1 \/ 2 projets/)).toBeTruthy()
})

test('ouvre les détails de phase, sélectionne des activités du Gantt et garde les mutations désactivées', async () => {
  open()
  fireEvent.click(await screen.findByRole('button', { name: /EDR-42/ }))
  expect(screen.queryByText('Revue de faisabilité')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Phases et planning' }))
  expect(screen.getByRole('heading', { name: 'Diagramme de Gantt' })).toBeTruthy()
  fireEvent.click(screen.getAllByRole('button', { name: /Consulter la phase/ })[0]!)
  expect(screen.getAllByRole('heading', { name: 'Planification' })).toHaveLength(2)
  expect(screen.getAllByText('Cahier des charges').length).toBeGreaterThanOrEqual(2)
  fireEvent.click(screen.getByRole('button', { name: '3 mois' }))
  fireEvent.click(screen.getByRole('button', { name: '6 mois' }))
  fireEvent.click(screen.getByRole('button', { name: '12 mois' }))
  fireEvent.click(screen.getByRole('button', { name: 'Tout le projet' }))
  fireEvent.click(screen.getByRole('button', { name: 'Planification' }))
  expect(screen.getByRole('status').textContent).toContain('01 déc. 2026')
  expect(screen.getAllByRole('button', { name: 'Ajouter un livrable' }).every(button => (button as HTMLButtonElement).disabled)).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Revues de jalons' }))
  expect(screen.getByText('Exigences revues')).toBeTruthy()
  expect(screen.getByText('Signature enregistrée')).toBeTruthy()
  expect(screen.getByText('Signature enregistrée').parentElement?.textContent).toContain('Claire Test')
  expect(screen.getAllByText(/12 janv. 2027/).length).toBeGreaterThanOrEqual(2)
  expect(screen.getByRole('button', { name: 'Go' })).toHaveProperty('disabled', true)
})

test('présente le registre CC/SC/KC et une saisie sans écriture activée', async () => {
  open()
  fireEvent.click(await screen.findByRole('button', { name: /EDR-42/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Caractéristiques spéciales' }))
  expect(screen.getByText('Diamètre extérieur')).toBeTruthy()
  expect(screen.getByText(/12 ≤ 12.05 mm/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Nouvelle caractéristique' })).toHaveProperty('disabled', true)
  expect(screen.getByLabelText('Référence')).toHaveProperty('disabled', true)
})

test('montre le formulaire projet sans annoncer de sauvegarde lorsque le RPC est absent', async () => {
  open()
  fireEvent.click(await screen.findByRole('button', { name: 'Nouveau projet' }))
  expect(screen.getByRole('heading', { name: 'Créer un projet APQP' })).toBeTruthy()
  expect(screen.getByText(/Le formulaire est prêt pour le futur RPC/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Enregistrement indisponible' })).toHaveProperty('disabled', true)
})

test('affiche une erreur de lecture sans inventer un état vide', async () => {
  service.load.mockRejectedValue(new Error('RLS'))
  open()
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.queryByText('Aucun projet visible dans ce contexte')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await waitFor(() => expect(service.load).toHaveBeenCalledTimes(2))
})
