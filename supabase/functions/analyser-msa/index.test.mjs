import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm'

const source = stripTypeScriptTypes(readFileSync(new URL('./index.ts', import.meta.url), 'utf8'))
const preview = 'https://q-nexus-recette-preview-one.vercel.app'
const tunnel = 'https://fixture.trycloudflare.com'
const study = '0737c068-6c50-4df5-802f-847c054160a0'
const request = { method: 'biais', values: [9.9, 10.1, 10.3], reference: 10 }
const activePreview = { MSA_VERCEL_ENABLED: 'true', MSA_VERCEL_STUDY_ID: study, MSA_VERCEL_ENGINE_TOKEN: 'fixture-vercel-token' }
const analysis = { engine: 'fixture', result: { bias: 0.1 } }
const header = 'x-vercel-protection-bypass'

async function invoke(overrides = {}, fixtures = {}) {
  const env = {
    SUPABASE_URL: 'https://example.invalid',
    SUPABASE_ANON_KEY: 'fixture-anon',
    SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-role',
    MSA_ENGINE_TOKEN: 'fixture-engine-token',
    MSA_ENGINE_URL: preview,
    MSA_VERCEL_PREVIEW_ORIGIN: preview,
    MSA_VERCEL_BYPASS_SECRET: 'fixture-bypass',
    ...overrides,
  }
  const calls = { requests: [], rpc: [], timeout: [], auth: [] }
  let serve
  const context = createContext({
    Deno: { serve: fn => { serve = fn }, env: { get: key => env[key] } },
    Headers, Response, TextDecoder, URL,
    AbortSignal: { timeout: duration => {
      calls.timeout.push(duration)
      return AbortSignal.timeout(duration)
    } },
    fetch: async (url, options) => {
      calls.requests.push({ url: String(url), options })
      if (fixtures.redirect) throw new TypeError('redirect rejected')
      if (fixtures.timeout) throw new DOMException('request timed out', 'TimeoutError')
      return Response.json(analysis)
    },
  })
  const supabase = new SyntheticModule(['createClient'], function () {
    this.setExport('createClient', (_url, key, options) => ({
      auth: { getUser: async jwt => {
        calls.auth.push({ jwt, bearer: options.global.headers.Authorization, key })
        return fixtures.invalidJwt ? { data: { user: null } } : { data: { user: { id: 'fixture-actor' } } }
      } },
      rpc: async (name, args) => {
        calls.rpc.push({ name, args, key })
        if (name === 'msa_entree_analyse') {
          return fixtures.denied
            ? { error: { code: '42501' } }
            : { data: { request, revision: 12 } }
        }
        return fixtures.conflict ? { error: { code: '40001' } } : {}
      },
    }))
  }, { context })
  const module = new SourceTextModule(source, { context })
  await module.link(() => supabase)
  await module.evaluate()
  const response = await serve(new Request('https://example.invalid/analyser-msa', {
    method: 'POST',
    headers: { Authorization: 'Bearer fixture-user-jwt', [header]: 'fixture-incoming-header' },
    body: JSON.stringify({ id: fixtures.studyId ?? study }),
  }))
  return { response, calls }
}

test('sends the server header only to the configured Preview and preserves the Edge contract', async () => {
  const { response, calls } = await invoke({ ...activePreview, MSA_VERCEL_PREVIEW_ORIGIN: preview + '/' })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), analysis)
  assert.deepEqual(calls.auth, [{ jwt: 'fixture-user-jwt', bearer: 'Bearer fixture-user-jwt', key: 'fixture-anon' }])
  const [{ url, options }] = calls.requests
  assert.equal(url, preview + '/v1/analyze')
  assert.equal(options.headers.get(header), 'fixture-bypass')
  assert.equal(options.headers.get('Authorization'), 'Bearer fixture-vercel-token')
  assert.equal(options.headers.get('Content-Type'), 'application/json')
  assert.equal(options.method, 'POST')
  assert.equal(options.redirect, 'error')
  assert.deepEqual(calls.timeout, [15000])
  assert.deepEqual(JSON.parse(options.body), request)
  assert.deepEqual(JSON.parse(JSON.stringify(calls.rpc)), [
    { name: 'msa_entree_analyse', args: { p_etude: study }, key: 'fixture-anon' },
    { name: 'msa_enregistrer_analyse', args: {
      p_etude: study, p_revision: 12, p_acteur: 'fixture-actor', p_analyse: analysis,
    }, key: 'fixture-service-role' },
  ])
})

