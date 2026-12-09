import { z } from 'zod'

export const planType = z.enum(['prototype', 'pre_lancement', 'production', 'safe_launch'])
export const qualificationState = z.enum(['qualified', 'conditional', 'rejected', 'expired', 'missing', 'not_applicable'])
const id = z.guid()
const option = z.object({ id, label: z.string() })
const textField = z.string().max(4000)
export const planRow = z.object({
  source: id.nullish(),
  operation: id,
  revision: id,
  station: id.nullish(),
  instrument: id.nullish(),
  instrumentLabel: z.string().nullish(),
  stationLabel: z.string().nullish(),
  sampling: z.number().int().positive().max(999_999_999).nullish(),
  frequency: textField.nullish(),
  method: textField.nullish(),
  msaDomain: textField.nullish(),
  reaction: textField.nullish(),
  reminder: z.number().int().positive().max(999_999).nullish(),
  justification: textField.nullish(),
})
const sourceSchema = z.object({
  source: id, operation: id.nullable(), revision: id.nullable(),
  kind: z.enum(['prevention', 'detection']), description: z.string(),
  issue: z.enum(['missing_operation', 'missing_characteristic', 'ambiguous_characteristic', 'unapproved_characteristic']).nullable(),
})
const optionalQuantity = z.number().nullable()
const revisionSchema = option.extend({
  reference: z.string(), number: z.number(), classification: z.enum(['CC', 'SC', 'KC']).nullable(),
  symbol: z.string().nullable(), nominal: optionalQuantity, lower: optionalQuantity, upper: optionalQuantity,
  unit: z.string().nullable(), criterion: z.string().nullable(),
})
export const qualificationResult = z.object({
  state: qualificationState, msaState: qualificationState.optional(), calibrationState: qualificationState.optional(),
  msaId: id.nullish(), calibrationId: id.nullish(), restrictions: z.string().nullish(),
  calibrationDue: z.string().nullish(), checkedAt: z.string().nullish(),
  msaVersionId: id.nullish(), msaMethod: z.string().nullish(), msaDue: z.string().nullish(),
  reason: z.string().nullish(),
})
const sourceChange = z.object({
  state: z.enum(['unchanged', 'modified', 'added', 'removed', 'ambiguous']),
  previousSource: id.nullable(), nextSource: id.nullable(),
  previousDescription: z.string().nullable(), nextDescription: z.string().nullable(),
})
const replacementReview = z.object({ review: z.string(), changes: sourceChange.array() })
const versionSchema = z.object({
  id, number: z.number(), status: z.enum(['brouillon', 'verification', 'approuve', 'publie']),
  etag: z.number(), parent: id.nullish(), pfmea: id.nullable(), author: id.nullable(), criteria: z.string(),
  rows: planRow.array(), effective: z.string().nullable(),
  evidence: z.record(id, qualificationResult).nullish(),
  legacy: z.boolean().optional(),
  replacements: z.array(z.object({ at: z.string(), pfmea: id, rows: planRow.array(), changes: sourceChange.array() })).nullish(),
  decisions: z.array(z.object({
    step: z.enum(['verification', 'approbation']), actor: z.string(), at: z.string(), accepted: z.boolean(),
    reason: z.string().nullish(),
  })),
})
export const planData = z.object({
  product: z.string().nullable(), pfmeas: option.array(), sources: sourceSchema.array(),
  operations: option.array(), revisions: revisionSchema.array(), stations: option.array(), instruments: option.array(),
  plans: z.array(option.extend({ type: planType, versions: versionSchema.array().nonempty() })),
})
export const actionResult = z.object({
  id, issues: sourceSchema.array().optional(), emptySource: z.boolean().optional(), replacement: replacementReview.optional(),
})
export const stationControls = z.array(z.object({
  id, line: id, label: z.string(), number: z.number(), effective: z.iso.datetime({ offset: true }),
  station: id, operation: z.string(), characteristic: z.string(), instrument: z.string(),
  method: z.string(), sampling: z.number().int().positive(), frequency: z.string(),
  reminder: z.number().int().positive().max(999_999).nullable(),
  reaction: z.string(), qualification: qualificationState,
  document: id.optional(), operationId: id.optional(), revisionId: id.optional(), instrumentId: id.optional(),
  qualificationCheckedAt: z.iso.datetime({ offset: true }).nullish(),
  specification: z.object({
    revisionNumber: z.number().int(), nominal: optionalQuantity, lower: optionalQuantity, upper: optionalQuantity,
    unit: z.string().nullable(), criterion: z.string().nullable(),
  }).optional(),
}))

export type PlanType = z.infer<typeof planType>
export type PlanRow = z.infer<typeof planRow>
export type PlanData = z.infer<typeof planData>
export type Plan = PlanData['plans'][number]
export type PlanVersion = Plan['versions'][number]
export type Source = PlanData['sources'][number]
export type SourceChange = z.infer<typeof sourceChange>
export type ReplacementReview = z.infer<typeof replacementReview>
export type Qualification = z.infer<typeof qualificationResult>
export type StationControl = z.infer<typeof stationControls>[number]
export type PlanAction = 'generer' | 'enregistrer' | 'soumettre' | 'verifier' | 'approuver' | 'refuser' | 'publier' | 'reviser'

export function readyForReview(rows: PlanRow[], type: PlanType, criteria: string) {
  return rows.length > 0 && (type !== 'safe_launch' || Boolean(criteria.trim())) && rows.every(row =>
    row.instrument && row.station && row.sampling && Number.isInteger(row.sampling) && row.sampling > 0 &&
    row.frequency?.trim() && row.reaction?.trim() && row.method?.trim() && row.msaDomain?.trim(),
  )
}
