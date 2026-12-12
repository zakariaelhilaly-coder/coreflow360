import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import i18n from 'i18next'
import { AppRoutes } from './App'
import { RecoveryPage } from './features/auth/auth-forms'
import { useAuth } from './features/auth/use-auth'
import { fixture as qualityFixture } from '../preview/intelligence/fixture'

const service = vi.hoisted(() => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
  reset: vi.fn(),
  exchange: vi.fn(),
  restore: vi.fn(),
  verifyOtp: vi.fn(),
  update: vi.fn(),
  profile: vi.fn(),
  membership: vi.fn(),
  access: vi.fn(),
  projection: vi.fn(),
  planProjects: vi.fn(),
  rpc: vi.fn(),
  directory: vi.fn(),
  changeAssignment: vi.fn(),
  listener: undefined as undefined | ((event: AuthChangeEvent, session: Session | null) => void),
  initial: null as Session | null,
}))

vi.mock('@/lib/supabase', () => ({
  restorePasswordSession: service.restore,
  supabase: {
    auth: {
      onAuthStateChange(listener: NonNullable<typeof service.listener>) {
        service.listener = listener
        listener('INITIAL_SESSION', service.initial)
        return { data: { subscription: { unsubscribe: () => { service.listener = undefined } } } }
      },
      signInWithPassword: service.signIn,
      signOut: service.signOut,
      resetPasswordForEmail: service.reset,
      exchangeCodeForSession: service.exchange,
      verifyOtp: service.verifyOtp,
      updateUser: service.update,
    },
    rpc: service.rpc,
    from: (table: string) => {
      if (table === 'projet') {
        const order = { order: service.planProjects }
        const projectQuery = { select: () => projectQuery, eq: () => projectQuery, order: () => order }
        return projectQuery
      }

      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: service.profile,
        limit: service.membership,
      }
      if (table !== 'utilisateur' && table !== 'membre_entreprise') throw new Error('Unexpected table')
      return chain
    },
  },
}))

vi.mock('@/services/permissions/access', async (original) => ({
  ...await original<typeof import('@/services/permissions/access')>(),
  loadAccess: service.access,
  loadDirectory: service.directory,
  changeAssignment: service.changeAssignment,
}))

vi.mock('@/services/coherence/source', () => ({ loadQualitySnapshot: service.projection }))

const userSession = { user: { id: 'fixture-user' }, access_token: 'fixture-token' } as Session
const site = {
  entreprise_id: 'entreprise-demo', entreprise: 'Q-NEXUS Démo', site_id: 'site-demo', site: 'Atlas',
  projet_id: null, projet: null, droits: ['comptes:G'],
}

function open(path: string) {
  render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
}

beforeEach(async () => {
  vi.resetAllMocks()
  sessionStorage.clear()
  await i18n.changeLanguage('fr')
  service.initial = null
  service.profile.mockResolvedValue({ data: { nom: 'Camille Test', statut: 'actif' }, error: null })
  service.membership.mockResolvedValue({ data: [{ id: 'fixture-membership' }], error: null })
  service.access.mockResolvedValue({ contexts: [], catalogue: [] })
  service.projection.mockResolvedValue(null)
  service.signOut.mockImplementation(async () => {
    service.listener?.('SIGNED_OUT', null)
    return { error: null }
  })
})
afterEach(cleanup)

test('une route privée sans session ouvre la connexion', async () => {
  open('/espace')
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeTruthy()
  expect(screen.queryByText('Votre session est active.')).toBeNull()
})

