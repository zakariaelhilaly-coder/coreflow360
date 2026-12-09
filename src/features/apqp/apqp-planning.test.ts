import { describe, expect, it } from 'vitest'
import { criticalPath } from './apqp-planning'
import type { APQPPhase } from './apqp-service'

const phase = (id: string, start: string|null, due: string|null): APQPPhase =>
  ({ id, projet_id:'fixture', numero:1, libelle:id, responsable_id:null, debut:start, echeance:due, statut:'planifie' })
describe('APQP critical path', () => {
  const phases = [phase('a','2026-12-01','2026-12-02'),phase('b','2026-12-03','2026-12-09'),
    phase('c','2026-12-08','2026-12-09'),phase('independent','2026-12-01','2026-12-31')]
  const links = [{avant:'a',apres:'b'},{avant:'a',apres:'c'}]
  it('only traverses recorded dependencies and selects the longest duration', () =>
    expect(criticalPath(phases,links)).toEqual(['a','b']))
  it('returns no path for incomplete or cyclic definitions', () => {
    expect(criticalPath(phases,[])).toEqual([])
    expect(criticalPath(phases.slice(0,2),links)).toEqual([])
    expect(criticalPath(phases,[...links,{avant:'b',apres:'a'}])).toEqual([])
  })
})
