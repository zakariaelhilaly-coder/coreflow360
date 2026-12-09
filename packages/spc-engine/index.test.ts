import { describe, expect, it } from 'vitest'
import { capability, detect, establish, histogram, normality, observe, type Rule } from './index.ts'

describe('phase I / phase II SPC', () => {
  const baseline = [[8, 10, 12], [10, 12, 14], [12, 14, 16]]
  it('estimates Xbar-R with tabulated range constants and freezes limits', () => {
    const ref = establish('Xbar-R', baseline, 3)
    expect(ref.primary.center).toBe(12)
    expect(ref.sigmaWithin).toBeCloseTo(2.362670, 5)
    expect(ref.primary.upper).toBeCloseTo(16.092266, 5)
    expect(observe(ref, [98, 100, 102]).limits).toEqual(ref.primary)
  })
  it('estimates Xbar-S from unbiased sigma', () => {
    const ref = establish('Xbar-S', baseline, 3)
    expect(ref.sigmaWithin).toBeCloseTo(2.256758334191025)
    expect(ref.primary.lower).toBeCloseTo(8.09117990497072)
    expect(ref.dispersion?.center).toBe(2)
  })
  it('handles missing predecessors on I-MR', () => {
    const ref = establish('I-MR', [[8], [10], [12]], 1)
    expect(ref.dispersion?.center).toBe(2)
    expect(observe(ref, [7]).spread).toBeUndefined()
    expect(observe(ref, [7], [10]).spread).toBe(3)
  })
  it('weights p and u by exposure and uses a measurement-specific denominator', () => {
    const rows = [{ count: 2, size: 10 }, { count: 3, size: 40 }]
    const p = establish('p', rows, 20)
    expect(p.primary.center).toBe(.1)
    expect(observe(p, { count: 3, size: 40 }).limits.upper).toBeCloseTo(.2423024947)
    const u = establish('u', rows, 20)
    expect(observe(u, { count: 30, size: 10 }).value).toBe(3)
    expect(observe(u, { count: 3, size: 40 }).limits.upper).toBeCloseTo(.25)
  })
  it('uses binomial counts for np and Poisson counts for c', () => {
    const rows = [{ count: 4, size: 10 }, { count: 6, size: 10 }]
    expect(establish('np', rows, 10).primary).toEqual({ center: 5, lower: 5 - 3 * Math.sqrt(2.5), upper: 5 + 3 * Math.sqrt(2.5) })
    expect(establish('c', rows, 10).primary.upper).toBeCloseTo(11.7082039325)
    expect(() => observe(establish('np', rows, 10), { count: 3, size: 20 })).toThrow(RangeError)
    expect(() => establish('p', [{ count: 2, size: 1 }, ...rows], 10)).toThrow(RangeError)
    expect(() => establish('u', [{ count: 0, size: 0 }, ...rows], 10)).toThrow(RangeError)
  })
  it('uses one-sided specs and leaves undefined capability and small-sample normality blank', () => {
    expect(capability([8, 10, 12], 2, { upper: 16 })).toEqual({ cp: null, cpk: 1, pp: null, ppk: 1 })
    expect(capability([8, 8], 0, { lower: 0, upper: 9 })).toEqual({ cp: null, cpk: null, pp: null, ppk: null })
    expect(histogram([8, 8], 8)).toEqual([{ lower: 8, upper: 8, count: 2 }])
    expect(histogram([0, 1, 2], 2).map(bin => bin.count)).toEqual([1, 2])
    expect(normality([1, 2, 3])).toBeNull()
    expect(normality(Array.from({ length: 100 }, (_, i) => i % 2))?.statistic).toBeCloseTo(100 / 6)
  })
})

describe('Western Electric and Nelson rules', () => {
  const points = (values: number[]) => values.map(value => ({ value, center: 0, sigma: 1, lower: -3, upper: 3 }))
  const cases: [Rule, number[]][] = [
    ['WE1', [4]], ['WE2', [2.2, 0, 2.4]], ['WE3', [1.2, 0, 1.1, 1.4, 1.4]],
    ['WE4', Array(8).fill(.4)], ['N1', [-4]], ['N2', Array(9).fill(-.4)],
    ['N3', [1, 2, 3, 4, 5, 6]], ['N4', Array.from({ length: 14 }, (_, index) => index % 2)],
    ['N5', [-2.3, 0, -2.5]], ['N6', [-1.1, 0, -1.2, -1.3, -1.4]],
    ['N7', Array(15).fill(.5)], ['N8', [2, -2, 2, -2, 2, -2, 2, -2]],
  ]
  it.each(cases)('%s identifies its trailing window', (rule, values) => {
    expect(detect(points(values), [rule, rule])).toEqual([{ rule, pointIndices: values.map((_, index) => index) }])
  })
  it('breaks runs at missing values, honors asymmetric limits, and rejects ties on trend rules', () => {
    expect(detect([...points([1, 2]), null, ...points([3, 4, 5, 6])], ['N3'])).toEqual([])
    expect(detect(points([1, 2, 3, 4, 4, 6]), ['N3'])).toEqual([])
    expect(detect([{ ...points([2.2])[0], upper: 2 }], ['N1'])).toHaveLength(1)
  })
})