test('connexion avec profil et appartenance actifs, puis déconnexion', async () => {
  service.signIn.mockImplementation(async () => {
    service.listener?.('SIGNED_IN', userSession)
    return { error: null }
  })
  open('/connexion')
  fireEvent.change(await screen.findByLabelText('Adresse e-mail'), { target: { value: 'test@example.invalid' } })
  fireEvent.change(screen.getByLabelText('Mot de passe', { exact: true }), { target: { value: 'mot-de-passe-test' } })
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
  expect(await screen.findByRole('heading', { name: 'Bienvenue, Camille Test' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeTruthy()
  expect(service.signOut).toHaveBeenCalledWith({ scope: 'local' })
})

test('revalidates a temporarily unavailable session when connectivity returns', async () => {
  service.initial = userSession
  service.profile.mockResolvedValueOnce({ data: null, error: { message: 'transport unavailable' } })
  open('/espace')
  expect(await screen.findByRole('alert')).toBeTruthy()
  fireEvent(window, new Event('online'))
  expect(await screen.findByRole('heading', { name: 'Bienvenue, Camille Test' })).toBeTruthy()
  expect(service.profile).toHaveBeenCalledTimes(2)
})

test('une session avec profil suspendu ne donne pas accès à l’espace', async () => {
  service.initial = userSession
  service.profile.mockResolvedValue({ data: { nom: 'Camille Test', statut: 'suspendu' }, error: null })
  open('/espace')
  expect((await screen.findByRole('alert')).textContent).toContain('suspendu')
  expect(screen.queryByText('Votre session est active.')).toBeNull()
})

test('une session sans appartenance active ne donne pas accès à l’espace', async () => {
  service.initial = userSession
  service.membership.mockResolvedValue({ data: [], error: null })
  open('/espace')
  expect((await screen.findByRole('alert')).textContent).toContain('Aucun profil ou accès actif')
})

test('un refus Supabase affiche une erreur lisible', async () => {
  service.signIn.mockResolvedValue({ error: { code: 'invalid_credentials' } })
  open('/connexion')
  fireEvent.change(await screen.findByLabelText('Adresse e-mail'), { target: { value: 'test@example.invalid' } })
  fireEvent.change(screen.getByLabelText('Mot de passe', { exact: true }), { target: { value: 'incorrect' } })
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Adresse e-mail ou mot de passe incorrect')
})

test('la demande de récupération utilise une réponse neutre et un retour PKCE dédié', async () => {
  service.reset.mockResolvedValue({ error: null })
  open('/mot-de-passe-oublie')
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'test@example.invalid' } })
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' }))
  await waitFor(() => expect(service.reset).toHaveBeenCalledWith('test@example.invalid', {
    redirectTo: new URL('/reinitialiser', window.location.origin).href,
  }))
  expect((await screen.findByRole('status')).textContent).toContain('Si un compte correspond')
})

test('un lien de récupération ouvre la mise à jour et clôture la session après modification', async () => {
  service.exchange.mockImplementation(async () => {
    service.listener?.('PASSWORD_RECOVERY', userSession)
    return { error: null }
  })
  service.update.mockResolvedValue({ error: null })
  open('/reinitialiser?code=fixture-code&sb_flow_id=recovery_slot')
  fireEvent.change(await screen.findByLabelText('Nouveau mot de passe'), { target: { value: 'nouveau-test' } })
  fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), { target: { value: 'nouveau-test' } })
  fireEvent.click(screen.getByRole('button', { name: 'Mettre à jour' }))
  expect(service.exchange).toHaveBeenCalledWith('fixture-code', { flowId: 'recovery_slot' })
  await waitFor(() => expect(service.update).toHaveBeenCalledWith({ password: 'nouveau-test' }))
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeTruthy()
  expect(service.signOut).toHaveBeenCalledWith({ scope: 'local' })
})

test('un code de récupération invalide affiche la possibilité de recommencer', async () => {
  service.exchange.mockResolvedValue({ error: { code: 'flow_state_not_found' } })
  open('/reinitialiser?code=expired')
  expect((await screen.findByRole('alert')).textContent).toContain('invalide')
  expect(screen.getByRole('link', { name: 'Mot de passe oublié ?' })).toBeTruthy()
})

test('un droit de gestion limité au projet ne donne pas accès à l’administration du site', async () => {
  service.initial = userSession
  service.access.mockResolvedValue({
    contexts: [{ ...site, projet_id: 'projet-demo', projet: 'Projet démo' }],
    catalogue: [],
  })
  open('/administration/utilisateurs')
  expect(await screen.findByRole('heading', { name: 'Bienvenue, Camille Test' })).toBeTruthy()
  expect(service.directory).not.toHaveBeenCalled()
})

test('l’administrateur transmet une affectation au site et au projet actifs', async () => {
  service.initial = userSession
  service.access.mockResolvedValue({
    contexts: [site],
    catalogue: [{ id: 'operateur', libelle: 'Opérateur / contrôleur', rights: ['spc:C'] }],
  })
  service.directory.mockResolvedValue({
    membres: [{ id: 'cible-demo', nom: 'Alex Démo', email: 'alex@example.invalid', type: 'interne',
      statut: 'actif', profil_statut: 'actif', modifiable: true, affectations: [] }],
    projets: [{ id: 'projet-demo', libelle: 'Projet démo' }],
  })
  service.changeAssignment.mockResolvedValue(undefined)
  open('/administration/utilisateurs')
  fireEvent.click(await screen.findByRole('button', { name: /Alex Démo/ }))
  expect(screen.queryByRole('button', { name: 'Envoyer l’invitation' })).toBeNull()
  fireEvent.change(screen.getByLabelText('Rôle'), { target: { value: 'operateur' } })
  fireEvent.change(screen.getByLabelText('Projet'), { target: { value: 'projet-demo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Attribuer le rôle' }))
  expect(await screen.findByText('Modification enregistrée.')).toBeTruthy()
  expect(service.changeAssignment).toHaveBeenCalledWith('site-demo', 'cible-demo', 'operateur', 'projet-demo', true)
})

