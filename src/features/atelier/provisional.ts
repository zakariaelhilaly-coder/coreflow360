import { evaluateSeries } from '@/features/spc/evaluate'
import { engineVersion, mean } from '../../../packages/spc-engine/index.ts'
import { measurementSchema, permitSchema, sampleSchema, scopeSchema, type Measurement, type Permit, type Scope } from '@/offline/sync/contracts'

// Proposed maximum lifetime. The earlier expiry of either actual proof always wins.
const leaseMilliseconds = 5 * 60_000

export function sameScope(left: Scope, right: Scope) {
  return left.actor === right.actor && left.company === right.company && left.site === right.site && left.project === right.project
}

export function mayCapture(permit: Permit, scope: Scope, time: number) {
  if (!permitSchema.safeParse(permit).success || !scopeSchema.safeParse(scope).success || !Number.isFinite(time)) return false
  const evaluated = Date.parse(permit.evaluatedAt)
  const proof = permit.qualification
  return sameScope(scope, permit.scope) && evaluated <= time && time < evaluated + leaseMilliseconds
    && (!permit.reference || (permit.reference.version === permit.engine && permit.reference.chart === permit.chart
      && permit.reference.size === permit.size))
    && permit.engine === engineVersion && proof.status === 'accepte' && !proof.restrictions?.trim()
    && [proof.calibrationExpiresAt, proof.studyExpiresAt].every(expiry => expiry === null || time < Date.parse(expiry))
}

export function provisionalPoint(permit: Permit, input: unknown) {
  const sample = sampleSchema.parse(input)
  const variable = ['Xbar-R','Xbar-S','I-MR'].includes(permit.chart)
  if (Array.isArray(sample)) {
    if (!variable || sample.length !== permit.size) throw new Error('invalid-sample')
    return mean(sample)
  }
  if (variable || (['p','np'].includes(permit.chart) && sample.count > sample.size)
    || (['np','c'].includes(permit.chart) && sample.size !== permit.size)) throw new Error('invalid-sample')
  return ['np','c'].includes(permit.chart) ? sample.count : sample.count / sample.size
}

export function pointSignals(permit: Permit, sample: Measurement['sample']) {
  if (permit.reference?.version !== engineVersion || !permit.rules) return undefined
  return evaluateSeries({ ...permit.reference, version: engineVersion }, [sample], permit.rules).signals.map(signal => signal.series + ':' + signal.rule)
}

export function makeMeasurement(permit: Permit, input: unknown, scope: Scope, time: number): Measurement {
  if (!mayCapture(permit, scope, time)) throw new Error('qualification-unavailable')
  provisionalPoint(permit, input)
  return measurementSchema.parse({ syncId: crypto.randomUUID(), configurationId: permit.configuration,
    lineId: permit.line, orderId: permit.order, instrumentId: permit.instrument, measuredAt: new Date(time).toISOString(),
    unit: permit.unit, sample: input })
}
