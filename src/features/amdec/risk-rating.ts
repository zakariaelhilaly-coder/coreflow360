import { z } from 'zod'

const rating = z.number().int().min(1).max(10)

export const ratingsSchema = z.strictObject({
  s: rating,
  o: rating,
  d: rating,
})

const prioritySchema = z.enum(['H', 'M', 'L'])
const entrySchema = ratingsSchema.extend({ ap: prioritySchema })
const keyOf = ({ s, o, d }: z.infer<typeof ratingsSchema>) => `${s}:${o}:${d}`

export const priorityGridSchema = z.strictObject({
  format: z.literal('action-priority-v1'),
  source: z.string().trim().min(1),
  entries: z.array(entrySchema).length(1_000),
}).superRefine(({ entries }, context) => {
  if (new Set(entries.map(keyOf)).size !== 1_000) {
    context.addIssue({
      code: 'custom',
      path: ['entries'],
      message: 'Each S/O/D combination must occur exactly once.',
    })
  }
})

export function importPriorityGrid(payload: unknown) {
  const parsed = priorityGridSchema.parse(payload)
  const priorities = new Map(parsed.entries.map(entry => [keyOf(entry), entry.ap]))

  return {
    source: parsed.source,
    priorityFor: (ratings: z.infer<typeof ratingsSchema>) => priorities.get(keyOf(ratings)),
  }
}

export function assessRisk(
  input: unknown,
  grid?: ReturnType<typeof importPriorityGrid>,
  includeRpn = false,
) {
  const ratings = ratingsSchema.parse(input)
  return {
    ap: grid?.priorityFor(ratings) ?? null,
    rpn: includeRpn ? ratings.s * ratings.o * ratings.d : null,
  }
}
