import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Snapshot } from '@/services/coherence/contracts'
import { loadQualitySnapshot } from '@/services/coherence/source'
import type { AccessContext } from '@/services/permissions/access'
import { IntelligenceDashboard } from './intelligence'

export function IntelligenceWorkspace({ context }: { context: AccessContext }) {
  const { i18n } = useTranslation()
  const en = i18n.language?.startsWith('en')
  const [request, setRequest] = useState(0)
  const [result, setResult] = useState<{ request: number; data: Snapshot | null }>()
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') setRequest(value => value + 1) }
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 60_000)
    return () => { window.removeEventListener('focus', refresh); window.clearInterval(timer) }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    void loadQualitySnapshot(context, controller.signal).then(
      data => { if (!controller.signal.aborted) setResult({ request, data }) },
      () => { if (!controller.signal.aborted) setResult({ request, data: null }) },
    )
    return () => controller.abort()
  }, [context, request])
  if (result?.request !== request) return <p role="status">{en ? 'Loading quality evidence…' : 'Chargement des preuves qualité…'}</p>
  if (!result.data) return <div role="alert">{en ? 'Quality data unavailable for this scope.' : 'Données qualité indisponibles dans ce périmètre.'}
    <button type="button" onClick={() => setRequest(value => value + 1)}>{en ? 'Retry' : 'Réessayer'}</button></div>
  return <IntelligenceDashboard snapshot={result.data} />
}
