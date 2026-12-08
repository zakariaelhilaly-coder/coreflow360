import { describe, expect, it } from 'vitest'
import { calculateStudy, type Observation } from '../../../packages/msa-engine'
import crossed from '../../../tests/reference-data/msa-crossed.json'
import attributes from '../../../tests/reference-data/msa-attribute.json'

const numeric: Observation[] = crossed.cells.flatMap((cell, index) => cell.map((value, trial) => ({
  part: crossed.parts[Math.floor(index / 2)], operator: crossed.operators[index % 2], trial: trial + 1, value,
})))
const categorical: Observation[] = attributes.cells.flatMap((cell, index) => cell.map((value, trial) => ({
  part: attributes.parts[Math.floor(index / 2)], operator: attributes.operators[index % 2], trial: trial + 1,
  value, reference: attributes.references[Math.floor(index / 2)],
})))

function near(actual: number | null, expected: number, tolerance: number) {
  expect(actual).not.toBeNull()
  expect(Math.abs(actual! - expected)).toBeLessThanOrEqual(tolerance)
}

describe('MSA engine against independently derived fixtures', () => {
  it.each([
    ['anova', crossed.anova],
    ['moyenne_etendue', crossed.averageRange],
  ] as const)('%s matches variance components, %R&R, tolerance and ndc', (method, expected) => {
    const input = { method, observations: numeric, tolerance: crossed.tolerance }
    const output = calculateStudy(input)
    const value = output.result
    if (value.kind !== 'variable') throw new Error('wrong result')
    expect(value.ndc).toBe(expected.ndc)
    Object.values(value.variance).forEach((actual, index) => near(actual, expected.variance[index], crossed.absoluteTolerance))
    near(value.percentRR, expected.percentRR, crossed.absoluteTolerance)
    near(value.percentTolerance, expected.percentTolerance, crossed.absoluteTolerance)
    near(value.contributions.reduce((sum, row) => sum + row.percent, 0), 100, crossed.absoluteTolerance)
    expect(value.limits.r[0]).toBe(0)
    expect(value.limits.r[1]).toBe(2)
    if (method === 'anova') expect(value.anova.map(row => row.ss)).toEqual(crossed.anova.ss)
    expect(calculateStudy({ ...input, observations: [...numeric].reverse() })).toEqual(output)
  })

  it('matches independently counted agreement and Kappa', () => {
    const value = calculateStudy({ method: 'kappa', observations: categorical }).result
    if (value.kind !== 'attribute') throw new Error('wrong result')
    const expected = [attributes.expected.withinA, attributes.expected.withinB,
      attributes.expected.between, attributes.expected.reference]
    const actual = value.agreement.filter(row => row.term !== 'reference' || row.operator === '')
    actual.forEach((row, index) => {
      near(row.percent, expected[index].percent, attributes.absoluteTolerance)
      near(row.kappa, expected[index].kappa, attributes.absoluteTolerance)
    })
    expect(value.missingReferences).toBe(0)
  })

  it('refuses incomplete, duplicate and constant plans', () => {
    expect(() => calculateStudy({ method: 'anova', observations: numeric.slice(1) })).toThrow('incomplete')
    expect(() => calculateStudy({ method: 'anova', observations: [...numeric, numeric[0]] })).toThrow('duplicate')
    expect(() => calculateStudy({ method: 'anova', observations: numeric.map(row => ({ ...row, value: 5 })) })).toThrow('degenerate')
    expect(() => calculateStudy({ method: 'anova', observations: numeric.map(row => ({ ...row, value: Infinity })) })).toThrow('invalid')
  })

  it('distinguishes missing references and undefined Kappa from zero agreement', () => {
    const observations = categorical.map(row => ({ ...row, reference: row.part === 'P4' ? '1' : undefined, value: '1' }))
    const value = calculateStudy({ method: 'kappa', observations }).result
    if (value.kind !== 'attribute') throw new Error('wrong result')
    expect(value.missingReferences).toBe(3)
    expect(value.agreement.find(row => row.term === 'reference' && row.operator === '')).toMatchObject({
      samples: 4, percent: 100, kappa: null,
    })
    expect(() => calculateStudy({ method: 'kappa', observations: observations.map((row, index) =>
      index === observations.length - 1 ? { ...row, reference: '0' } : row) })).toThrow('referenceConflict')
  })
})
