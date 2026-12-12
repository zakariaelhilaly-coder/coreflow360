import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  claims: vi.fn(),
  refresh: vi.fn(),
  install: vi.fn(),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.create }))

const pair = { access_token: 'fixture-access', refresh_token: 'fixture-refresh' }
const rotated = { access_token: 'rotated-access', refresh_token: 'rotated-refresh', user: { id: 'fixture-user' } }
const claims = { sub: 'fixture-user', session_id: 'fixture-session' }

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://fixture.invalid')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'fixture-public-key')
  mocks.create
    .mockReturnValueOnce({ auth: { setSession: mocks.install } })
    .mockReturnValue({ auth: { getClaims: mocks.claims, refreshSession: mocks.refresh } })
  mocks.claims.mockResolvedValue({ data: { claims }, error: null })
  mocks.refresh.mockResolvedValue({ data: { session: rotated }, error: null })
  mocks.install.mockResolvedValue({ data: { session: rotated }, error: null })
})
afterEach(() => vi.unstubAllEnvs())

test('only a matched token pair installs the rotated session', async () => {
  const { restorePasswordSession } = await import('./supabase')
  expect(await restorePasswordSession(pair)).toBe(rotated)
  expect(mocks.create.mock.calls[1][2].auth).toMatchObject({ persistSession: false, detectSessionInUrl: false })
  expect(mocks.install).toHaveBeenCalledWith({
    access_token: rotated.access_token, refresh_token: rotated.refresh_token,
  })
})

test('an expired or invalid access token cannot refresh or install a session', async () => {
  const { restorePasswordSession } = await import('./supabase')
  mocks.claims.mockResolvedValueOnce({ data: null, error: { code: 'bad_jwt' } })
  expect(await restorePasswordSession(pair)).toBeNull()
  expect(mocks.refresh).not.toHaveBeenCalled()
  expect(mocks.install).not.toHaveBeenCalled()
})

test('a different signed-in user cannot be replaced', async () => {
  const { restorePasswordSession } = await import('./supabase')
  expect(await restorePasswordSession(pair, 'another-user')).toBeNull()
  expect(mocks.refresh).not.toHaveBeenCalled()
})

test('a refresh token for a different session cannot install it', async () => {
  const { restorePasswordSession } = await import('./supabase')
  mocks.claims.mockResolvedValueOnce({ data: { claims }, error: null })
    .mockResolvedValueOnce({ data: { claims: { ...claims, session_id: 'other-session' } }, error: null })
  expect(await restorePasswordSession(pair)).toBeNull()
  expect(mocks.install).not.toHaveBeenCalled()
})