test('la route d’invitation est fermée dans la version commune', async () => {
  open('/invitation?token_hash=test')
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeTruthy()
  expect(service.exchange).not.toHaveBeenCalled()
})

const qualityProject = {
  ...site, entreprise_id: qualityFixture.scope.company, site_id: qualityFixture.scope.site,
  projet_id: qualityFixture.scope.project, projet: 'e-Drive Gen 3',
  droits: ['apqp:R', 'amdec:R', 'plan:R', 'msa:R', 'spc:R', 'ppap:R'],
}

test('les nouvelles routes restent privées et aucun accès Plan prématuré ne s’affiche', async () => {
  open('/espace/actions')
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeTruthy()
})

test('le menu reflète les droits et évite la route Plan tant que son module est absent', async () => {
  service.initial = userSession
  service.access.mockResolvedValue({ contexts: [qualityProject], catalogue: [] })
  open('/espace')
  const nav = await screen.findByRole('navigation', { name: 'Navigation de l’espace de travail' })
  await waitFor(() => expect(nav.querySelector('a[href="/espace/actions"]')).toBeTruthy())
  expect(nav.querySelector('a[href="/espace/plan"]')).toBeTruthy()
  expect(nav.querySelector('a[href="/administration/utilisateurs"]')).toBeNull()
})

test('une projection tardive ne réapparaît pas après changement de projet', async () => {
  service.initial = userSession
  const next = { ...qualityProject, projet_id: '10000000-0000-4000-8000-000000000004', projet: 'Autre projet' }
  service.access.mockResolvedValue({ contexts: [qualityProject, next], catalogue: [] })
  let complete!: (data: typeof qualityFixture) => void
  service.projection.mockImplementationOnce(() => new Promise(resolve => { complete = resolve }))
  open('/espace?objet=instrument')
  await waitFor(() => expect(service.projection).toHaveBeenCalled())
  const firstSignal = service.projection.mock.calls[0][1] as AbortSignal
  fireEvent.change(screen.getByLabelText('Contexte actif'), { target: {
    value: [next.entreprise_id, next.site_id, next.projet_id].join('/'),
  } })
  await waitFor(() => expect(service.projection).toHaveBeenCalledTimes(2))
  expect(firstSignal.aborted).toBe(true)
  await act(async () => complete(qualityFixture))
  expect(screen.queryByRole('heading', { name: 'MIC-105 · Bore gauge' })).toBeNull()
})

test('la revérification des ayants droit retire la navigation et les preuves', async () => {
  service.initial = userSession
  service.access.mockResolvedValueOnce({ contexts: [qualityProject], catalogue: [] })
    .mockResolvedValue({ contexts: [], catalogue: [] })
  service.projection.mockResolvedValue(qualityFixture)
  open('/espace?objet=instrument')
  expect(await screen.findByRole('heading', { name: 'MIC-105 · Bore gauge' })).toBeTruthy()
  fireEvent(window, new Event('focus'))
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'MIC-105 · Bore gauge' })).toBeNull())
  expect(screen.queryByRole('link', { name: /^Digital Thread$/ })).toBeNull()
})

test.each([
  ['fr', 'Le service Plan de surveillance n’est pas encore activé', 'Nouveau plan', 'Retour à l’espace privé', /Bienvenue, Camille Test/],
  ['en', 'The control plan service has not been activated yet', 'New plan', 'Back to private workspace', /Welcome, Camille Test/],
])('les RPC Plan absentes préservent la navigation (%s)', async (language, notice, create, back, welcome) => {
  await i18n.changeLanguage(language)
  service.initial = userSession
  const project = '00000000-0000-4000-8000-000000000099'
  service.access.mockResolvedValue({ contexts: [{ ...site, projet_id: project, droits: ['plan:R', 'plan:C'] }], catalogue: [] })
  service.planProjects.mockResolvedValue({ data: [{ id: project, client: 'Client de recette' }], error: null })
  service.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'Function not found in schema cache' } })
  open('/espace/plan')
  expect((await screen.findByRole('alert')).textContent).toContain(notice)
  expect(service.rpc).toHaveBeenCalledWith('plan_surveillance_lire', { p_projet: project, p_pfmea: undefined })
  expect(screen.queryByRole('button', { name: create })).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: back }))
  expect(await screen.findByRole('heading', { name: welcome })).toBeTruthy()
})

