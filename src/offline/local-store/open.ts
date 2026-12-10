import { Capacitor } from '@capacitor/core'
import type { LocalStore } from './contract'

export async function openLocalStore(): Promise<LocalStore> {
  if (Capacitor.getPlatform() === 'android') return (await import('../sqlite/store')).sqliteStore
  return (await import('../dexie/store')).dexieStore()
}