test('omits the bypass header for other origins and incomplete or invalid settings', async t => {
  for (const [label, overrides] of [
    ['other Preview', { MSA_ENGINE_URL: 'https://q-nexus-recette-preview-two.vercel.app' }],
    ['production even if allowed in settings', {
      MSA_ENGINE_URL: 'https://q-nexus-recette.vercel.app', MSA_VERCEL_PREVIEW_ORIGIN: 'https://q-nexus-recette.vercel.app',
    }],
    ['lookalike', { MSA_ENGINE_URL: preview + '.example.invalid', MSA_VERCEL_PREVIEW_ORIGIN: preview + '.example.invalid' }],
    ['different port', { MSA_ENGINE_URL: preview + ':444', MSA_VERCEL_PREVIEW_ORIGIN: preview + ':444' }],
    ['missing Preview origin', { MSA_VERCEL_PREVIEW_ORIGIN: undefined }],
    ['invalid Preview origin', { MSA_VERCEL_PREVIEW_ORIGIN: preview + '/v1/analyze' }],
    ['missing bypass', { MSA_VERCEL_BYPASS_SECRET: undefined }],
  ]) {
    await t.test(label, async () => {
      const { response, calls } = await invoke(overrides)
      assert.equal(response.status, 200)
      assert.equal(calls.requests[0].options.headers.get(header), null)
      assert.equal(calls.requests[0].options.headers.get('Authorization'), 'Bearer fixture-engine-token')
    })
  }
})

test('preserves the tunnel allowlist without sending the bypass to it', async () => {
  const approved = await invoke({ MSA_ENGINE_URL: tunnel, MSA_VERCEL_PREVIEW_ORIGIN: tunnel, MSA_ENGINE_DEMO_STUDIES: study })
  assert.equal(approved.response.status, 200)
  assert.equal(approved.calls.requests[0].url, tunnel + '/v1/analyze')
  assert.equal(approved.calls.requests[0].options.headers.has(header), false)
  const denied = await invoke({ MSA_ENGINE_URL: tunnel })
  assert.equal(denied.response.status, 403)
  assert.equal(denied.calls.requests.length, 0)
})

test('retains JWT, study access and revision rejection and does not follow a redirect', async () => {
  for (const [fixtures, status] of [[{ invalidJwt: true }, 401], [{ denied: true }, 403]]) {
    const result = await invoke({}, fixtures)
    assert.equal(result.response.status, status)
    assert.equal(result.calls.requests.length, 0)
  }
  const conflict = await invoke({}, { conflict: true })
  assert.equal(conflict.response.status, 409)
  const redirected = await invoke({}, { redirect: true })
  assert.equal(redirected.response.status, 503)
  assert.equal(redirected.calls.requests.length, 1)
  assert.equal(redirected.calls.requests[0].options.redirect, 'error')
  assert.equal(redirected.calls.rpc.length, 1)
})

test('rejects destinations using HTTP or URL credentials before sending any header', async () => {
  for (const url of [preview.replace('https:', 'http:'), preview.replace('https://', 'https://user:pass@')]) {
    const { response, calls } = await invoke({ MSA_ENGINE_URL: url })
    assert.equal(response.status, 503)
    assert.equal(calls.requests.length, 0)
  }
})

test('fails closed for the active study and never retries through the historical engine', async () => {
  for (const origin of ['https://q-nexus-recette.vercel.app', preview + ':444', preview + '/path', undefined]) {
    const result = await invoke({ ...activePreview, MSA_VERCEL_PREVIEW_ORIGIN: origin })
    assert.equal(result.response.status, 503)
    assert.equal(result.calls.requests.length, 0)
  }
  const timedOut = await invoke(activePreview, { timeout: true })
  assert.equal(timedOut.response.status, 503)
  assert.equal(timedOut.calls.requests.length, 1)
  assert.deepEqual(timedOut.calls.timeout, [15000])
  assert.equal(timedOut.calls.rpc.length, 1)
})

test('keeps the historical engine and strips the bypass outside the authorized study', async () => {
  const result = await invoke({ ...activePreview, MSA_VERCEL_STUDY_ID: '00000000-0000-0000-0000-000000000000' })
  assert.equal(result.response.status, 200)
  assert.equal(result.calls.requests[0].options.headers.get(header), null)
  assert.equal(result.calls.requests[0].options.headers.get('Authorization'), 'Bearer fixture-engine-token')
})

test('one fixed scope routes both explicitly authorized studies', async () => {
  const second = '12345678-abcd-4abc-8abc-123456789abc'
  const allowlist = { ...activePreview, MSA_ENGINE_URL: tunnel, MSA_VERCEL_STUDY_IDS: ` ${study}, ${second.toUpperCase()}` }
  for (const studyId of [study, second]) {
    const result = await invoke(allowlist, { studyId })
    assert.equal(result.response.status, 200)
    assert.equal(result.calls.requests[0].url, preview + '/v1/analyze')
    assert.equal(result.calls.requests[0].options.headers.get('Authorization'), 'Bearer fixture-vercel-token')
  }
  const denied = await invoke(allowlist, { studyId: '12345678-abcd-4abc-8abc-123456789abd' })
  assert.equal(denied.response.status, 403)
  assert.equal(denied.calls.requests.length, 0)
})

test('setting an empty multi-study scope never reopens the legacy single-study pilot', async () => {
  const result = await invoke({ ...activePreview, MSA_VERCEL_STUDY_IDS: '', MSA_ENGINE_URL: tunnel })
  assert.equal(result.response.status, 403)
  assert.equal(result.calls.requests.length, 0)
})