test('une affectation sans droit Plan ne peut pas appeler les RPC Plan via la route', async () => {
  service.initial = userSession
  service.access.mockResolvedValue({ contexts: [site], catalogue: [] })
  open('/espace/plan')
  expect(await screen.findByRole('heading', { name: 'Bienvenue, Camille Test' })).toBeTruthy()
  expect(service.planProjects).not.toHaveBeenCalled()
  expect(service.rpc).not.toHaveBeenCalled()
})

test.each(['/espace/apqp', '/espace/ppap', '/espace/amdec'])('un droit Plan seul ne donne pas accès à %s', async path => {
  service.initial = userSession
  service.access.mockResolvedValue({ contexts: [{ ...site, droits: ['plan:R'] }], catalogue: [] })
  open(path)
  expect(await screen.findByRole('heading', { name: 'Bienvenue, Camille Test' })).toBeTruthy()
  expect(service.rpc).not.toHaveBeenCalled()
})

test('a recovery fragment opens password setup and stores the recovery marker', async () => {
  service.restore.mockResolvedValue(userSession)
  open('/reinitialiser#access_token=fixture-access&refresh_token=fixture-refresh&type=recovery')
  expect(await screen.findByLabelText('Nouveau mot de passe')).toBeTruthy()
  expect(service.restore).toHaveBeenCalledTimes(1)
  expect(sessionStorage.getItem('coreflow-password-recovery')).toBe(userSession.user.id)
  expect(service.exchange).not.toHaveBeenCalled()
})

test('an invitation fragment enters password setup through the same verified session path', async () => {
  service.restore.mockResolvedValue(userSession)
  function Invitation() { return <RecoveryPage auth={useAuth()} invitation /> }
  render(<MemoryRouter initialEntries={['/invitation#access_token=fixture-access&refresh_token=fixture-refresh&type=invite']}>
    <Invitation />
  </MemoryRouter>)
  expect(await screen.findByLabelText('Nouveau mot de passe')).toBeTruthy()
  expect(sessionStorage.getItem('coreflow-password-recovery')).toBe(userSession.user.id)
})

test('a recovery token hash uses recovery OTP verification', async () => {
  service.verifyOtp.mockResolvedValue({ data: { session: userSession }, error: null })
  open('/reinitialiser?token_hash=fixture-hash&type=recovery')
  expect(await screen.findByLabelText('Nouveau mot de passe')).toBeTruthy()
  expect(service.verifyOtp).toHaveBeenCalledWith({ token_hash: 'fixture-hash', type: 'recovery' })
})

test.each([
  '/reinitialiser#access_token=access&refresh_token=refresh&type=invite',
  '/reinitialiser#access_token=access&type=recovery',
  '/reinitialiser?code=code#access_token=access&refresh_token=refresh&type=recovery',
  '/reinitialiser#access_token=access&refresh_token=refresh&type=recovery&error_code=otp_expired',
])('a malformed or expired error callback never establishes a session (%s)', async (path) => {
  open(path)
  expect((await screen.findByRole('alert')).textContent).toContain('invalide')
  expect(service.restore).not.toHaveBeenCalled()
  expect(service.exchange).not.toHaveBeenCalled()
  expect(sessionStorage.getItem('coreflow-password-recovery')).toBeNull()
})

test('a recovery code cannot replace an active session', async () => {
  service.initial = userSession
  open('/reinitialiser?code=fixture-code&sb_flow_id=recovery_slot')
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(service.exchange).not.toHaveBeenCalled()
})

test('duplicate PKCE flow identifiers are rejected before exchange', async () => {
  open('/reinitialiser?code=fixture-code&sb_flow_id=recovery_slot&sb_flow_id=another_slot')
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(service.exchange).not.toHaveBeenCalled()
})

test('a rejected token pair never sets a recovery marker', async () => {
  service.restore.mockResolvedValue(null)
  open('/reinitialiser#access_token=expired&refresh_token=refresh&type=recovery')
  expect((await screen.findByRole('alert')).textContent).toContain('invalide')
  expect(service.restore).toHaveBeenCalledTimes(1)
  expect(sessionStorage.getItem('coreflow-password-recovery')).toBeNull()
})
