import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import i18n from '@/i18n'
import type { AccessContext } from '@/services/permissions/access'
import { ControlPlanWorkspace } from './control-plan-workspace'
import type { PlanData, StationControl } from './control-plan-model'

const services = vi.hoisted(() => ({
  loadPlanProjects: vi.fn(), loadControlPlans: vi.fn(), actOnPlan: vi.fn(), createControlPlan: vi.fn(),
  loadStationControls: vi.fn(), checkQualification: vi.fn(),
}))

vi.mock('./control-plan-service', async importOriginal => ({
  ...await importOriginal<typeof import('./control-plan-service')>(),
  ...services,
}))

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
const actor = id(1)
const project = id(2)
const context: AccessContext = {
  entreprise_id: id(3), entreprise: 'Atlas', site_id: id(4), site: 'Atelier Atlas',
  projet_id: project, projet: 'Axe pilote', droits: ['plan:R', 'plan:C', 'plan:U', 'plan:V', 'amdec:R'],
}
const row = { source: id(5), operation: id(6), revision: id(7), station: id(8), instrument: id(9), sampling: 3,
  frequency: 'Horaire', method: 'Diamètre', msaDomain: 'Production axe', reaction: 'Arrêter', reminder: 60 }
const draft: PlanData['plans'][number]['versions'][number] = {
  id: id(10), number: 1, status: 'brouillon', etag: 1, pfmea: id(11), author: actor,
  criteria: 'Valider en fin de série', rows: [row], decisions: [], effective: null,
}
const fixture: PlanData = {
  product: 'Axe pilote', pfmeas: [{ id: id(11), label: 'PFMEA v1' }], sources: [],
  operations: [{ id: id(6), label: 'Tournage' }], stations: [{ id: id(8), label: 'TOUR-1' }],
  instruments: [{ id: id(9), label: 'MIC-01' }],
  revisions: [{ id: id(7), label: 'Diamètre extérieur', reference: 'CC-01', number: 2, classification: 'CC',
    symbol: '◇', nominal: 12, lower: 11.95, upper: 12.05, unit: 'mm', criterion: null }],
  plans: [{ id: id(12), label: 'Axe Safe Launch', type: 'safe_launch', versions: [draft] }],
}

beforeEach(async () => {
  vi.resetAllMocks()
  services.loadPlanProjects.mockResolvedValue([{ id: project, client: 'Atlas Test' }])
  services.loadControlPlans.mockResolvedValue(fixture)
  await i18n.changeLanguage('fr')
})
afterEach(cleanup)

const publishedControl: StationControl = {
  id: draft.id, line: id(21), label: 'Plan en vigueur', number: 1, effective: '2026-12-08T09:00:00Z',
  station: id(8), operation: 'Tournage', characteristic: 'Diamètre au poste', instrument: 'MIC-01',
  method: 'Diamètre', sampling: 3, frequency: 'Horaire', reminder: 10, reaction: 'Isoler le lot',
  qualification: 'qualified', qualificationCheckedAt: '2026-12-08T09:00:00Z',
}

async function open(scope = context, user = actor) {
  render(<ControlPlanWorkspace context={scope} actor={user} />)
  fireEvent.click(await screen.findByRole('button', { name: /Axe Safe Launch/ }))
}

test('affiche la révision APQP exacte et bloque la soumission si un champ obligatoire manque', async () => {
  await open()
  expect(screen.getByText(/CC-01 · Version 2/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Fréquence', { exact: true }), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Soumettre à vérification' }))
  expect(screen.getByRole('alert').textContent).toContain('Complétez')
  expect(services.actOnPlan).not.toHaveBeenCalled()
})

