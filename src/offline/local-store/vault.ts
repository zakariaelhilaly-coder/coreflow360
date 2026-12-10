import type { LocalRow, LocalStore } from './contract'
import { measurementSchema, queueEntrySchema, scopeSchema, type Measurement, type QueueEntry, type Scope } from '../sync/contracts'

const encode = new TextEncoder()
const vaultId = '00000000-0000-4000-8000-000000000000'
const b64 = (bytes: Uint8Array) => {
  let data = ''
  for (const byte of bytes) data += String.fromCharCode(byte)
  return btoa(data)
}
const bytes = (value: string) => Uint8Array.from(atob(value), item => item.charCodeAt(0))
async function hash(value: string) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encode.encode(value)))
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
}
export function payloadFingerprint(payload: Measurement) {
  const canonical = measurementSchema.parse(payload)
  return hash(JSON.stringify({ ...canonical, measuredAt: new Date(canonical.measuredAt).toISOString() }))
}

export async function unlockVault(store: LocalStore, rawScope: Scope, passphrase: string) {
  const scope = scopeSchema.parse(rawScope)
  if (passphrase.trim().length < 12 || passphrase.length > 128) throw new Error('invalid-passphrase')
  const partition = await hash('Q-NEXUS/v1/' + Object.values(scope).join('/'))
  const material = await crypto.subtle.importKey('raw', encode.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256',
    salt: encode.encode(partition), iterations: 600_000 }, material,
  { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  const aad = (id: string, revision: number) => encode.encode(partition + '/' + id + '/' + revision)
  const decrypt = async (row: LocalRow) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes(row.iv), additionalData: aad(row.id, row.revision) }, key, bytes(row.ciphertext),
  ))) as unknown
  async function save(id: string, value: unknown, expected?: number) {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const revision = expected === undefined ? 0 : expected + 1
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(id, revision) }, key, encode.encode(JSON.stringify(value)))
    return store.save({ scope: partition, id, revision, iv: b64(iv), ciphertext: b64(new Uint8Array(encrypted)) }, expected)
  }

  let marker = (await store.list(partition)).find(row => row.id === vaultId)
  if (!marker) {
    if (!(await save(vaultId, 'QNX-VAULT-1'))) {
      marker = (await store.list(partition)).find(row => row.id === vaultId)
      if (!marker) throw new Error('vault-unavailable')
    }
  }
  if (marker && await decrypt(marker) !== 'QNX-VAULT-1') throw new Error('vault-locked')
  return {
    scope,
    async list() {
      const rows = (await store.list(partition)).filter(row => row.id !== vaultId)
      return Promise.all(rows.map(async row => ({ version: row.revision, entry: queueEntrySchema.parse(await decrypt(row)) })))
    },
    save(value: QueueEntry, expected?: number) {
      return save(value.payload.syncId, queueEntrySchema.parse(value), expected)
    },
  }
}

export type Vault = Awaited<ReturnType<typeof unlockVault>>
