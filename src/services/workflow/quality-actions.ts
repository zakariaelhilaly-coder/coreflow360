import type { Snapshot } from '@/services/coherence/contracts'
import { evaluate } from '@/services/coherence/evaluate'

export function qualityActions(snapshot: Snapshot, findings = evaluate(snapshot)) {
  return findings.filter(finding => finding.state === 'fail' && finding.object).map(finding => ({
    code: finding.code, source: finding.object!, module: finding.module, priority: finding.severity,
    project: snapshot.scope.project, due: finding.object!.due ?? null, owner: finding.object!.owner,
  })).sort((a, b) => Number(b.priority === 'critical') - Number(a.priority === 'critical')
    || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.source.id.localeCompare(b.source.id))
}
