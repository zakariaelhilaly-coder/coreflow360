import { makeMeasurement, pointSignals, provisionalPoint } from '@/features/atelier/provisional'
import { payloadFingerprint, type Vault } from '../local-store/vault'
import type { Measurement, Permit, QueueEntry, QueueState, Scope } from './contracts'

export type Confirmation = { state: Extract<QueueState, 'confirmed'|'conflict'|'refused'|'temporary'>; detail?: string }
export type Transport = {
  authorize(scope: Scope): Promise<'allowed'|'denied'|'unavailable'>
  confirm(payload: Measurement, scope: Scope): Promise<Confirmation>
}

export async function enqueue(vault: Vault, permit: Permit, sample: unknown, now = Date.now()) {
  const payload = makeMeasurement(permit, sample, vault.scope, now)
  const entry: QueueEntry = { payload, permit, fingerprint: await payloadFingerprint(payload),
    provisional: provisionalPoint(permit, payload.sample), provisionalSignals: pointSignals(permit, payload.sample), state: 'pending', attempts: 0 }
  if (!(await vault.save(entry))) throw new Error('duplicate-id')
  return entry
}

export async function synchronize(vault: Vault, transport: Transport, signal?: AbortSignal, now = Date.now()) {
  if (signal?.aborted) return
  const started = performance.now()
  const items = (await vault.list()).filter(row => !['confirmed','conflict','refused'].includes(row.entry.state)).sort((a,b) => a.entry.payload.measuredAt.localeCompare(b.entry.payload.measuredAt))
  for (const { entry, version } of items.slice(0, 100)) {
    if (signal?.aborted) return
    const currentTime = now + Math.round(performance.now() - started)
    if ((entry.state === 'syncing' && (entry.claimUntil ?? 0) > currentTime) ||
      (entry.state === 'temporary' && (entry.retryAt ?? 0) > currentTime) ||
      (entry.state === 'temporary' && entry.attempts >= 3)) continue
    if (entry.state === 'syncing' && entry.attempts >= 3) {
      await vault.save({ ...entry, state: 'temporary', claimUntil: undefined, detail: 'recovery-required' }, version)
      continue
    }
    const auth = await transport.authorize(vault.scope).catch(() => 'unavailable' as const)
    if (signal?.aborted || auth !== 'allowed') return
    if (entry.fingerprint !== await payloadFingerprint(entry.payload)) {
      await vault.save({ ...entry, state: 'conflict', detail: 'fingerprint-mismatch' }, version)
      continue
    }
    const claimed = { ...entry, state: 'syncing' as const, claimUntil: currentTime + 90_000, attempts: entry.attempts + 1 }
    if (!(await vault.save(claimed, version))) continue
    if (signal?.aborted) return
    const result = await transport.confirm(entry.payload, vault.scope)
      .catch((): Confirmation => ({ state: 'temporary', detail: 'network' }))
    await vault.save({ ...claimed, state: result.state, detail: result.detail, claimUntil: undefined,
      reference: result.state === 'confirmed' ? entry.payload.syncId : undefined,
      retryAt: result.state === 'temporary' ? currentTime + 2 ** claimed.attempts * 1000 : undefined,
    }, version + 1)
  }
}

export async function retryTemporary(vault: Vault) {
  for (const { entry, version } of await vault.list()) {
    if (entry.state === 'temporary') await vault.save({ ...entry, state: 'pending', attempts: 0, retryAt: undefined }, version)
  }
}
