export const engineVersion = '1.0.0'

export type Method = 'anova' | 'moyenne_etendue' | 'kappa'
export type Observation = { part: string; operator: string; trial: number; value: number | string; reference?: string }
export type StudyInput = { method: Method; observations: Observation[]; tolerance?: number }

const d2 = [0, 0, 1.128, 1.693, 2.059, 2.326, 2.534, 2.704, 2.847, 2.970, 3.078]
const d3 = [0, 0, .853, .888, .880, .864, .848, .833, .820, .808, .797]
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const range = (values: number[]) => Math.max(...values) - Math.min(...values)
const square = (value: number) => value ** 2
const sumSquares = (values: number[], center: number) => values.reduce((sum, value) => sum + square(value - center), 0)

function design({ method, observations, tolerance }: StudyInput) {
  if (!['anova', 'moyenne_etendue', 'kappa'].includes(method) || !Array.isArray(observations)
      || observations.length > 10000 || (tolerance !== undefined && (!Number.isFinite(tolerance) || tolerance <= 0))) {
    throw new Error('invalid')
  }
  const parts = new Set<string>()
  const operators = new Set<string>()
  const trials = new Set<number>()
  const items = new Map<string, Observation>()
  const references = new Map<string, string>()
  const key = (part: string, operator: string, trial: number) => JSON.stringify([part, operator, trial])
  for (const item of observations) {
    if (!item || typeof item.part !== 'string' || !item.part.trim() || item.part.length > 128
        || typeof item.operator !== 'string' || !item.operator.trim() || item.operator.length > 128
        || !Number.isSafeInteger(item.trial) || item.trial < 1 || item.trial > 10
        || (method === 'kappa'
          ? typeof item.value !== 'string' || !item.value.trim() || item.value.length > 128
          : typeof item.value !== 'number' || !Number.isFinite(item.value))
        || (item.reference !== undefined && (method !== 'kappa' || typeof item.reference !== 'string'
          || !item.reference.trim() || item.reference.length > 128))) throw new Error('invalid')
    const id = key(item.part, item.operator, item.trial)
    if (items.has(id)) throw new Error('duplicate')
    items.set(id, item)
    parts.add(item.part)
    operators.add(item.operator)
    trials.add(item.trial)
    if (item.reference !== undefined) {
      if (references.has(item.part) && references.get(item.part) !== item.reference) throw new Error('referenceConflict')
      references.set(item.part, item.reference)
    }
  }
  if ([parts.size, operators.size, trials.size].some(size => size < 2)
      || parts.size * operators.size * trials.size !== items.size) throw new Error('incomplete')
  if (method === 'moyenne_etendue' && (parts.size > 10 || operators.size > 10)) throw new Error('rangeDesign')
  const cells = [...parts].sort().flatMap(part => [...operators].sort().map(operator => ({
    part, operator, observations: [...trials].sort((a, b) => a - b).map(trial => items.get(key(part, operator, trial))!),
  })))
  return { cells, parts: [...parts].sort(), operators: [...operators].sort(), trials: trials.size, references }
}

