import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { loadPPAPApprovals } from '@/features/ppap/ppap-service'
import { ppapElementByNumber } from './ppap-catalog'
import { PpapStatus, ProofDetails, VersionDownload } from './ppap-documents'
import { DraftFields, SubmissionPanel, SubmissionValues, type DraftField } from './ppap-submission-fields'
import { getPpapEvidenceStatus, type PpapApproval, type PpapDossier, type PpapVersion } from './ppap-types'

const feedbackFields: readonly DraftField[] = [
  { label: 'ppapDeliveryComment', kind: 'long' },
  { label: 'ppapDeliveryReservations', kind: 'long' },
  { label: 'ppapDeliveryProof' },
]

function DocumentLinks({ dossier, version, previewOnly, applicableOnly = false }: {
  dossier: PpapDossier; version: PpapVersion; previewOnly: boolean; applicableOnly?: boolean
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const elements = dossier.elements.filter(element =>
    element.version_id === version.id && element.proofs.length && (!applicableOnly || element.applicabilite))
  if (!elements.length) return <p>{t(applicableOnly ? 'ppapDeliveryEmptyDocuments' : 'ppapNoProof')}</p>
  return <ul className="ppap-document-links">{elements.map(element => <li key={element.id}>
    <header>
      <h4>{ppapElementByNumber.get(element.numero)?.[language] ?? t('ppapElementNumber', { number: element.numero })}</h4>
      <PpapStatus value={getPpapEvidenceStatus(element)} />
    </header>
    <ul>{element.proofs.map(proof => <li key={proof.version_document_id}>
      <ProofDetails proof={proof} elementNumber={element.numero} previewOnly={previewOnly} />
    </li>)}</ul>
  </li>)}</ul>
}

export function CustomerSubmission({ dossier, version, previewOnly, editable, active }: {
  dossier: PpapDossier; version?: PpapVersion; previewOnly: boolean; editable: boolean; active: boolean
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<Record<string, string>>({})
  if (!active) return null
  return <section className="ppap-submission-view">
    <header className="ppap-submission-heading"><h2>{t('ppapCustomerSubmission')}</h2></header>
    <SubmissionPanel title={t('ppapIdentification')}>
      <SubmissionValues entries={[
        ['ppapCustomer', dossier.project?.client],
        ['ppapReference', dossier.document?.libelle],
        ['ppapLevel', t('ppapLevelLabel', { level: dossier.niveau })],
        ['ppapPswSelectedVersion', version ? `v${version.numero}` : undefined],
      ]} />
      {version && <div className="ppap-version-info"><span>{t('ppapVersionStatus')}</span><PpapStatus value={version.statut} /></div>}
      <Button type="button" variant="outline" disabled aria-describedby="ppap-delivery-reason">{t('ppapDeliverySend')}</Button>
      <p id="ppap-delivery-reason">{t('ppapDeliveryUnavailable')}</p>
    </SubmissionPanel>
    <SubmissionPanel title={t('ppapDeliveryDocuments')}>
      <p>{t('ppapDeliveryDocumentsHint')}</p>
      {version ? <DocumentLinks dossier={dossier} version={version} previewOnly={previewOnly} applicableOnly />
        : <p className="ppap-notice">{t('ppapDeliveryNoSelection')}</p>}
    </SubmissionPanel>
    <SubmissionPanel title={t('ppapClientDecision')}>
      <p>{t('ppapDeliveryDecisionSeparate')}</p>
      <p className="ppap-notice">{t('ppapDeliveryDecisionMissing')}</p>
      <h4>{t('ppapDeliveryNotes')}</h4>
      <p>{t(!version ? 'ppapDeliveryPrepareVersion' : editable ? 'ppapDraftNotice' : 'ppapDraftReadOnly')}</p>
      <div className="ppap-form-grid ppap-submission-fields">
        <DraftFields fields={feedbackFields} values={draft} onChange={editable && version
          ? (field, value) => setDraft(previous => ({ ...previous, [field]: value }))
          : undefined} />
      </div>
      <div className="ppap-submission-fields">
        <Button type="button" variant="outline" disabled aria-describedby="ppap-decision-reason">{t('ppapDeliveryRecordDecision')}</Button>
        <p id="ppap-decision-reason">{t('ppapDeliveryRecordReason')}</p>
      </div>
    </SubmissionPanel>
  </section>
}

export function PpapHistory({ dossier, version, setVersionId, previewOnly }: {
  dossier: PpapDossier; version?: PpapVersion; setVersionId: (id: string) => void; previewOnly: boolean
}) {
  const { t } = useTranslation()
  return <section className="ppap-submission-view">
    <header className="ppap-submission-heading"><h2>{t('ppapHistory')}</h2></header>
    <SubmissionPanel title={t('ppapHistoryVersions')}>
      {dossier.versionIsAmbiguous && <p className="ppap-notice">{t('ppapVersionAmbiguous')}</p>}
      {dossier.versions.length ? <ul className="ppap-version-history">{dossier.versions.map(item => <li key={item.id}>
        <Button type="button" variant="outline" aria-pressed={item.id === version?.id}
          onClick={() => setVersionId(item.id)}>{t('ppapHistorySelect', { number: item.numero })}</Button>
        <PpapStatus value={item.statut} />
        <span>{t('ppapProofCount', { count: item.proofsCount })}</span>
        <small>{t('ppapLastModifiedUnavailable')}</small>
      </li>)}</ul> : <p>{t('ppapNoVersion')}</p>}
      {version && <div className="ppap-submission-fields">
        <VersionDownload key={version.id} version={version} previewOnly={previewOnly}
          filename={`${dossier.document?.libelle || 'ppap'}-v${version.numero}`} />
      </div>}
    </SubmissionPanel>
    <SubmissionPanel title={t('ppapHistoryWorkflow')}>
      {version ? <InternalDecisions key={version.id} versionId={version.id} /> : <p>{t('ppapHistorySelectHint')}</p>}
      <p className="ppap-muted">{t('ppapHistoryScope')}</p>
    </SubmissionPanel>
    {version && <SubmissionPanel title={t('ppapHistoryProofLinks')}>
      <DocumentLinks dossier={dossier} version={version} previewOnly={previewOnly} />
    </SubmissionPanel>}
  </section>
}

function InternalDecisions({ versionId }: { versionId: string }) {
  const { t, i18n } = useTranslation()
  const [state, setState] = useState<PpapApproval[] | 'error'>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    void loadPPAPApprovals(versionId).then(
      result => { if (active) setState(result) },
      () => { if (active) setState('error') },
    )
    return () => { active = false }
  }, [versionId, revision])

  if (!state) return <p role="status">{t('ppapHistoryLoading')}</p>
  if (state === 'error') return <div role="alert">
    <p>{t('ppapHistoryError')}</p>
    <Button type="button" variant="outline" onClick={() => { setState(undefined); setRevision(value => value + 1) }}>{t('ppapRetry')}</Button>
  </div>
  if (!state.length) return <p>{t('ppapHistoryEmpty')}</p>
  const formatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  return <ul className="ppap-version-history">{state.map(item => <li key={item.id}>
    <strong>{t(item.etape === 'verification' ? 'ppapPswReview' : 'ppapPswApprove')}</strong>
    <span>{t(item.decision === 'accepte' ? 'ppapHistoryAccepted' : 'ppapHistoryRejected')}</span>
    <time dateTime={item.date_decision}>{formatter.format(new Date(item.date_decision))}</time>
  </li>)}</ul>
}
