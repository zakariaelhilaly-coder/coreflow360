import { detect, observe, type Reference, type Rule, type Sample } from '../../../packages/spc-engine/index.ts'

export const ruleExplanation: Record<Rule, readonly [string,string]> = {
  WE1: ['Point au-delà d’une limite de contrôle', 'Point outside a control limit'],
  WE2: ['Deux points sur trois au-delà de 2σ du même côté', 'Two of three points beyond 2σ on the same side'],
  WE3: ['Quatre points sur cinq au-delà de 1σ du même côté', 'Four of five points beyond 1σ on the same side'],
  WE4: ['Huit points du même côté de la ligne centrale', 'Eight points on the same side of the center line'],
  N1: ['Point au-delà d’une limite de contrôle', 'Point outside a control limit'],
  N2: ['Neuf points du même côté de la ligne centrale', 'Nine points on the same side of the center line'],
  N3: ['Six points strictement croissants ou décroissants', 'Six strictly increasing or decreasing points'],
  N4: ['Quatorze points aux variations alternées', 'Fourteen points with alternating changes'],
  N5: ['Deux points sur trois au-delà de 2σ du même côté', 'Two of three points beyond 2σ on the same side'],
  N6: ['Quatre points sur cinq au-delà de 1σ du même côté', 'Four of five points beyond 1σ on the same side'],
  N7: ['Quinze points à moins de 1σ de la ligne centrale', 'Fifteen points within 1σ of the center line'],
  N8: ['Huit points hors de la zone 1σ, des deux côtés', 'Eight points outside the 1σ zone, on both sides'],
}
export const ruleSeverity = (rule: Rule) => rule === 'N1' || rule === 'WE1' ? 'limit' as const : 'sequence' as const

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