function variable(input: StudyInput, layout: ReturnType<typeof design>) {
  const { parts, operators, trials: r } = layout
  const p = parts.length
  const o = operators.length
  const cells = layout.cells.map(cell => {
    const values = cell.observations.map(row => row.value as number)
    return { part: cell.part, operator: cell.operator, values, average: mean(values), range: range(values) }
  })
  const partMeans = parts.map(part => mean(cells.filter(cell => cell.part === part).map(cell => cell.average)))
  const operatorMeans = operators.map(operator => mean(cells.filter(cell => cell.operator === operator).map(cell => cell.average)))
  const grand = mean(partMeans)
  const rangeAverage = mean(cells.map(cell => cell.range))
  const table = [
    { term: 'part', df: p - 1, ss: o * r * sumSquares(partMeans, grand) },
    { term: 'operator', df: o - 1, ss: p * r * sumSquares(operatorMeans, grand) },
    { term: 'interaction', df: (p - 1) * (o - 1), ss: r * cells.reduce((sum, cell, i) =>
      sum + square(cell.average - partMeans[Math.floor(i / o)] - operatorMeans[i % o] + grand), 0) },
    { term: 'repeatability', df: p * o * (r - 1), ss: cells.reduce((sum, cell) => sum + sumSquares(cell.values, cell.average), 0) },
  ].map(row => ({ ...row, ms: row.ss / row.df }))
  const [part, operator, interaction, error] = table.map(row => row.ms)
  const anova = input.method === 'anova'
  const repeatability = anova ? error : square(rangeAverage / d2[r])
  const variance = {
    repeatability,
    operator: Math.max(0, anova ? (operator - interaction) / (p * r)
      : square(range(operatorMeans) / d2[o]) - repeatability / (p * r)),
    interaction: anova ? Math.max(0, (interaction - error) / r) : 0,
    part: anova ? Math.max(0, (part - interaction) / (o * r)) : square(range(partMeans) / d2[p]),
  }
  const reproducibility = variance.operator + variance.interaction
  const rr = repeatability + reproducibility
  const total = rr + variance.part
  if (!Number.isFinite(total) || total <= 0) throw new Error('degenerate')
  const ndc = rr > 0 ? Math.max(1, Math.trunc(1.41 * Math.sqrt(variance.part / rr))) : null
  const xHalfWidth = 3 * rangeAverage / (d2[r] * Math.sqrt(r))
  const rHalfWidth = 3 * rangeAverage * d3[r] / d2[r]
  const percentTolerance = input.tolerance === undefined ? null : 600 * Math.sqrt(rr) / input.tolerance
  if ((ndc !== null && !Number.isSafeInteger(ndc)) || !Number.isFinite(grand)
      || table.some(row => !Number.isFinite(row.ss))
      || !Number.isFinite(xHalfWidth) || !Number.isFinite(rHalfWidth)
      || (percentTolerance !== null && !Number.isFinite(percentTolerance))) throw new Error('degenerate')
  return {
    kind: 'variable' as const, variance, reproducibility, rr, total, ndc, percentTolerance,
    percentRR: 100 * Math.sqrt(rr / total), anova: anova ? table : [],
    contributions: Object.entries(variance).map(([term, value]) => ({ term, percent: 100 * value / total })),
    cells, partMeans: parts.map((name, i) => ({ name, value: partMeans[i] })),
    operatorMeans: operators.map((name, i) => ({ name, value: operatorMeans[i] })),
    limits: { x: [grand - xHalfWidth, grand, grand + xHalfWidth], r: [Math.max(0, rangeAverage - rHalfWidth), rangeAverage, rangeAverage + rHalfWidth] },
  }
}

function attributes({ cells, parts, operators, trials, references }: ReturnType<typeof design>) {
  const byPart = parts.map(part => cells.filter(cell => cell.part === part))

  function countLabels(values: string[]) {
    const counts = new Map<string, number>()
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
    return counts
  }
  const categories = countLabels(cells.flatMap(cell => cell.observations.map(row => row.value as string)))

  function agreement(groups: string[][]) {
    if (!groups.length) return { samples: 0, percent: null, kappa: null }
    const n = groups[0].length
    const observed = mean(groups.map(group => [...countLabels(group).values()]
      .reduce((sum, count) => sum + count * (count - 1), 0) / (n * (n - 1))))
    const votes = groups.flat()
    const expected = [...countLabels(votes).values()].reduce((sum, count) => sum + square(count / votes.length), 0)
    return {
      samples: groups.length, percent: 100 * groups.filter(group => new Set(group).size === 1).length / groups.length,
      kappa: expected === 1 ? null : (observed - expected) / (1 - expected),
    }
  }

  function againstReference(selected: typeof cells) {
    const pairs = selected.flatMap(cell => {
      const reference = references.get(cell.part)
      return reference === undefined ? [] : cell.observations.map(row => ({ reference, value: row.value as string }))
    })
    if (!pairs.length) return { samples: 0, percent: null, kappa: null }
    const observed = pairs.filter(pair => pair.value === pair.reference).length / pairs.length
    const ratings = countLabels(pairs.map(pair => pair.value))
    const standards = countLabels(pairs.map(pair => pair.reference))
    const expected = [...ratings].reduce((sum, [label, count]) => sum
      + count * (standards.get(label) ?? 0) / square(pairs.length), 0)
    return { samples: pairs.length, percent: 100 * observed, kappa: expected === 1 ? null : (observed - expected) / (1 - expected) }
  }
  return {
    kind: 'attribute' as const,
    agreement: operators.flatMap(operator => {
      const selected = cells.filter(cell => cell.operator === operator)
      return [
        { term: 'within', operator, ...agreement(selected.map(cell => cell.observations.map(row => row.value as string))) },
        { term: 'reference', operator, ...againstReference(selected) },
      ]
    }).concat([
      { term: 'between', operator: '', ...agreement(byPart.flatMap(group => Array.from({ length: trials },
        (_, trial) => group.map(cell => cell.observations[trial].value as string)))) },
      { term: 'reference', operator: '', ...againstReference(cells) },
    ]),
    missingReferences: parts.length - references.size,
    categoryCounts: [...categories.keys()].sort().map(name => ({ name, count: categories.get(name)! })),
  }
}

export function calculateStudy(input: StudyInput) {
  const layout = design(input)
  return {
    engineVersion, method: input.method,
    parameters: { parts: layout.parts.length, operators: layout.operators.length, trials: layout.trials, tolerance: input.tolerance ?? null },
    result: input.method === 'kappa' ? attributes(layout) : variable(input, layout),
  }
}

export type Calculation = ReturnType<typeof calculateStudy>
