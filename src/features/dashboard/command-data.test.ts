import { describe, expect, it } from 'vitest'
import { fixture } from '../../../preview/intelligence/fixture'
import { searchPage } from '@/components/workspace/global-search'
import { allowedPages } from '@/layouts/workspace-navigation'
import type { AccessContext } from '@/services/permissions/access'
import { commandSummary, scopedProjection, workspaceSearch } from './command-data'

const context: AccessContext = {
  entreprise_id: fixture.scope.company, entreprise: 'Industrial', site_id: fixture.scope.site, site: 'Atelier',
  projet_id: fixture.scope.project, projet: 'e-Drive', droits: ['apqp:R','amdec:R','plan:R','msa:R','spc:R','ppap:R'],
}

describe('command center authorization', () => {
  it('invalidates a projection that belongs to another company, site or project', () => {
    for (const field of ['entreprise_id', 'site_id', 'projet_id'] as const) {
      const other = { ...context, [field]: '10000000-0000-4000-8000-000000000044' }
      expect(scopedProjection(other, fixture)).toBeUndefined()
      expect(workspaceSearch([other], other, fixture, allowedPages([other], other), false)
        .some(entry => entry.label.includes('Bore gauge'))).toBe(false)
    }
  })

  it('removes access after a right is revoked rather than exposing totals from old evidence', () => {
    const restricted = { ...context, droits: ['apqp:R'] }
    const emptyButPreviouslyReadable = { ...fixture, nodes: [], checks: [], edges: [] }
    expect(scopedProjection(restricted, fixture)).toBeUndefined()
    expect(scopedProjection(restricted, emptyButPreviouslyReadable)).toBeUndefined()
    const pages = allowedPages([restricted], restricted)
    expect(pages).not.toContain('msa')
    expect(workspaceSearch([restricted], restricted, fixture, pages, false).some(entry => entry.id === 'instrument')).toBe(false)
  })

  it('treats a confirmed zero as distinct from sources without a usable projection', () => {
    const summary = commandSummary({ ...fixture, checks: [], nodes: [], edges: [],
      availability: { ...fixture.availability, ppap: 'unavailable' } })
    expect(summary.data.find(row => row.module === 'msa')?.visible).toBe(0)
    expect(summary.data.find(row => row.module === 'ppap')?.visible).toBeNull()
    expect(summary.data.every(row => row.score === null)).toBe(true)
  })

  it('paginates bounded, accent-tolerant searches over authorized objects', () => {
    const entries = workspaceSearch([context], context, fixture, allowedPages([context], context), false)
    expect(searchPage(entries, 'alesage', 0).items.map(item => item.id)).toEqual(['revision','old'])
    expect(searchPage(entries, '', 0).items).toHaveLength(8)
    expect(searchPage(entries, '', 1).items[0]).not.toEqual(searchPage(entries, '', 0).items[0])
    expect(entries.some(entry => entry.path === '/espace/plan')).toBe(false)
  })
})
