import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { calculateStudy } from '../../packages/msa-engine/index.ts'
const fixture = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8').replace(/^\uFEFF/, ''))
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1e-9, String(actual) + ' != ' + expected)
const observations = (source, attr) => source.parts.flatMap((part, i) => source.operators.flatMap((operator, j) =>
  source.cells[i * source.operators.length + j].map((value, trial) => ({
    part, operator, trial: trial + 1, value, ...(attr ? { reference: source.references[i] } : {}),
  }))))
const crossed = fixture('./msa-crossed.json')
for (const [method, field] of [['anova','anova'], ['moyenne_etendue','averageRange']]) {
  const { result } = calculateStudy({ method, observations: observations(crossed, false), tolerance: crossed.tolerance })
  if (result.kind !== 'variable') throw new Error('Invalid method')
  close(result.percentRR, crossed[field].percentRR)
  close(result.percentTolerance, crossed[field].percentTolerance)
  assert.equal(result.ndc, crossed[field].ndc)
  console.log(method, result.percentRR, result.percentTolerance, result.ndc)
}
const attr = fixture('./msa-attribute.json')
const { result } = calculateStudy({ method: 'kappa', observations: observations(attr, true) })
console.log(JSON.stringify(result))
