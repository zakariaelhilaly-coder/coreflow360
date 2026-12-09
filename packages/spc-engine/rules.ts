export type Rule = 'WE1' | 'WE2' | 'WE3' | 'WE4' |
  'N1' | 'N2' | 'N3' | 'N4' | 'N5' | 'N6' | 'N7' | 'N8'

type Point = { value: number; center: number; sigma: number; lower: number; upper: number }
const sameSide = (values: readonly number[]) => values.every(v => v > 0) || values.every(v => v < 0)
const beyondOnOneSide = (values: readonly number[], zone: number, count: number) =>
  values.filter(v => v > zone).length >= count || values.filter(v => v < -zone).length >= count
const steps = (values: readonly number[]) => values.slice(1).map((value, index) => Math.sign(value - values[index]))
const rules: Record<Rule, { window: number; match: (z: readonly number[], point: Point) => boolean }> = {
  WE1: { window: 1, match: (_, point) => point.value < point.lower || point.value > point.upper },
  WE2: { window: 3, match: z => beyondOnOneSide(z, 2, 2) },
  WE3: { window: 5, match: z => beyondOnOneSide(z, 1, 4) },
  WE4: { window: 8, match: sameSide },
  N1: { window: 1, match: (_, point) => point.value < point.lower || point.value > point.upper },
  N2: { window: 9, match: sameSide },
  N3: { window: 6, match: z => sameSide(steps(z)) },
  N4: { window: 14, match: z => steps(z).every((step, index, all) => step !== 0 && (index === 0 || step === -all[index - 1])) },
  N5: { window: 3, match: z => beyondOnOneSide(z, 2, 2) },
  N6: { window: 5, match: z => beyondOnOneSide(z, 1, 4) },
  N7: { window: 15, match: z => z.every(value => Math.abs(value) < 1) },
  N8: { window: 8, match: z => z.every(value => Math.abs(value) > 1) && z.some(value => value > 0) && z.some(value => value < 0) },
}

export function detect(points: readonly (Point | null)[], enabled: readonly Rule[]) {
  const point = points.at(-1)
  if (!point) return []
  return [...new Set(enabled)].flatMap(rule => {
    const { window, match } = rules[rule]
    const trailing = points.slice(-window)
    if (trailing.length !== window || trailing.some(p => p === null || (window > 1 && !(p.sigma > 0)))) return []
    const z = trailing.map(p => p && p.sigma > 0 ? (p.value - p.center) / p.sigma : 0)
    return match(z, point) ? [{ rule, pointIndices: trailing.map((_, index) => points.length - window + index) }] : []
  })
}
