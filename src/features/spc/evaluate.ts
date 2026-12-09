import { detect, observe, type Reference, type Rule, type Sample } from '../../../packages/spc-engine/index.ts'

export const allRules: Rule[] = ['WE1', 'WE2', 'WE3', 'WE4', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8']

export function evaluateSeries(reference: Reference, samples: readonly (Sample | null)[], rules: readonly Rule[]) {
  const points = samples.map((sample, index) => {
    if (sample === null) return null
    return observe(reference, sample, samples[index - 1] ?? undefined)
  })
  const standardized = points.map(point => {
    if (!point) return null
    const size = reference.size
    const sigma = reference.sigmaWithin !== undefined ? reference.sigmaWithin / Math.sqrt(size) : 0
    return { ...point.limits, value: point.value, sigma }
  })
  const recent = standardized.slice(-15)
  const primary = detect(recent, rules).map(signal => ({
    ...signal, series: 'primary', pointIndices: signal.pointIndices.map(index => index + standardized.length - recent.length),
  }))
  const last = points.at(-1)
  const dispersion = last?.spreadLimits && last.spread !== undefined
    ? detect([{ ...last.spreadLimits, value: last.spread, sigma: 0 }], rules.filter(rule => rule === 'N1' || rule === 'WE1'))
      .map(signal => ({ ...signal, series: 'dispersion', pointIndices: [points.length - 1] }))
    : []
  return { points, signals: [...primary, ...dispersion] }
}
