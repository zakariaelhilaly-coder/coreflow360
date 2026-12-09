import { useEffect, useState } from 'react'
import type { AccessContext } from '@/services/permissions/access'
import type { ProjectStatuses } from '@/services/workspace/project-statuses'

export function useProjectStatuses(contexts: AccessContext[], enabled: boolean) {
  const [result, setResult] = useState<{ contexts: AccessContext[]; data: ProjectStatuses | undefined }>()
  useEffect(() => {
    if (!enabled || !contexts.some(context => context.projet_id)) return
    const controller = new AbortController()
    void import('@/services/workspace/project-statuses').then(service => {
      if (controller.signal.aborted) return undefined
      return service.loadProjectStatuses(contexts, controller.signal)
    }).then(
      data => { if (!controller.signal.aborted) setResult({ contexts, data }) },
      () => { if (!controller.signal.aborted) setResult({ contexts, data: undefined }) },
    )
    return () => controller.abort()
  }, [contexts, enabled])
  return enabled && result?.contexts === contexts ? result.data : undefined
}
