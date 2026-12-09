import { z } from 'zod'

export const localRowSchema = z.object({
  scope: z.string().regex(/^[a-f0-9]{64}$/),
  id: z.uuid(),
  revision: z.int().nonnegative(),
  iv: z.string().min(1),
  ciphertext: z.string().min(1),
})
export type LocalRow = z.infer<typeof localRowSchema>

export interface LocalStore {
  list(scope: string): Promise<LocalRow[]>
  /** Insert with an absent expected value. Updates compare the stored revision atomically. */
  save(row: LocalRow, expected?: number): Promise<boolean>
}
