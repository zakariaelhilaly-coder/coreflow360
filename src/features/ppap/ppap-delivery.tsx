import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { loadPPAPApprovals } from '@/features/ppap/ppap-service'
import { ppapElementByNumber } from './ppap-catalog'
import { PpapStatus, ProofDetails, VersionDownload } from './ppap-documents'
import { DraftFields, SubmissionPanel, SubmissionValues, type DraftField } from './ppap-submission-fields'
import { getPpapEvidenceStatus, type PpapApproval, type PpapDossier, type PpapVersion } from './ppap-types'
import { loadPpapDelivery, preparePpapDelivery, revokePpapDelivery, type PpapDelivery, type PpapPreparation } from './ppap-delivery-service'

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
  if (!previewOnly) return version
    ? <InternalPreparation dossier={dossier} version={version} />
    : <p className="ppap-notice">{t('ppapDeliveryNoSelection')}</p>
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

const stateLabel = {
  preparation: 'ppapShareDraft', expire: 'ppapShareExpired', revoque: 'ppapShareRevoked',
} as const

function shareError(error: unknown) {
  const failure = error && typeof error === 'object' ? error as { code?: string; message?: string } : {}
  if (failure.code === '40001') return 'ppapShareConflict'
  if (failure.message === 'ppap_share_recipient') return 'ppapShareRecipientError'
  if (failure.message === 'ppap_share_evidence') return 'ppapShareEvidenceError'
  if (failure.message === 'ppap_share_not_ready') return 'ppapShareNotReady'
  if (failure.message === 'ppap_share_invalid') return 'ppapShareInvalid'
  return 'ppapShareSaveError'
}

