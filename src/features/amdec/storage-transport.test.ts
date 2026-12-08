/// <reference types="node" />
// @vitest-environment node
import { createClient } from '@supabase/supabase-js'
import { createServer, type IncomingHttpHeaders } from 'node:http'
import { expect, it } from 'vitest'
import { putProof } from './upload-proof'

it('sends proof bytes without multipart overhead and disables Storage upsert', async () => {
  let received: { headers: IncomingHttpHeaders; body: Buffer } | undefined
  const server = createServer(async (request, response) => {
    const chunks: Uint8Array[] = []
    for await (const chunk of request) chunks.push(chunk)
    received = { headers: request.headers, body: Buffer.concat(chunks) }
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ Key: 'coreflow-documents-prives/amdec/a/b', Id: 'recette' }))
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  try {
    const address = server.address()
    if (typeof address !== 'object' || !address) throw new Error('Missing test server address')
    const client = createClient('http://127.0.0.1:' + address.port, 'local-test-key', {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const file = new File([new Uint8Array(100).fill(48)], 'preuve.pdf', { type: 'application/pdf' })
    await putProof(client.storage, 'amdec/a/b', file)
    expect(received?.headers['content-type']).toBe('application/octet-stream')
    expect(received?.headers['content-length']).toBe('100')
    expect(received?.headers['x-upsert']).toBe('false')
    expect(received?.body).toEqual(Buffer.alloc(100, 48))
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})
