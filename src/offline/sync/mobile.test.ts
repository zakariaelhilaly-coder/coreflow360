// @vitest-environment node
import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { engineVersion } from '../../../packages/spc-engine/index.ts'
import { identifiesInstrument, parseInstrumentPassport } from '@/features/msa/passport-format'
import { mayCapture, pointSignals } from '@/features/atelier/provisional'
import { dexieStore } from '../dexie/store'
import { unlockVault } from '../local-store/vault'
import type { Permit, Scope } from './contracts'
import { enqueue, synchronize, type Transport } from './queue'

const id = (number: number) => '12000000-0000-4000-8000-' + String(number).padStart(12,'0')
const scope: Scope = { actor:id(1), company:id(2), site:id(3), project:id(4) }
const now = Date.parse('2026-12-09T12:00:00Z')
const permit: Permit = { scope, configuration:id(5), revision:id(6), instrument:id(7), line:id(8), order:id(9), station:id(10),
  planVersion:id(11), instrumentCode:'MIC-105', characteristic:'Rotor bore', method:'Micrometer', domain:'Rotor',
  reaction:'Isolate the batch', evaluatedAt:new Date(now).toISOString(), chart:'Xbar-R', engine:engineVersion, size:3, unit:'mm',
  qualification:{ status:'accepte', reason:'fixture', calibration:id(12), study:id(13), version:id(14), restrictions:null,
    calibrationExpiresAt:new Date(now + 90_000).toISOString(), studyExpiresAt:null } }
const passphrase = 'A synthetic vault passphrase for the tests'

describe('operator passport and evidence', () => {
  it('accepts only a genuine MSA identity in the exact selected tuple', () => {
    expect(parseInstrumentPassport('QNX-MSA:' + permit.instrument)).toBe(permit.instrument)
    expect(parseInstrumentPassport('https://example.invalid/QNX-MSA:' + permit.instrument)).toBeNull()
    expect(parseInstrumentPassport('QNX-MSA:' + permit.instrument + '?other')).toBeNull()
    expect(identifiesInstrument('QNX-MSA:' + id(100), { id:permit.instrument, code:'MIC-105' })).toBe(false)
    expect(identifiesInstrument('mic-105', { id:permit.instrument, code:'MIC-105' })).toBe(true)
  })

  it('uses the pinned SPC engine for a provisional single-point signal', () => {
    const configured: Permit = { ...permit, rules:['N1'], reference:{ chart:'Xbar-R', size:3, version:engineVersion,
      primary:{ lower:11.9, center:12, upper:12.1 } } }
    expect(pointSignals(configured, [12,12,12])).toEqual([])
    expect(pointSignals(configured, [12.2,12.2,12.2])).toEqual(['primary:N1'])
    expect(mayCapture({ ...configured, reference:{ ...configured.reference!, size:4 } }, scope, now)).toBe(false)
  })

  it('expires proof and refuses insufficient evidence or another scope', () => {
    expect(mayCapture(permit, scope, now + 100)).toBe(true)
    expect(mayCapture(permit, scope, now + 90_000)).toBe(false)
    expect(mayCapture({ ...permit, qualification:{ ...permit.qualification, status:'preuve_insuffisante' } }, scope, now)).toBe(false)
    expect(mayCapture({ ...permit, qualification:{ ...permit.qualification, restrictions:'verify manually' } }, scope, now)).toBe(false)
    expect(mayCapture(permit, { ...scope, project:id(40) }, now)).toBe(false)
  })
})

describe('durable measurement queue', () => {
  it('keeps provisional data after restart, under ciphertext and exact account scope', async () => {
    const database = crypto.randomUUID()
    const store = dexieStore(database)
    const vault = await unlockVault(store, scope, passphrase)
    const item = await enqueue(vault, permit, [11,12,13], now)
    expect(item).toMatchObject({ provisional:12, state:'pending', attempts:0 })
    expect(await unlockVault(dexieStore(database), scope, passphrase).then(v => v.list())).toEqual([{ entry:item, version:0 }])
    await expect(unlockVault(dexieStore(database), scope, 'a different passphrase')).rejects.toBeDefined()
    const other = await unlockVault(store, { ...scope, actor:id(101) }, passphrase)
    expect(await other.list()).toEqual([])
  })

  it('preserves a reference after verified confirmation and does not resend concurrently', async () => {
    const vault = await unlockVault(dexieStore(crypto.randomUUID()), scope, passphrase)
    const item = await enqueue(vault, permit, [12,12,12], now)
    const transport: Transport = { authorize:vi.fn<Transport['authorize']>().mockResolvedValue('allowed'),
      confirm:vi.fn<Transport['confirm']>().mockResolvedValue({ state:'confirmed' }) }
    await Promise.all([synchronize(vault, transport), synchronize(vault, transport)])
    expect(transport.confirm).toHaveBeenCalledExactlyOnceWith(item.payload, scope)
    const saved = (await vault.list())[0].entry
    expect(saved).toMatchObject({ state:'confirmed', reference:item.payload.syncId, fingerprint:item.fingerprint })
    await synchronize(vault, transport)
    expect(transport.confirm).toHaveBeenCalledTimes(1)
  })

  it('reuses one id after a temporary failure and leaves a conflict available for review', async () => {
    const vault = await unlockVault(dexieStore(crypto.randomUUID()), scope, passphrase)
    const item = await enqueue(vault, permit, [12,12,12], now)
    const confirm = vi.fn<Transport['confirm']>()
      .mockResolvedValueOnce({ state:'temporary' }).mockResolvedValueOnce({ state:'conflict', detail:'configuration-changed' })
    const transport: Transport = { authorize:async () => 'allowed', confirm }
    await synchronize(vault, transport, undefined, now)
    expect((await vault.list())[0].entry.state).toBe('temporary')
    await synchronize(vault, transport, undefined, now + 5000)
    expect(confirm.mock.calls.map(args => args[0].syncId)).toEqual([item.payload.syncId,item.payload.syncId])
    expect((await vault.list())[0].entry).toMatchObject({ state:'conflict', detail:'configuration-changed' })
  })

  it('stops before transport when rights are revoked or network access is unavailable', async () => {
    const vault = await unlockVault(dexieStore(crypto.randomUUID()), scope, passphrase)
    await enqueue(vault, permit, [12,12,12], now)
    const confirm = vi.fn<Transport['confirm']>()
    await synchronize(vault, { authorize:async () => 'denied', confirm })
    await synchronize(vault, { authorize:async () => 'unavailable', confirm })
    expect(confirm).not.toHaveBeenCalled()
    expect((await vault.list())[0].entry.state).toBe('pending')
  })
})
