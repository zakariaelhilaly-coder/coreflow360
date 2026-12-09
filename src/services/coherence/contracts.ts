import { z } from 'zod'

export const modules = ['apqp', 'amdec', 'plan', 'msa', 'spc', 'ppap'] as const
export const moduleSchema = z.enum(modules)
export type QualityModule = z.infer<typeof moduleSchema>
export const availabilitySchema = z.enum(['available', 'insufficient', 'denied', 'unavailable'])
export const evaluationSchema = z.enum(['pass', 'fail', 'not-applicable', 'insufficient', 'denied', 'unavailable'])
export type Evaluation = z.infer<typeof evaluationSchema>
const nodeSchema = z.object({
  id: z.string().min(1), key: z.string().min(1), module: moduleSchema, kind: z.string(),
  label: z.string(), version: z.string().nullable(), status: z.string().nullable(),
  date: z.string().nullable(), due: z.string().nullable().optional(), owner: z.string().optional(),
})
const edgeSchema = z.object({ from: z.string(), to: z.string(), relation: z.string() })

export const criteria = {
  'PFMEA_PLAN': ['plan', 'high'], 'REVISION_MATCH': ['plan', 'high'],
  'INSTRUMENT_AVAILABLE': ['msa', 'critical'], 'CALIBRATION_CURRENT': ['msa', 'critical'],
  'MSA_QUALIFICATION': ['msa', 'critical'], 'MSA_DOMAIN': ['spc', 'critical'],
  'CAPABILITY_REQUIRED': ['spc', 'high'], 'PLAN_APPLICABLE': ['spc', 'critical'],
  'ALERT_REACTION': ['spc', 'high'], 'ALERT_ROUTING': ['spc', 'high'],
  'DELIVERABLE_COMPLETE': ['apqp', 'high'], 'MILESTONE_READY': ['apqp', 'critical'],
  'PPAP_EVIDENCE': ['ppap', 'high'], 'AMDEC_ACTION': ['amdec', 'high'],
} as const
export const criterionSchema = z.enum(Object.keys(criteria) as [keyof typeof criteria, ...(keyof typeof criteria)[]])
export type Criterion = z.infer<typeof criterionSchema>

export const snapshotSchema = z.object({
  scope: z.object({ company: z.guid(), site: z.guid(), project: z.guid() }),
  evaluatedAt: z.iso.datetime({ offset: true }),
  availability: z.record(moduleSchema, availabilitySchema),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
  checks: z.array(z.object({ code: criterionSchema, object: z.string(), state: evaluationSchema, proof: z.array(z.string()) })),
}).superRefine((value, ctx) => {
  const ids = new Set(value.nodes.map(node => node.id))
  if (ids.size !== value.nodes.length || value.edges.some(edge => !ids.has(edge.from) || !ids.has(edge.to))
    || value.checks.some(check => !ids.has(check.object) || check.proof.some(id => !ids.has(id)))) {
    ctx.addIssue({ code: 'custom', message: 'Invalid projected object references' })
  }
  if (value.nodes.some(node => ['denied', 'unavailable'].includes(value.availability[node.module]))) {
    ctx.addIssue({ code: 'custom', message: 'Invalid projected availability' })
  }
})

export type Snapshot = z.infer<typeof snapshotSchema>
export type ThreadNode = Snapshot['nodes'][number]
export type ThreadEdge = Snapshot['edges'][number]
export type Check = Snapshot['checks'][number]
