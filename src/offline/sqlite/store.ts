import { registerPlugin } from '@capacitor/core'
import { localRowSchema, type LocalRow, type LocalStore } from '../local-store/contract'

const native = registerPlugin<{
  list(options: { scope: string }): Promise<{ rows: unknown }>
  save(options: { row: LocalRow; expected?: number }): Promise<{ saved: boolean }>
}>('QualityLocalStore')

export const sqliteStore: LocalStore = {
  async list(scope) { return localRowSchema.array().parse((await native.list({ scope })).rows) },
  async save(row, expected) { return (await native.save({ row: localRowSchema.parse(row), expected })).saved },
}
