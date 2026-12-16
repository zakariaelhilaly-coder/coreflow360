import { describe, expect, it } from 'vitest'
import { demoActors, demoStudies } from './demo'
import { contentSchema, ratingFor, workflow } from './model'
import { excelXml, reportRows } from './exports'

describe('AMDEC study', () => {
  const study = demoStudies[0]
  const draft = study.versions[0]

  it('reads legacy PFMEA categories and an omitted risk source without changing identifiers', () => {
    const input = structuredClone(draft.content)
    Object.assign(input.structure[0], { category: 'Produit' })
    Object.assign(input.structure[1], { category: 'Methode' })
    Reflect.deleteProperty(input.risks[0], 'source')
    const parsed = contentSchema.parse(input)
    expect(parsed.structure).toEqual(input.structure)
    expect(parsed.risks[0]).toEqual({ ...input.risks[0], source: null })
  })

  it('rejects cycles and foreign function links', () => {
    const cycle = structuredClone(draft.content)
    cycle.structure[0].parent = cycle.structure[1].id
    expect(contentSchema.safeParse(cycle).success).toBe(false)
    const orphan = structuredClone(draft.content)
    orphan.functions = []
    expect(contentSchema.safeParse(orphan).success).toBe(false)
  })

  it('requires evidence and residual scoring to close an action', () => {
    const content = structuredClone(draft.content)
    content.actions[0].state = 'closed'
    expect(contentSchema.safeParse(content).success).toBe(false)
    content.actions[0].evidence = 'Validated feasibility report'
    content.actions[0].residual = { s: 8, o: 2, d: 2 }
    expect(contentSchema.safeParse(content).success).toBe(true)
  })

  it('separates author, verifier and approver and preserves the published revision', () => {
    const [author, verifier, approver] = demoActors
    const submitted = workflow(draft, 'submit', author)
    expect(() => workflow(submitted, 'verify', author)).toThrow()
    const verified = workflow(submitted, 'verify', verifier)
    expect(() => workflow(verified, 'approve', verifier)).toThrow()
    const approved = workflow(verified, 'approve', approver)
    const published = workflow(approved, 'publish', approver)
    const next = workflow(published, 'revise', author)
    next.content.scope = 'Next scope'
    expect(published.content.scope).toBe(draft.content.scope)
    expect(next).toMatchObject({ number: 2, status: 'brouillon' })
  })

  it('compares initial and residual NPR without inventing AP', () => {
    expect(ratingFor(draft.content.risks[0].ratings)).toEqual({ ap: null, rpn: 160 })
    expect(ratingFor({ s: 8, o: 2, d: 2 })).toEqual({ ap: null, rpn: 32 })
  })

  it('marks reports provisional and encodes potentially unsafe spreadsheet text as a string', () => {
    expect(reportRows(study, draft, [], false)[0][0]).toMatch(/PROVISOIRE/)
    const xml = excelXml([['=1+1 & <a>', 160]])
    expect(xml).toContain('ss:Type="String">=1+1 &amp; &lt;a&gt;')
    expect(xml).toContain('ss:Type="Number">160')
    expect(xml).not.toContain('ss:Formula')
  })
})
