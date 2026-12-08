import { describe, expect, it } from 'vitest'
import { assessRisk, importPriorityGrid } from './risk-rating'

function syntheticGrid() {
  return {
    format: 'action-priority-v1',
    source: 'Synthetic fixture',
    entries: Array.from({ length: 1000 }, (_, index) => ({
      s: Math.floor(index / 100) + 1,
      o: Math.floor(index / 10) % 10 + 1,
      d: index % 10 + 1,
      ap: index === 100 ? 'H' : 'L',
    })),
  }
}

describe('AMDEC risk rating', () => {
  it('leaves AP pending without a grid and calculates RPN only on request', () => {
    const ratings = { s: 4, o: 3, d: 2 }
    expect(assessRisk(ratings)).toEqual({ ap: null, rpn: null })
    expect(assessRisk(ratings, undefined, true)).toEqual({ ap: null, rpn: 24 })
  })

  it('uses the exact grid entry for two combinations with the same RPN', () => {
    const grid = importPriorityGrid(syntheticGrid())
    expect(assessRisk({ s: 2, o: 1, d: 1 }, grid, true)).toEqual({ ap: 'H', rpn: 2 })
    expect(assessRisk({ s: 1, o: 2, d: 1 }, grid, true)).toEqual({ ap: 'L', rpn: 2 })
  })

  it('rejects duplicate triplets, incomplete grids, and scores outside the scale', () => {
    const grid = syntheticGrid()
    expect(() => importPriorityGrid({ ...grid, entries: grid.entries.slice(1) })).toThrow()
    expect(() => importPriorityGrid({
      ...grid, entries: [grid.entries[1], ...grid.entries.slice(1)],
    })).toThrow()
    expect(() => assessRisk({ s: 0, o: 3, d: 10 })).toThrow()
  })
})
