import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ppapStatusLabels } from './ppap-catalog'
import { DraftFields, SubmissionPanel, SubmissionValues, type DraftField } from './ppap-submission-fields'
import { getPpapEvidenceStatus, type PpapDossier, type PpapVersion } from './ppap-types'

const identificationFields: readonly DraftField[] = [
  { label: 'ppapDesignRevision' },
  { label: 'ppapSupplier' },
  { label: 'ppapManufacturingSite' },
  { label: 'ppapSubmissionReason' },
  { label: 'ppapSubmissionDate', kind: 'date' },
]

const resultCategories = [
  { number: 9, label: 'ppapPswDimensional' },
  { number: 10, label: 'ppapPswTests' },
  { number: 11, label: 'ppapPswStudies' },
]

const resultFields: readonly DraftField[] = [
  ...resultCategories.map(({ label }) => ({ label, kind: 'long' as const })),
  { label: 'ppapPswDeviations', kind: 'long' },
  { label: 'ppapComments', kind: 'long' },
  { label: 'ppapPswDeclaration', kind: 'long' },
]

const workflowSteps = ['ppapPswPrepare', 'ppapPswReview', 'ppapPswApprove', 'ppapPswPublish']
const pswActions = [
  ['ppapPswGenerate', 'ppapPswGenerateReason'],
  ['ppapPswVerify', 'ppapPswVerifyReason'],
  ['ppapPswSign', 'ppapPswSignReason'],
  ['ppapPswDownload', 'ppapPswDownloadReason'],
] as const

export function PswWorkspace({ dossier, version, editable, active }: {
  dossier: PpapDossier
  version?: PpapVersion
  editable: boolean
  active: boolean
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [showPreview, setShowPreview] = useState(false)
  const edit = editable ? (field: string, value: string) => setDraft(previous => ({ ...previous, [field]: value })) : undefined
  const identification = [
    ['ppapReference', dossier.document?.libelle],
    ['ppapPartReference', dossier.product?.reference],
    ['ppapPartName', dossier.product?.designation],
    ['ppapCustomer', dossier.project?.client],
    ['ppapLevel', t('ppapLevelLabel', { level: dossier.niveau })],
    ['ppapPswSelectedVersion', version ? `v${version.numero}` : null],
  ] as const

  const evidence = <>
    {version ? <p>{t('ppapProofCount', { count: version.proofsCount })}</p> : <p>{t('ppapEmptyElements')}</p>}
    <ul className="ppap-psw-evidence">{resultCategories.map(({ number, label }) => {
      const element = dossier.elements.find(item => item.version_id === version?.id && item.numero === number)
      return <li key={number}>
        <strong>{t(label)}</strong>
        <span>{t(ppapStatusLabels[getPpapEvidenceStatus(element)]!)}</span>
        {element?.proofs.length ? <ul>{element.proofs.map(proof => <li key={proof.version_document_id}>
          {proof.document?.libelle ?? t('ppapProofMetadataUnavailable')}
          {proof.version && ` · v${proof.version.numero}`}
        </li>)}</ul> : null}
      </li>
    })}</ul>
    <p>{t('ppapPswProofNote')}</p>
  </>

  const printable = <>
    <header><p className="ppap-psw-draft-mark">{t('ppapPswDraft')}</p><h2>{t('ppapPswHeading')}</h2></header>
    <section><h3>{t('ppapIdentification')}</h3>
      <SubmissionValues entries={[...identification, ...identificationFields.map(({ label }) => [label, draft[label]] as const)]} />
    </section>
    <section><h3>{t('ppapPswResults')}</h3>
      <SubmissionValues entries={resultFields.map(({ label }) => [label, draft[label]])} />
    </section>
    <section><h3>{t('ppapPswProofs')}</h3>{evidence}</section>
    <p>{t('ppapPswSignatureUnavailable')}</p>
  </>

  return <section hidden={!active} className="ppap-submission-view">
    <header className="ppap-submission-heading"><h2>{t('ppapPswHeading')}</h2><p className="ppap-psw-draft-mark">{t('ppapPswDraft')}</p></header>
    <p className="ppap-notice">{t(editable ? 'ppapDraftNotice' : 'ppapDraftReadOnly')}</p>
    <SubmissionPanel title={t('ppapIdentification')}>
      <SubmissionValues entries={identification} />
      <div className="ppap-form-grid ppap-submission-fields"><DraftFields fields={identificationFields} values={draft} onChange={edit} /></div>
    </SubmissionPanel>
    <SubmissionPanel title={t('ppapPswResults')}>
      <div className="ppap-form-grid"><DraftFields fields={resultFields} values={draft} onChange={edit} /></div>
    </SubmissionPanel>
    <SubmissionPanel title={t('ppapPswProofs')}>{evidence}</SubmissionPanel>
    <SubmissionPanel title={t('ppapPswWorkflow')}>
      <ol className="ppap-psw-workflow">{workflowSteps.map(step => <li key={step}>{t(step)}</li>)}</ol>
      <p>{t('ppapPswWorkflowActors')}</p>
      <p className="ppap-notice">{t('ppapPswSignatureUnavailable')}</p>
      <ul className="ppap-psw-actions">{pswActions.map(([label, reason]) => <li key={label}>
        <Button type="button" variant="outline" disabled aria-describedby={reason}>{t(label)}</Button>
        <p id={reason}>{t(reason)}</p>
      </li>)}</ul>
    </SubmissionPanel>
    <div className="ppap-psw-print-actions">
      <Button type="button" variant="outline" aria-expanded={showPreview} onClick={() => setShowPreview(value => !value)}>
        {t(showPreview ? 'ppapPswClosePreview' : 'ppapPswPreview')}
      </Button>
      {showPreview && <Button type="button" onClick={() => window.print()}><Printer size={16} />{t('ppapPswPrint')}</Button>}
    </div>
    {showPreview && <article className="ppap-psw-paper">{printable}</article>}
    {active && showPreview && createPortal(<article className="ppap-psw-paper ppap-psw-print">{printable}</article>, document.body)}
  </section>
}
