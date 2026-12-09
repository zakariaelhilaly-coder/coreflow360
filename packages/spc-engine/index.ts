export const engineVersion = '1.0.0'
export type Chart = 'Xbar-R' | 'Xbar-S' | 'I-MR' | 'p' | 'np' | 'c' | 'u'
export type Sample = readonly number[] | { count: number; size: number }
export type Limits = { center: number; lower: number; upper: number }
export type Reference = Readonly<{
  chart: Chart
  size: number
  primary: Limits
  dispersion?: Limits
  sigmaWithin?: number
  version: typeof engineVersion
}>

const d2 = [0, 0, 1.128, 1.693, 2.059, 2.326, 2.534, 2.704, 2.847, 2.970, 3.078]
const d3 = [0, 0, .853, .888, .880, .864, .848, .833, .820, .808, .797]
export const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length
const deviation = (values: readonly number[]) =>
  Math.sqrt(values.reduce((sum, value) => sum + (value - meanValue(values)) ** 2, 0) / (values.length - 1))
const meanValue = mean
const limits = (center: number, sigma: number, floor = -Infinity, ceiling = Infinity): Limits =>
  ({ center, lower: Math.max(floor, center - 3 * sigma), upper: Math.min(ceiling, center + 3 * sigma) })
const isVariables = (chart: Chart) => chart === 'Xbar-R' || chart === 'Xbar-S' || chart === 'I-MR'
const validInteger = (n: number) => Number.isSafeInteger(n) && n > 0

function variables(sample: Sample, size: number): readonly number[] {
  if (!Array.isArray(sample) || sample.length !== size || !sample.every(Number.isFinite)) {
    throw new RangeError('Invalid measurement subgroup')
  }
  return sample
}

function attributes(sample: Sample, chart: Chart, size: number) {
  if (!('count' in sample) || !validInteger(sample.size) || !Number.isSafeInteger(sample.count) ||
    sample.count < 0 || ((chart === 'p' || chart === 'np') && sample.count > sample.size) ||
    ((chart === 'np' || chart === 'c') && sample.size !== size)) {
    throw new RangeError('Invalid attribute count or denominator')
  }
  return sample
}

function dispersion(chart: Chart, values: readonly number[]) {
  return chart === 'Xbar-S' ? deviation(values) : Math.max(...values) - Math.min(...values)
}

// c4(n+2) = c4(n) * n / sqrt((n-1)(n+1)).
function c4(size: number): number {
  let value = size % 2 === 0 ? Math.sqrt(2 / Math.PI) : Math.sqrt(Math.PI) / 2
  for (let n = size % 2 === 0 ? 2 : 3; n < size; n += 2) {
    value *= n / Math.sqrt((n - 1) * (n + 1))
  }
  return value
}

function attributeLimits(chart: Chart, rate: number, size: number): Limits {
  switch (chart) {
    case 'p': return limits(rate, Math.sqrt(rate * (1 - rate) / size), 0, 1)
    case 'np': return limits(size * rate, Math.sqrt(size * rate * (1 - rate)), 0, size)
    case 'c': return limits(rate, Math.sqrt(rate), 0)
    case 'u': return limits(rate, Math.sqrt(rate / size), 0)
    default: throw new RangeError('Not an attribute chart')
  }
}

export function establish(chart: Chart, samples: readonly Sample[], size: number): Reference {
  if (samples.length < 2 || !validInteger(size) ||
    (chart === 'I-MR' && size !== 1) ||
    (chart === 'Xbar-R' && (size < 2 || size >= d2.length)) ||
    (chart === 'Xbar-S' && (size < 2 || size > 1000))) {
    throw new RangeError('Insufficient baseline or unsupported subgroup size')
  }
  if (!isVariables(chart)) {
    const rows = samples.map(sample => attributes(sample, chart, size))
    const count = rows.reduce((sum, row) => sum + row.count, 0)
    const exposure = rows.reduce((sum, row) => sum + row.size, 0)
    return { chart, size, version: engineVersion, primary: attributeLimits(chart, count / (chart === 'c' ? rows.length : exposure), size) }
  }
  const groups = samples.map(sample => variables(sample, size))
  const centers = groups.map(mean)
  const spreads = chart === 'I-MR'
    ? centers.slice(1).map((value, index) => Math.abs(value - centers[index]))
    : groups.map(group => dispersion(chart, group))
  const spreadMean = mean(spreads)
  const constantSize = chart === 'I-MR' ? 2 : size
  const factor = chart === 'Xbar-S' ? c4(size) : d2[constantSize]
  const sigmaWithin = spreadMean / factor
  const spreadSigma = sigmaWithin * (chart === 'Xbar-S' ? Math.sqrt(1 - factor ** 2) : d3[constantSize])
  return {
    chart, size, version: engineVersion, sigmaWithin,
    primary: limits(mean(centers), sigmaWithin / Math.sqrt(size)),
    dispersion: limits(spreadMean, spreadSigma, 0),
  }
}

