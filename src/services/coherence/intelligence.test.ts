import { describe, expect, it } from 'vitest'
import { fixture } from '../../../preview/intelligence/fixture'
import { snapshotSchema } from './contracts'
import { evaluate, readiness } from './evaluate'
import { explore, simulate } from '@/services/impact/thread'
import { evaluateSignalRouting } from '@/services/notifications/quality-routing'
import { qualityActions } from '@/services/workflow/quality-actions'

describe('quality intelligence projections', () => {
  it('traces all six modules from the recorded revision and excludes its predecessor', () => {
    const graph = explore(fixture, 'revision')
    expect(new Set(graph.nodes.map(node => node.module)).size).toBe(6)
    expect(graph.depth.get('line')).toBe(1)
    expect(graph.depth.get('calibration')).toBe(3)
    expect(graph.depth.has('old')).toBe(false)
    expect(explore(fixture, 'old').nodes.map(node => node.id)).toEqual(['stable', 'old'])
  })

  it('does not manufacture a relationship when its recorded proof is removed', () => {
    const withoutProof = { ...fixture, edges: fixture.edges.filter(edge => edge.from !== 'evidence') }
    expect(explore(withoutProof, 'revision').depth.has('dossier')).toBe(false)
    expect(snapshotSchema.safeParse({ ...fixture, edges: [...fixture.edges, { from: 'secret', to: 'revision', relation: 'fake' }] }).success).toBe(false)
  })

  it('preserves known failures and distinguishes an unavailable source from an unproven criterion', () => {
    const projected = snapshotSchema.parse({
      ...fixture,
      availability: { ...fixture.availability, ppap: 'unavailable' },
      nodes: fixture.nodes.filter(node => node.module !== 'ppap'),
      edges: fixture.edges.filter(edge => !['evidence', 'dossier', 'element'].some(id => edge.from === id || edge.to === id)),
      checks: fixture.checks.filter(check => check.code !== 'PPAP_EVIDENCE'),
    })
    expect(evaluate(projected).find(row => row.code === 'PPAP_EVIDENCE')?.state).toBe('unavailable')
    expect(evaluate(projected).find(row => row.code === 'ALERT_ROUTING')?.state).toBe('insufficient')
    expect(evaluate(projected).find(row => row.code === 'MSA_DOMAIN')?.state).toBe('fail')
    expect(evaluate(projected).find(row => row.code === 'CALIBRATION_CURRENT')?.state).toBe('fail')
    expect(evaluate(projected).find(row => row.code === 'MSA_QUALIFICATION')?.state).toBe('fail')
  })

  it('validates projected permissions before computing scores or alerts', () => {
    expect(snapshotSchema.safeParse({ ...fixture, availability: { ...fixture.availability, msa: 'denied' } }).success).toBe(false)
    const masked = {
      ...fixture,
      availability: { ...fixture.availability, msa: 'denied' as const },
      nodes: fixture.nodes.filter(node => node.module !== 'msa'),
      edges: [],
      checks: [],
    }
    expect(qualityActions(snapshotSchema.parse(masked))).toEqual([])
    expect(readiness(masked).find(row => row.module === 'msa')).toMatchObject({ score: null, denominator: 0 })
  })

  it('never treats an inaccessible routing registry as an empty registry', () => {
    const routing = { permitted: false, complete: false, rules: [] }
    expect(evaluateSignalRouting('point_hors_limite', 'station', routing)).toBe('denied')
    expect(evaluateSignalRouting('point_hors_limite', 'station', { ...routing, permitted: true })).toBe('insufficient')
    expect(evaluateSignalRouting('point_hors_limite', 'station', { ...routing, permitted: true, complete: true })).toBe('fail')
    expect(evaluateSignalRouting('point_hors_limite', 'station', { permitted: true, complete: true,
      rules: [{ type: 'signal_spc', level: 1, station: null }] })).toBe('pass')
  })

  it('simulates recorded impacts without changing objects, status or versions', () => {
    const before = structuredClone(fixture)
    expect(simulate(fixture, 'revision', 'tolerance').find(row => row.node.id === 'line')).toMatchObject({ relation: 'direct' })
    expect(simulate(fixture, 'revision', 'tolerance').find(row => row.node.id === 'evidence')).toMatchObject({ relation: 'indirect' })
    expect(simulate(fixture, 'operation', 'operation').some(row => row.node.id === 'flow')).toBe(true)
    expect(fixture).toEqual(before)
  })

  it('keeps scoring deterministic, excludes non-applicable checks and lists blockers independently', () => {
    expect(readiness(fixture)).toEqual(readiness(structuredClone(fixture)))
    expect(readiness(fixture).find(row => row.module === 'spc')?.score).toBeNull()
    expect(readiness(fixture).find(row => row.module === 'msa')).toMatchObject({ score: 33, numerator: 1, denominator: 3 })
    expect(qualityActions(fixture)).toContainEqual(expect.objectContaining({ code: 'ALERT_REACTION', priority: 'high' }))
    const exempt = { ...fixture, checks: fixture.checks.map(check => check.code === 'CALIBRATION_CURRENT'
      ? { ...check, state: 'not-applicable' as const } : check) }
    expect(readiness(exempt).find(row => row.module === 'msa')?.denominator).toBe(2)
    expect(readiness(exempt).find(row => row.module === 'msa')?.blockers).toHaveLength(1)
  })
})
