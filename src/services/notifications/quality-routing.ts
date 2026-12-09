import type { Evaluation } from '@/services/coherence/contracts'

export function evaluateSignalRouting(
  rule: string | null,
  station: string | null,
  routing: { permitted: boolean; complete: boolean; rules: { type: string | null; level: number; station: string | null }[] },
): Evaluation {
  if (!routing.permitted) return 'denied'
  if (!routing.complete || !station || rule !== 'point_hors_limite') return 'insufficient'
  return routing.rules.some(item => item.type === 'signal_spc' && item.level === 1
    && (item.station === null || item.station === station)) ? 'pass' : 'fail'
}
