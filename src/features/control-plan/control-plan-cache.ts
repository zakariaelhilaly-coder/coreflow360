import Dexie, { type Table } from 'dexie'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { stationControls, type StationControl } from './control-plan-model'
import { acknowledgeReminder, announceDue, updateStation, type StationEntry } from './control-plan-reminders'

export type StationScope = { company: string; site: string; project: string }
type EncryptedEntry = {
  id: string; owner: string; siteKey: string; project: string; projectKey: string;
  station: string; iv: Uint8Array<ArrayBuffer>; content: ArrayBuffer
}
const db = new Dexie('qnexus-plan-station')
db.version(1).stores({ snapshots: 'id, owner, siteKey, projectKey' })
const records: Table<EncryptedEntry, string> = db.table('snapshots')
const encoder = new TextEncoder()
const decoder = new TextDecoder()

function sessionId(session: Session | null) {
  if (!session) return undefined
  try {
    const tokenBody = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const id: unknown = JSON.parse(atob(tokenBody)).session_id
    return typeof id === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id) ? id : undefined
  } catch {
    return undefined
  }
}

async function digest(value: string) {
  return crypto.subtle.digest('SHA-256', encoder.encode(value))
}

export class StationCache {
  private readonly owner: string
  private readonly key: CryptoKey
  private readonly isActive: () => boolean

  private constructor(owner: string, key: CryptoKey, isActive: () => boolean) {
    this.owner = owner
    this.key = key
    this.isActive = isActive
  }

  static async forSession(id: string, actor: string, isActive: () => boolean) {
    const owner = Array.from(new Uint8Array(await digest(`qnexus-plan:owner:${actor}:${id}`)))
      .map(byte => byte.toString(16).padStart(2, '0')).join('')
    const key = await crypto.subtle.importKey('raw', await digest(`qnexus-plan:encryption:${actor}:${id}`),
      'AES-GCM', false, ['encrypt', 'decrypt'])
    const cache = new StationCache(owner, key, isActive)
    await db.transaction('rw', records, async () => {
      cache.requireActive()
      await records.where('owner').notEqual(owner).delete()
    })
    return cache
  }

  private requireActive() {
    if (!this.usable()) throw new Error('inactive-plan-cache')
  }

  usable() {
    return this.isActive()
  }

  private projectKey(scope: StationScope) {
    return JSON.stringify([this.siteKey(scope), scope.project])
  }

  private siteKey(scope: Omit<StationScope, 'project'>) {
    return JSON.stringify([this.owner, scope.company, scope.site])
  }

  private stationKey(scope: StationScope, station: string) {
    return JSON.stringify([this.projectKey(scope), station])
  }

  private async decode(record: EncryptedEntry) {
    const data = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: record.iv, additionalData: encoder.encode(record.id),
    }, this.key, record.content)
    this.requireActive()
    const entry = JSON.parse(decoder.decode(data)) as StationEntry
    stationControls.parse(entry.current.controls)
    return entry
  }

  private async mutate<T>(
    scope: StationScope, station: string, action: (previous: StationEntry | undefined) => { entry?: StationEntry; value: T },
  ) {
    return db.transaction('rw', records, async () => {
      this.requireActive()
      const id = this.stationKey(scope, station)
      const existing = await records.get(id)
      const previous = existing ? await Dexie.waitFor(this.decode(existing)).catch(() => undefined) : undefined
      this.requireActive()
      const result = action(previous)
      if (result.entry && result.entry !== previous) {
        const iv = crypto.getRandomValues(new Uint8Array(12))
        const content = await Dexie.waitFor(crypto.subtle.encrypt({
          name: 'AES-GCM', iv, additionalData: encoder.encode(id),
        }, this.key, encoder.encode(JSON.stringify(result.entry))))
        this.requireActive()
        await records.put({ id, owner: this.owner, siteKey: this.siteKey(scope), project: scope.project,
          projectKey: this.projectKey(scope), station, iv, content })
      }
      return result.value
    })
  }

  async read(scope: StationScope, station: string) {
    this.requireActive()
    const record = await records.get(this.stationKey(scope, station))
    return record ? this.decode(record) : undefined
  }

  async stations(scope: StationScope) {
    this.requireActive()
    const localRecords = await records.where('projectKey').equals(this.projectKey(scope)).toArray()
    const entries = await Promise.all(localRecords.map(async item => {
      const entry = await this.decode(item).catch(() => undefined)
      return entry ? { id: item.station, label: entry.label } : undefined
    }))
    this.requireActive()
    return entries.filter(item => item !== undefined)
  }

  store(scope: StationScope, station: string, label: string, controls: StationControl[], requestedAt: number, syncedAt: number) {
    return this.mutate(scope, station, previous => {
      const entry = updateStation(previous, label, controls, requestedAt, syncedAt)
      return { entry, value: entry }
    })
  }

  due(scope: StationScope, station: string, now: number) {
    return this.mutate(scope, station, previous => {
      if (!previous) return { value: undefined }
      const result = announceDue(previous, now)
      return { entry: result.entry, value: result }
    })
  }

  acknowledge(scope: StationScope, station: string, key: string, now: number) {
    return this.mutate(scope, station, previous => {
      const entry = previous && acknowledgeReminder(previous, key, now)
      return { entry, value: entry }
    })
  }

  async invalidate(scope: StationScope, station?: string): Promise<void> {
    this.requireActive()
    if (station) await records.delete(this.stationKey(scope, station))
    else await records.where('projectKey').equals(this.projectKey(scope)).delete()
  }

  async restrictStations(scope: StationScope, allowed: string[]) {
    this.requireActive()
    const available = new Set(allowed)
    return records.where('projectKey').equals(this.projectKey(scope)).filter(row => !available.has(row.station)).delete()
  }

  async restrictProjects(scope: Omit<StationScope, 'project'>, allowed: string[]) {
    this.requireActive()
    const available = new Set(allowed)
    return records.where('siteKey').equals(this.siteKey(scope)).filter(row => !available.has(row.project)).delete()
  }
}

type CacheAccess = { actor?: string; cache?: StationCache }
const watchers = new Set<(access: CacheAccess) => void>()
let watchingAuth = false
let revision = 0
let currentIdentity: string | undefined
let expiresAt = 0
let access: CacheAccess = {}

function notify(next: CacheAccess) {
  access = next
  for (const receive of watchers) receive(access)
}

// Keep the guard alive after leaving the Plan so sign-out can purge its IndexedDB store.
function handleAuth(session: Session | null) {
  const id = sessionId(session)
  const actor = session?.user.id
  expiresAt = (session?.expires_at ?? 0) * 1000
  const identity = id && actor ? JSON.stringify([actor, id]) : undefined
  if (identity === currentIdentity && identity !== undefined) return
  currentIdentity = identity
  const epoch = ++revision
  notify({ actor })
  if (!actor || !id) {
    void records.clear().catch(() => undefined)
    return
  }
  void StationCache.forSession(id, actor, () => epoch === revision && Date.now() < expiresAt).then(
    cache => { if (epoch === revision) notify({ actor, cache }) },
    () => { if (epoch === revision) notify({ actor }) },
  )
}

export function watchStationCache(actor: string, receive: (cache: StationCache | undefined) => void) {
  const listener = (value: CacheAccess) => receive(value.actor === actor ? value.cache : undefined)
  watchers.add(listener)
  if (!watchingAuth && supabase) {
    watchingAuth = true
    // No calls back into GoTrue from its event callback.
    supabase.auth.onAuthStateChange((_event, session) => handleAuth(session))
  }
  listener(access)
  return () => { watchers.delete(listener) }
}
