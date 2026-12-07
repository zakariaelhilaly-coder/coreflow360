import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

test.each([
  ['', ''],
  ['https://example.supabase.co', ''],
  ['', 'sb_publishable_example'],
])('la configuration absente ou incomplète laisse le client indisponible', async (url, key) => {
  vi.stubEnv('VITE_SUPABASE_URL', url)
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', key)

  const { supabase } = await import('./supabase')

  expect(supabase).toBeNull()
})

test('une configuration complète permet d’initialiser le client', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example')

  const { supabase } = await import('./supabase')

  expect(supabase).not.toBeNull()
})
