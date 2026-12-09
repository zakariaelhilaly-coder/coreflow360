import { criteria, modules, type Criterion, type Snapshot } from './contracts'

export function evaluate(snapshot: Snapshot) {
  const nodes = new Map(snapshot.nodes.map(node => [node.id, node]))
  return (Object.keys(criteria) as Criterion[]).flatMap(code => {
    const [module, severity] = criteria[code]
    const availability = snapshot.availability[module]
    const checks = snapshot.checks.filter(check => check.code === code)
    const context = { code, module, severity, scope: snapshot.scope, evaluatedAt: snapshot.evaluatedAt }
    if (availability === 'denied' || availability === 'unavailable' || !checks.length) {
      return [{ ...context, state: availability === 'available' ? 'insufficient' as const : availability,
        object: undefined, proof: [] }] as Finding[]
    }
    return checks.map(check => ({ ...context, state: check.state, object: nodes.get(check.object),
      proof: check.proof.flatMap(id => nodes.get(id) ?? []) })) as Finding[]
  })
}

type Finding = Pick<Snapshot, 'scope' | 'evaluatedAt'> & {
  code: Criterion
  module: typeof modules[number]
  severity: 'critical' | 'high'
  state: Snapshot['checks'][number]['state']
  object: Snapshot['nodes'][number] | undefined
  proof: Snapshot['nodes']
}

export function readiness(snapshot: Snapshot, findings = evaluate(snapshot)) {
  return modules.map(module => {
    const applicable = findings.filter(finding => finding.module === module && finding.state !== 'not-applicable')
    const measured = applicable.filter(finding => finding.state === 'pass' || finding.state === 'fail')
    const numerator = measured.filter(finding => finding.state === 'pass').length
    return { module, numerator, denominator: measured.length, criteria: applicable.length,
      freshness: snapshot.evaluatedAt, weight: 1,
      score: measured.length && measured.length === applicable.length ? Math.round(100 * numerator / measured.length) : null,
      blockers: measured.filter(finding => finding.state === 'fail' && finding.severity === 'critical') }
  })
}
