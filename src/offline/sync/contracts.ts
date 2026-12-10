import { z } from 'zod'
import { allRules } from '@/features/spc/evaluate'

export const scopeSchema = z.object({ actor: z.uuid(), company: z.uuid(), site: z.uuid(), project: z.uuid() })
export type Scope = z.infer<typeof scopeSchema>
export const sampleSchema = z.union([z.array(z.number().min(-1e50).max(1e50)).min(1).max(1000),
  z.strictObject({ count: z.int().min(0).max(2147483647), size: z.int().min(1).max(2147483647) })])
// Field order matches the existing confirmer-spc canonical request.
export const measurementSchema = z.strictObject({
  syncId: z.uuid(), configurationId: z.uuid(), lineId: z.uuid(), orderId: z.uuid(), instrumentId: z.uuid(),
  measuredAt: z.iso.datetime({ offset: true }), unit: z.string().max(40).nullable(), sample: sampleSchema,
})
export type Measurement = z.infer<typeof measurementSchema>
const date = z.iso.datetime({ offset: true })
export const chartSchema = z.enum(['Xbar-R', 'Xbar-S', 'I-MR', 'p', 'np', 'c', 'u'])
const limits = z.object({ lower: z.number(), center: z.number(), upper: z.number() })
  .refine(value => value.lower <= value.center && value.center <= value.upper)
const referenceSchema = z.object({
  chart: chartSchema, version: z.string(), size: z.int().positive(), primary: limits,
  dispersion: limits.optional(), sigmaWithin: z.number().nonnegative().optional(),
})
export const permitSchema = z.object({
  scope: scopeSchema, configuration: z.uuid(), revision: z.uuid(), instrument: z.uuid(), line: z.uuid(), order: z.uuid(),
  station: z.uuid(), planVersion: z.uuid(), instrumentCode: z.string(), characteristic: z.string(), method: z.string().min(1),
  domain: z.string().min(1), reaction: z.string(), evaluatedAt: date, chart: chartSchema,
  engine: z.string(), size: z.int().positive().max(1000), unit: z.string().max(40).nullable(),
  frequency: z.string().optional(), reference: referenceSchema.optional(), rules: z.array(z.enum(allRules)).optional(),
  qualification: z.object({
    status: z.string(), reason: z.string(), calibration: z.uuid().nullable(), study: z.uuid().nullable(), version: z.uuid().nullable(),
    calibrationExpiresAt: date.nullable(), studyExpiresAt: date.nullable(), restrictions: z.string().nullable(),
  }),
})
export type Permit = z.infer<typeof permitSchema>
export const queueState = z.enum(['pending', 'syncing', 'confirmed', 'conflict', 'refused', 'temporary'])
export type QueueState = z.infer<typeof queueState>
export const queueEntrySchema = z.object({
  payload: measurementSchema, permit: permitSchema, fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  provisional: z.number(), provisionalSignals: z.array(z.string()).optional(), state: queueState, attempts: z.int().nonnegative(),
  retryAt: z.number().optional(), claimUntil: z.number().optional(), reference: z.uuid().optional(),
  detail: z.string().max(80).optional(),
})
export type QueueEntry = z.infer<typeof queueEntrySchema>