test('soumet les lignes complètes avec leur source et recharge la version projetée', async () => {
  const submitted = { ...draft, status: 'verification' as const, etag: 2 }
  services.loadControlPlans.mockResolvedValueOnce(fixture)
    .mockResolvedValue({ ...fixture, plans: [{ ...fixture.plans[0], versions: [submitted] }] })
  services.actOnPlan.mockResolvedValue({ id: draft.id })
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Soumettre à vérification' }))
  await waitFor(() => expect(services.actOnPlan).toHaveBeenCalledWith(project, draft.id, draft.etag,
    'soumettre', { criteria: draft.criteria, rows: [row] }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Soumettre à vérification' })).toBeNull())
  expect(await screen.findByText('Production axe')).toBeTruthy()
})

test('exige un domaine pour soumettre et vérifier, puis transmet le domaine saisi à la qualification', async () => {
  await open()
  const domain = screen.getByLabelText('Domaine MSA')
  const check = screen.getByRole<HTMLButtonElement>('button', { name: 'Vérifier le moyen' })
  fireEvent.change(domain, { target: { value: '   ' } })
  expect(check.disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Soumettre à vérification' }))
  expect(screen.getByRole('alert').textContent).toContain('domaine MSA')
  expect(services.actOnPlan).not.toHaveBeenCalled()
  services.checkQualification.mockResolvedValue({ state: 'missing', reason: 'resolver_pending' })
  fireEvent.change(domain, { target: { value: 'Série pilote' } })
  fireEvent.click(check)
  expect(await screen.findByText(/en attente de raccordement/)).toBeTruthy()
  expect(services.checkQualification).toHaveBeenCalledWith(project, { ...row, msaDomain: 'Série pilote' })
})

test.each(['Enregistrer', 'Soumettre à vérification'])('signale un rappel hors limites avant %s', async action => {
  await open()
  fireEvent.change(screen.getByLabelText(/Rappel/), { target: { value: '1000000' } })
  fireEvent.click(screen.getByRole('button', { name: action }))
  expect(screen.getByRole('alert').textContent).toContain('Vérifiez les champs')
  expect(services.actOnPlan).not.toHaveBeenCalled()
})

test('identifie le contrôle PFMEA sans caractéristique et conserve le brouillon', async () => {
  const blankDraft = { ...draft, pfmea: null, rows: [] }
  services.loadControlPlans.mockResolvedValue({ ...fixture, plans: [{ ...fixture.plans[0], versions: [blankDraft] }] })
  services.actOnPlan.mockResolvedValue({ id: draft.id, issues: [{
    source: row.source, operation: row.operation, revision: null,
    kind: 'detection', description: 'Contrôle sans révision APQP', issue: 'missing_characteristic',
  }] })
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Sources PFMEA' }))
  fireEvent.change(screen.getByLabelText('Version PFMEA source'), { target: { value: draft.pfmea } })
  fireEvent.click(screen.getByRole('button', { name: 'Générer les lignes' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Contrôle sans révision APQP · Caractéristique manquante')
  expect(services.actOnPlan).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Contrôles' }))
  expect(screen.queryByLabelText('Fréquence', { exact: true })).toBeNull()
})

test('compare les PFMEA avant de demander le remplacement versionné', async () => {
  const alternative = id(16)
  const revised = { ...draft, number: 2, parent: id(17) }
  services.loadControlPlans.mockResolvedValue({
    ...fixture, pfmeas: [...fixture.pfmeas, { id: alternative, label: 'PFMEA v2' }],
    plans: [{ ...fixture.plans[0], versions: [revised] }],
  })
  services.actOnPlan.mockResolvedValueOnce({ id: draft.id, replacement: {
    review: 'aperçu-serveur', changes: [{
      state: 'modified', previousSource: row.source, nextSource: id(18),
      previousDescription: 'Mesurer', nextDescription: 'Mesurer à deux points',
    }],
  } }).mockResolvedValueOnce({ id: draft.id })
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Sources PFMEA' }))
  fireEvent.change(screen.getByLabelText('Version PFMEA source'), { target: { value: alternative } })
  fireEvent.click(screen.getByRole('button', { name: 'Comparer les versions PFMEA' }))
  expect(await screen.findByText(/Modifié · Mesurer.*Mesurer à deux points/)).toBeTruthy()
  expect(services.actOnPlan).toHaveBeenNthCalledWith(1, project, draft.id, draft.etag, 'generer', { pfmea: alternative })
  fireEvent.click(screen.getByRole('button', { name: 'Appliquer la nouvelle PFMEA' }))
  await waitFor(() => expect(services.actOnPlan).toHaveBeenNthCalledWith(2, project, draft.id, draft.etag, 'generer', {
    pfmea: alternative, replace: true, review: 'aperçu-serveur',
  }))
})

test('n’affiche pas la décision du rédacteur dans le workflow et requiert une attestation des décideurs', async () => {
  services.loadControlPlans.mockResolvedValue({ ...fixture, plans: [{ ...fixture.plans[0],
    versions: [{ ...draft, status: 'verification' }] }] })
  await open(context, id(13))
  fireEvent.click(screen.getByRole('button', { name: 'Validation' }))
  const verification = screen.getByRole<HTMLButtonElement>('button', { name: 'Vérifier' })
  expect(verification.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox'))
  expect(verification.disabled).toBe(false)
  services.actOnPlan.mockResolvedValue({ id: draft.id })
  fireEvent.click(verification)
  await waitFor(() => expect(services.actOnPlan).toHaveBeenCalledWith(project, draft.id, draft.etag, 'verifier', { attested: true, step: 'verification' }))
})

test('exige un motif et une attestation pour un refus du plan', async () => {
  services.loadControlPlans.mockResolvedValue({ ...fixture, plans: [{ ...fixture.plans[0],
    versions: [{ ...draft, status: 'verification' }] }] })
  services.actOnPlan.mockResolvedValue({ id: draft.id })
  await open(context, id(13))
  fireEvent.click(screen.getByRole('button', { name: 'Validation' }))
  fireEvent.click(screen.getByRole('checkbox'))
  const refusal = screen.getByRole<HTMLButtonElement>('button', { name: 'Refuser' })
  expect(refusal.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Motif du refus'), { target: { value: 'Instruction à préciser' } })
  fireEvent.click(refusal)
  await waitFor(() => expect(services.actOnPlan).toHaveBeenCalledWith(project, draft.id, draft.etag,
    'refuser', { attested: true, step: 'verification', reason: 'Instruction à préciser' }))
})

test('consomme la lecture au poste en anglais sans actions d’écriture pour l’opérateur', async () => {
  await i18n.changeLanguage('en')
  services.loadStationControls.mockResolvedValue([{
    id: draft.id, line: id(14), label: 'Axe Safe Launch', number: 1, effective: '2026-12-08T09:00:00Z',
    station: id(8), operation: 'Tournage', characteristic: 'Diamètre extérieur', instrument: 'MIC-01',
    method: 'Diamètre', sampling: 3, frequency: 'Hourly', reminder: 60, reaction: 'Hold lot', qualification: 'expired',
  }])
  await open({ ...context, droits: ['plan:R'] }, id(15))
  expect(screen.queryByRole('button', { name: 'New plan' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Workstation controls' }))
  fireEvent.change(screen.getByLabelText('Workstation', { exact: true }), { target: { value: id(8) } })
  expect(await screen.findByText('Hold lot')).toBeTruthy()
  expect(screen.getByText('Expired evidence')).toBeTruthy()
  expect(services.loadStationControls).toHaveBeenCalledWith(project, id(8))
})

test('conserve la consultation en lecture seule pendant la coupure puis actualise la version et la qualification', async () => {
  const network = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)
  try {
    services.loadStationControls.mockResolvedValueOnce([publishedControl]).mockResolvedValue([{
      ...publishedControl, id: id(22), line: id(23), number: 2, qualification: 'expired',
    }])
    await open({ ...context, droits: ['plan:R'] }, id(15))
    fireEvent.click(screen.getByRole('button', { name: 'Contrôles au poste' }))
    fireEvent.change(screen.getByLabelText('Poste', { exact: true }), { target: { value: id(8) } })
    expect(await screen.findByText('Plan en vigueur · Version 1')).toBeTruthy()
    network.mockReturnValue(false)
    fireEvent(window, new Event('offline'))
    expect(await screen.findByText('Qualification à revérifier en ligne', { exact: false })).toBeTruthy()
    expect(screen.getByText('Isoler le lot')).toBeTruthy()
    network.mockReturnValue(true)
    fireEvent(window, new Event('online'))
    expect(await screen.findByText('Plan en vigueur · Version 2')).toBeTruthy()
    expect(screen.getByText(/Preuve expirée/)).toBeTruthy()
    expect(screen.getByText('Versions téléchargées précédentes')).toBeTruthy()
  } finally {
    network.mockRestore()
  }
})

test('affiche l’absence de plan, puis ne conserve pas cette vue après un refus de périmètre', async () => {
  services.loadStationControls.mockResolvedValueOnce([]).mockRejectedValue({ code: '42501' })
  await open({ ...context, droits: ['plan:R'] }, id(15))
  fireEvent.click(screen.getByRole('button', { name: 'Contrôles au poste' }))
  fireEvent.change(screen.getByLabelText('Poste', { exact: true }), { target: { value: id(8) } })
  expect(await screen.findByText(i18n.t('controlPlan.noStationControls'))).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: i18n.t('controlPlan.retry') }))
  expect((await screen.findByRole('alert')).textContent).toContain(i18n.t('controlPlan.permission'))
  expect(screen.queryByText(i18n.t('controlPlan.noStationControls'))).toBeNull()
})

test('reste dans la vue atelier après la reprise de la lecture du catalogue Plan', async () => {
  services.loadControlPlans.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(fixture)
  render(<ControlPlanWorkspace context={{ ...context, droits: ['plan:R'] }} actor={actor} />)
  expect(await screen.findByRole('region', { name: 'Contrôles au poste' })).toBeTruthy()
  fireEvent(window, new Event('online'))
  expect(await screen.findByLabelText('Poste', { exact: true })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Axe Safe Launch/ })).toBeNull()
})
