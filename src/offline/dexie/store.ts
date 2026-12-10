import Dexie, { type Table } from 'dexie'
import { localRowSchema, type LocalRow, type LocalStore } from '../local-store/contract'

class QueueDatabase extends Dexie {
  rows!: Table<LocalRow, [string, string]>
  constructor(name: string) {
    super(name)
    this.version(1).stores({ rows: '[scope+id],scope' })
  }
}

export function dexieStore(name = 'qnexus-mobile-queue-v1'): LocalStore {
  const database = new QueueDatabase(name)
  return {
    async list(scope) {
      return localRowSchema.array().parse(await database.rows.where('scope').equals(scope).toArray())
    },
    save(row, expected) {
      return database.transaction('rw', database.rows, async () => {
        const current = await database.rows.get([row.scope, row.id])
        if (current?.revision !== expected) return false
        await database.rows.put(localRowSchema.parse(row))
        return true
      })
    },
  }
}
