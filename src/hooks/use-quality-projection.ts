import { useEffect, useState } from 'react'
import type { Snapshot } from '@/services/coherence/contracts'
import type { AccessContext } from '@/services/permissions/access'

export function useQualityProjection(context: AccessContext | undefined, enabled: boolean) {
  const [request, setRequest] = useState(0)
  const [resolved, setResolved] = useState<{ context: AccessContext; request: number; snapshot: Snapshot | null }>()
  useEffect(() => {
    if (!context || !enabled) return
    const controller = new AbortController()
    void import('@/services/coherence/source').then(service => {
      if (controller.signal.aborted) return null
      return service.loadQualitySnapshot(context, controller.signal)
    }).then(
      snapshot => { if (!controller.signal.aborted) setResolved({ context, request, snapshot }) },
      () => { if (!controller.signal.aborted) setResolved({ context, request, snapshot: null }) },
    )
    return () => controller.abort()
  }, [context, enabled, request])
  const snapshot = enabled && resolved?.context === context && resolved?.request === request ? resolved.snapshot : undefined
  return { snapshot, retry: () => setRequest(value => value + 1) }
}