export function observe(reference: Reference, sample: Sample, previous?: Sample) {
  const { chart, size, primary } = reference
  if (isVariables(chart)) {
    const values = variables(sample, size)
    const value = mean(values)
    const spread = chart === 'I-MR'
      ? previous && Math.abs(value - variables(previous, size)[0])
      : dispersion(chart, values)
    return { value, limits: primary, spread, spreadLimits: reference.dispersion }
  }
  const row = attributes(sample, chart, size)
  const value = chart === 'c' || chart === 'np' ? row.count : row.count / row.size
  return {
    value,
    limits: chart === 'p' || chart === 'u' ? attributeLimits(chart, primary.center, row.size) : primary,
    spread: undefined,
    spreadLimits: undefined,
  }
}

export function capability(values: readonly number[], sigmaWithin: number | undefined, spec: { lower?: number; upper?: number }) {
  const { lower, upper } = spec
  if (values.length < 2 || !values.every(Number.isFinite) ||
    (lower !== undefined && !Number.isFinite(lower)) || (upper !== undefined && !Number.isFinite(upper)) ||
    (lower !== undefined && upper !== undefined && lower >= upper)) {
    throw new RangeError('Invalid capability sample or specification')
  }
  const center = mean(values)
  const width = lower !== undefined && upper !== undefined ? upper - lower : undefined
  const distance = Math.min(lower === undefined ? Infinity : center - lower, upper === undefined ? Infinity : upper - center)
  const overall = deviation(values)
  return {
    cp: sigmaWithin && sigmaWithin > 0 && width !== undefined ? width / (6 * sigmaWithin) : null,
    cpk: sigmaWithin && sigmaWithin > 0 && Number.isFinite(distance) ? distance / (3 * sigmaWithin) : null,
    pp: overall > 0 && width !== undefined ? width / (6 * overall) : null,
    ppk: overall > 0 && Number.isFinite(distance) ? distance / (3 * overall) : null,
  }
}

export function histogram(values: readonly number[], bins: number) {
  if (!validInteger(bins) || bins > 1000 || !values.every(Number.isFinite)) throw new RangeError('Invalid histogram input')
  if (!values.length) return []
  const min = values.reduce((a, b) => Math.min(a, b))
  const max = values.reduce((a, b) => Math.max(a, b))
  if (min === max) return [{ lower: min, upper: max, count: values.length }]
  const width = (max - min) / bins
  const result = Array.from({ length: bins }, (_, index) => ({ lower: min + index * width, upper: index === bins - 1 ? max : min + (index + 1) * width, count: 0 }))
  for (const value of values) result[Math.min(bins - 1, Math.floor((value - min) / width))].count++
  return result
}

export function normality(values: readonly number[]) {
  if (!values.every(Number.isFinite)) throw new RangeError('Invalid normality sample')
  if (values.length < 50) return null
  const center = mean(values)
  const moments = [2, 3, 4].map(power => mean(values.map(value => (value - center) ** power)))
  if (moments[0] === 0) return null
  const skewness = moments[1] / moments[0] ** 1.5
  const excessKurtosis = moments[2] / moments[0] ** 2 - 3
  const statistic = values.length / 6 * (skewness ** 2 + excessKurtosis ** 2 / 4)
  return { method: 'Jarque-Bera asymptotic', statistic, pValue: Math.exp(-statistic / 2), skewness, excessKurtosis }
}

export { detect, type Rule } from './rules.ts'
