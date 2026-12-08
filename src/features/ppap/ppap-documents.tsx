import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadPPAPProof } from '@/features/ppap/ppap-service'
import { displayPpapStatus } from './ppap-catalog'
import type { PpapProof, PpapVersionRow } from './ppap-types'

export function PpapStatus({ value }: { value: string }) {
  const { t } = useTranslation()
  const slug = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_')
  return <span className={`ppap-status ppap-status-${slug || 'unknown'}`}>{displayPpapStatus(value, t)}</span>
}

export function VersionDownload({ version, filename, previewOnly }: {
  version?: PpapVersionRow | null
  filename: string
  previewOnly: boolean
}) {
  const { t } = useTranslation()
  const [downloading, setDownloading] = useState(false)
  const [failed, setFailed] = useState(false)
  if (previewOnly || !version?.fichier) {
    return <p>{t(previewOnly ? 'ppapPreviewDownloadDisabled' : 'ppapProofFileUnavailable')}</p>
  }
  const versionId = version.id
  async function download() {
    setDownloading(true)
    setFailed(false)
    try {
      const blob = await downloadPPAPProof(versionId)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setFailed(true)
    } finally {
      setDownloading(false)
    }
  }
  return <>
    <Button type="button" variant="outline" className="ppap-download-proof" disabled={downloading} onClick={() => void download()}>
      <Download size={15} />{t(downloading ? 'ppapDownloading' : 'ppapDownloadSecure')}
    </Button>
    {failed && <p className="ppap-error-inline" role="alert">{t('ppapDownloadFailed')}</p>}
  </>
}

export function ProofDetails({ proof, previewOnly, elementNumber }: {
  proof: PpapProof
  previewOnly: boolean
  elementNumber: number
}) {
  const { t } = useTranslation()
  return <details className="ppap-proof-detail">
    <summary><FileText size={14} />{proof.document?.libelle ?? t('ppapProofMetadataUnavailable')}<span>
      {proof.version ? `v${proof.version.numero} · ${displayPpapStatus(proof.version.statut, t)}` : t('ppapUnavailable')}
    </span></summary>
    <dl><div><dt>{t('ppapDocumentType')}</dt><dd>{proof.document?.type ?? t('ppapUnavailable')}</dd></div></dl>
    <VersionDownload version={proof.version} previewOnly={previewOnly} filename={proof.document?.libelle || `preuve-ppap-element-${elementNumber}`} />
  </details>
}
