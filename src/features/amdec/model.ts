import { z } from 'zod'
import { assessRisk, importPriorityGrid, priorityGridSchema, ratingsSchema } from './risk-rating'

const id = z.guid()
const label = z.string().trim().min(1).max(200)
const body = z.string().trim().max(4000)
const date = z.iso.date()
export const labels = ['Machine', 'Méthode', 'Matière', 'Main-d’œuvre'] as const
export const gridSchema = z.object({
  id, version: z.number().int().positive(),
  status: z.enum(['pending', 'validated']),
  data: priorityGridSchema,
})
export const structureSchema = z.object({
  id, title: label, parent: id.nullable(), operation: id.nullable(),
  category: z.enum(['', ...labels, 'Produit', 'Methode']),
})
export const functionSchema = z.object({
  id, structure: id, title: label, requirement: body, characteristic: id.nullable(),
})
export const riskSchema = z.object({
  id, fn: id, mode: label, effect: label, cause: label,
  prevention: body, detection: body, ratings: ratingsSchema,
  grid: id.nullable(), source: id.nullable().default(null),
  articles: z.partialRecord(z.enum(['mode','effect','cause','prevention','detection']), id).optional(),
})
export const actionSchema = z.object({
  id, risk: id, description: label, kind: z.enum(['prevention','detection']),
  owner: label, due: date, evidence: body,
  state: z.enum(['open','progress','closed']),
  residual: ratingsSchema.nullable(), source: id.optional(),
}).refine(action => action.state !== 'closed' || Boolean(action.evidence && action.residual))

export const contentSchema = z.object({
  scope: body, objective: body, team: body, template: id.optional(),
  structure: z.array(structureSchema).max(200),
  functions: z.array(functionSchema).max(300),
  risks: z.array(riskSchema).max(500),
  actions: z.array(actionSchema).max(500),
}).superRefine((data, ctx) => {
  const tree = new Map(data.structure.map(row => [row.id, row]))
  const invalid = (path: string) => ctx.addIssue({ code: 'custom', path: [path], message: 'Invalid relationship or duplicate identifier.' })
  const unique = (rows: { id: string }[]) => new Set(rows.map(row => row.id)).size === rows.length
  for (const key of ['structure', 'functions', 'risks', 'actions'] as const) {
    if (!unique(data[key])) invalid(key)
  }
  for (const row of data.structure) {
    const seen = new Set([row.id])
    let parent = row.parent
    while (parent) {
      const node = tree.get(parent)
      if (!node || seen.has(parent)) { invalid('structure'); break }
      seen.add(parent)
      parent = node.parent
    }
  }
  const functions = new Set(data.functions.map(row => row.id))
  const risks = new Set(data.risks.map(row => row.id))
  if (data.functions.some(row => !tree.has(row.structure))) invalid('functions')
  if (data.risks.some(row => !functions.has(row.fn))) invalid('risks')
  if (data.actions.some(row => !risks.has(row.risk))) invalid('actions')
})

export type Content = z.infer<typeof contentSchema>
export type Grid = z.infer<typeof gridSchema>
export type Risk = z.infer<typeof riskSchema>
export type Status = 'brouillon' | 'verification' | 'approuve' | 'publie'
export type Decision = 'submit' | 'verify' | 'approve' | 'publish' | 'revise'
export type Version = {
  id: string; number: number; status: Status; content: Content
  author: string; verifier?: string; approver?: string
  history: { action: Decision; actor: string; date: string; decision?: string }[]
}
export type StudyDetails = {
  id: string; title: string; type: 'DFMEA' | 'PFMEA'; versions: Version[]
}
export type Reference = { id: string; label: string }
export type Operation = Reference & { kind: string }
export type Edge = { id: string; source: string; target: string; label?: string }
export type References = { operations: Operation[]; edges: Edge[]; characteristics: Reference[] }
export type Library = { id: string; title: string; revision: number; content: Risk | Content; kind: 'risk' | 'template' }

export function emptyContent(scope = ''): Content {
  return { scope, objective: '', team: '', structure: [], functions: [], risks: [], actions: [] }
}

const compiledGrids = new WeakMap<Grid['data'], ReturnType<typeof importPriorityGrid>>()

export function ratingFor(ratings: Risk['ratings'], grid?: Grid) {
  if (grid?.status !== 'validated') return assessRisk(ratings, undefined, true)
  let compiled = compiledGrids.get(grid.data)
  if (!compiled) {
    compiled = importPriorityGrid(grid.data)
    compiledGrids.set(grid.data, compiled)
  }
  return assessRisk(ratings, compiled, true)
}

export function workflow(version: Version, action: Decision, actor: string): Version {
  const next = structuredClone(version)
  switch (action) {
    case 'submit':
      if (version.status !== 'brouillon' || !version.content.scope.trim() || !version.content.risks.length) break
      contentSchema.parse(version.content)
      next.status = 'verification'
      break
    case 'verify':
      if (version.status !== 'verification' || version.verifier || actor === version.author) break
      next.verifier = actor
      break
    case 'approve':
      if (version.status !== 'verification' || !version.verifier || actor === version.verifier || actor === version.author) break
      next.status = 'approuve'
      next.approver = actor
      break
    case 'publish':
      if (version.status !== 'approuve') break
      next.status = 'publie'
      break
    case 'revise':
      if (version.status !== 'publie' && version.status !== 'approuve') break
      return { id: crypto.randomUUID(), number: version.number + 1, status: 'brouillon', content: next.content,
        author: actor, history: [{ action, actor, date: new Date().toISOString() }] }
  }
  if (next.status === version.status && next.verifier === version.verifier) throw new Error('Invalid workflow action')
  next.history.push({ action, actor, date: new Date().toISOString() })
  return next
}