function InternalPreparation({ dossier, version }: { dossier: PpapDossier; version: PpapVersion }) {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<PpapDelivery>()
  const [recipient, setRecipient] = useState('')
  const [expiration, setExpiration] = useState('')
  const [checked, setChecked] = useState<string[]>([])
  const [error, setError] = useState('')
  const [readError, setReadError] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const pending = useRef<{ key: string; id: string } | null>(null)
  const working = useRef(false)
  const language = i18n.language.startsWith('fr') ? 'fr' : 'en'
  const date = (value: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  useEffect(() => {
    let live = true
    void loadPpapDelivery(version.id).then(response => {
      if (live) { setData(response); setReadError(false) }
    }).catch(() => { if (live) { setData(undefined); setReadError(true) } })
    return () => { live = false }
  }, [version.id, version.statut, revision])

  async function change(run: () => Promise<void>, success: string) {
    if (working.current) return
    working.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await run()
      setNotice(success)
      setRevision(value => value + 1)
    } catch (failure) {
      setError(shareError(failure))
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const deadline = new Date(expiration)
    const proofs = data?.candidats.filter(item => checked.includes(`${item.categorie}:${item.version}`))
      .map(({ categorie,version }) => ({ categorie,version })) ?? []
    if (!recipient || !proofs.length || !Number.isFinite(deadline.getTime()) || deadline.getTime() <= Date.now()) {
      setError('ppapShareInvalid')
      return
    }
    const payload = { version: version.id, recipient, expires: deadline.toISOString(), proofs }
    const key = JSON.stringify(payload)
    const id = pending.current?.key === key ? pending.current.id : crypto.randomUUID()
    pending.current = { key,id }
    void change(async () => {
      await preparePpapDelivery({ ...payload,request:id })
      pending.current = null
      setChecked([])
    }, 'ppapShareSaved')
  }

  return <section className="ppap-submission-view">
    <header className="ppap-submission-heading"><h2>{t('ppapCustomerSubmission')}</h2></header>
    <SubmissionPanel title={t('ppapIdentification')}>
      <SubmissionValues entries={[
        ['ppapCustomer', dossier.project?.client], ['ppapReference', dossier.document?.libelle],
        ['ppapPswSelectedVersion', `v${version.numero} · ${version.id}`],
      ]} />
      <div className="ppap-version-info"><span>{t('ppapVersionStatus')}</span><PpapStatus value={version.statut} /></div>
      {data?.blocages.includes('signature_publication') && <p className="ppap-notice">{t('ppapSharePublicationBlocked')}</p>}
    </SubmissionPanel>
    {readError && <div role="alert">{t('ppapShareLoadError')} <Button type="button" variant="outline" onClick={() => {
      setReadError(false)
      setRevision(value => value + 1)
    }}>{t('ppapRetry')}</Button></div>}
    {!data && !readError && <p role="status">{t('ppapLoading')}</p>}
    {data && <>
      <SubmissionPanel title={t('ppapSharePrepareTitle')}>
        {!data.preparable && <p>{t('ppapShareNotReady')}</p>}
        {data.preparable && data.peut_modifier && <form onSubmit={save}>
          <fieldset className="ppap-form-grid ppap-submission-fields" disabled={busy}>
            <label>{t('ppapShareRecipient')}<select required value={recipient} onChange={event => setRecipient(event.target.value)}>
              <option value="">{t('ppapShareSelectRecipient')}</option>
              {data.destinataires.map(item => <option key={item.id} value={item.id}>{item.nom}</option>)}
            </select></label>
            <label>{t('ppapShareExpiration')}<input type="datetime-local" required value={expiration} onChange={event => setExpiration(event.target.value)} /></label>
          </fieldset>
          {!data.destinataires.length && <p>{t('ppapShareNoRecipients')}</p>}
          <fieldset disabled={busy} className="ppap-share-options">
            <legend>{t('ppapShareSelectProofs')}</legend>
            {data.candidats.map(item => {
              const key = `${item.categorie}:${item.version}`
              return <label key={key}><input type="checkbox" checked={checked.includes(key)} onChange={event => {
                const selected = event.target.checked
                setChecked(previous => selected ? [...previous,key] : previous.filter(value => value !== key))
              }} />
                {ppapElementByNumber.get(item.categorie)?.[language]} · {item.libelle} · v{item.numero}
              </label>
            })}
            {!data.candidats.length && <p>{t('ppapShareNoProofs')}</p>}
          </fieldset>
          <Button type="submit" disabled={busy || !checked.length || !recipient || !expiration}>{t('ppapShareSave')}</Button>
        </form>}
      </SubmissionPanel>
      <SubmissionPanel title={t('ppapShareHistory')}>
        {!data.partages.length && <p>{t('ppapShareNone')}</p>}
        <ul className="ppap-document-links">{data.partages.map(item => <li key={item.id}>
          <h4>{item.destinataire} · {t(stateLabel[item.etat])}</h4>
          <p>{t('ppapShareExpiration')} · {date(item.expiration)}</p>
          {!item.destinataire_actif && <p>{t('ppapShareRecipientError')}</p>}
          {item.motif && <p>{t('ppapReason')} · {item.motif}</p>}
          <ul>{item.manifeste.map((proof,index) => <li key={proof.visible ? `${proof.categorie}:${proof.version}` : index}>
            {ppapElementByNumber.get(proof.categorie)?.[language]} · {proof.visible
              ? `${proof.libelle} · v${proof.numero} · ${proof.version}` : t('ppapProofHidden')}
          </li>)}</ul>
          {data.peut_modifier && item.etat !== 'revoque' && <RevokePreparation item={item} busy={busy} onRevoke={reason =>
            void change(() => revokePpapDelivery(item.id,reason),'ppapShareRevocationSaved')} />}
        </li>)}</ul>
      </SubmissionPanel>
      {notice && <p role="status">{t(notice)}</p>}
      {error && <p role="alert">{t(error)}</p>}
      <SubmissionPanel title={t('ppapClientDecision')}>
        {data.blocages.includes('mandat_client') && <p>{t('ppapShareMandateBlocked')}</p>}
        {!data.decisions.length && <p>{t('ppapDeliveryDecisionMissing')}</p>}
        <ul className="ppap-document-links">{data.decisions.map(item => <li key={item.id}>
          <strong>{item.decision}</strong> · {item.acteur} · <time dateTime={item.date}>{date(item.date)}</time>
          {item.motif && <p>{t('ppapReason')} · {item.motif}</p>}
          {item.decision === 'interim_approval' && <ul>{[item.conditions, item.actions, item.echeance, item.quantite]
            .filter(Boolean).map((value, index) => <li key={index}>{value}</li>)}</ul>}
          {item.preuve && <p>{t('ppapDeliveryProof')} · {item.preuve}</p>}
        </li>)}</ul>
      </SubmissionPanel>
    </>}
  </section>
}

function RevokePreparation({ item, busy, onRevoke }: { item: PpapPreparation; busy: boolean; onRevoke: (reason: string) => void }) {
  const { t } = useTranslation()
  const [reason,setReason] = useState('')
  return <form onSubmit={event => { event.preventDefault(); if (reason.trim()) onRevoke(reason) }}>
    <fieldset disabled={busy} className="ppap-form-grid ppap-submission-fields">
      <label>{t('ppapShareRevocationReason', { recipient:item.destinataire })}
        <input required maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} />
      </label>
    </fieldset>
    <Button type="submit" variant="outline" disabled={busy || !reason.trim()}>{t('ppapShareRevoke')}</Button>
  </form>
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
