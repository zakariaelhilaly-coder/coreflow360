import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { SignedPsw } from './ppap-official'
import { Button } from '@/components/ui/button'
import { ppapStatusLabels, proofStateLabels } from './ppap-catalog'
import { DraftFields, SubmissionPanel, SubmissionValues, type DraftField } from './ppap-submission-fields'
import { getPpapEvidenceStatus, type PpapDossier, type PpapVersion } from './ppap-types'
import { decidePsw, loadPsw, pswFields, revisePsw, savePsw, submitPsw, type Psw, type PswDecision, type PswFields } from './ppap-psw-service'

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
    <SubmissionPrint active={active} showPreview={showPreview} onToggle={() => setShowPreview(value => !value)}>{printable}</SubmissionPrint>
  </section>
}

export function SubmissionPrint({ active, showPreview, onToggle, children, printLabel = 'ppapPswPrint' }: {
  active: boolean; showPreview: boolean; onToggle: () => void; children: ReactNode; printLabel?: string
}) {
  const { t } = useTranslation()
  return <>
    <div className="ppap-psw-print-actions">
      <Button type="button" variant="outline" aria-expanded={showPreview} onClick={onToggle}>
        {t(showPreview ? 'ppapPswClosePreview' : 'ppapPswPreview')}
      </Button>
      {showPreview && <Button type="button" onClick={() => window.print()}><Printer size={16} />{t(printLabel)}</Button>}
    </div>
    {showPreview && <article className="ppap-psw-paper">{children}</article>}
    {active && showPreview && createPortal(<article className="ppap-psw-paper ppap-psw-print">{children}</article>, document.body)}
  </>
}

const emptyPsw: PswFields = {
  fournisseur: '', site: '', motif: '', resultats: '', ecarts: '', declaration: '', revision_piece: '', commentaires: '',
}
const persistedIdentification: readonly (DraftField & { key: keyof PswFields })[] = [
  { key: 'fournisseur', label: 'ppapSupplier' }, { key: 'site', label: 'ppapManufacturingSite' },
  { key: 'motif', label: 'ppapSubmissionReason' }, { key: 'revision_piece', label: 'ppapDesignRevision' },
]
const persistedResults: readonly (DraftField & { key: keyof PswFields })[] = [
  { key: 'resultats', label: 'ppapPswResultSummary', kind: 'long' },
  { key: 'ecarts', label: 'ppapPswDeviations', kind: 'long' },
  { key: 'declaration', label: 'ppapPswDeclaration', kind: 'long' },
  { key: 'commentaires', label: 'ppapComments', kind: 'long' },
]

function PswFieldsForm({ fields, draft, edit }: {
  fields: typeof persistedResults
  draft: PswFields
  edit?: (key: keyof PswFields, value: string) => void
}) {
  return <DraftFields fields={fields} values={Object.fromEntries(fields.map(field => [field.label, draft[field.key]]))}
    onChange={edit && ((label, value) => {
      const field = fields.find(entry => entry.label === label)
      if (field) edit(field.key, value)
    })} />
}

function pswError(error: unknown) {
  if (error && typeof error === 'object') {
    if ('code' in error && error.code === '40001') return 'ppapPswConcurrent'
    if ('message' in error && String(error.message).startsWith('ppap_requirements_')) return 'ppapProfileIncomplete'
    if ('message' in error && error.message === 'ppap_psw_fields') return 'ppapPswMandatory'
    if ('message' in error && error.message === 'ppap_psw_identity_changed') return 'ppapPswIdentityChanged'
  }
  return 'ppapPswActionFailed'
}

export function VersionedPsw({ version, onChanged }: {
  version: PpapVersion; onChanged: (next?: string) => void
}) {
  const { t, i18n } = useTranslation()
  const [psw, setPsw] = useState<Psw>()
  const [draft, setDraft] = useState(emptyPsw)
  const [motif, setMotif] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [showPreview, setShowPreview] = useState(false)
  const inFlight = useRef(false)
  useEffect(() => {
    let live = true
    void loadPsw(version.id).then(result => {
      if (live) {
        setPsw(result)
        setDraft(result.donnees ?? emptyPsw)
        setLoadFailed(false)
      }
    }).catch(() => { if (live) setLoadFailed(true) })
    return () => { live = false }
  }, [version.id, version.statut, reload])

  async function action(run: () => Promise<Psw | string>) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      const result = await run()
      if (typeof result === 'string') onChanged(result)
      else {
        setPsw(result)
        setDraft(result.donnees ?? emptyPsw)
        setMotif('')
        onChanged()
      }
    } catch (failure) {
      setError(pswError(failure))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  if (loadFailed) return <p role="alert">{t('ppapPswLoadFailed')} <Button type="button" onClick={() => {
    setLoadFailed(false)
    setReload(value => value + 1)
  }}>{t('ppapRetry')}</Button></p>
  if (!psw) return <p role="status">{t('ppapLoading')}</p>

  const local = psw
  const identity = psw.identification
  const editable = psw.courante && psw.peut_modifier && psw.statut === 'brouillon'
  const dirty = Object.keys(draft).some(key => draft[key as keyof PswFields] !== (psw.donnees ?? emptyPsw)[key as keyof PswFields])
  const refused = psw.decisions.some(entry => entry.decision === 'refuse')
  const canReview = psw.courante && psw.peut_decider && psw.statut === 'verification' && Boolean(psw.fige_le)
    && !refused
  const step = psw.decisions.some(entry => entry.etape === 'verification') ? 'approbation' : 'verification'
  const canRevise = psw.courante && psw.peut_modifier && Boolean(psw.fige_le)
    && (psw.statut === 'approuve' || refused)
  const status = t(refused ? 'ppapRefused' : ({ brouillon: 'ppapPswPersistedDraft', verification: 'ppapPswInternalReview',
    approuve: 'ppapPswInternallyApproved', publie: 'ppapPswLegacyStatus' } as const)[psw.statut])
  const edit = editable && !busy ? (key: keyof PswFields, value: string) => setDraft(previous => ({ ...previous, [key]: value })) : undefined
  const date = (value: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value)) + ' UTC'
  const identification = [
    ['ppapReference', identity?.reference], ['ppapPartReference', identity?.piece], ['ppapPartName', identity?.designation],
    ['ppapCustomer', identity?.client], ['ppapLevel', identity && String(identity.niveau)], ['ppapPswDossierId', identity?.dossier],
    ['ppapPswSelectedVersion', `v${identity?.numero ?? version.numero} · ${psw.version}`],
    ['ppapPswRecordRevision', psw.revision ? String(psw.revision) : null], ['ppapStatus', status],
    ['ppapPswFrozenAt', psw.fige_le && date(psw.fige_le)], ['ppapProfileVersion', psw.profil],
  ] as const
  const decisions = psw.decisions.length ? <ol className="ppap-psw-evidence">{psw.decisions.map(item => <li key={item.etape}>
    <strong>{t(item.etape === 'verification' ? 'ppapPswReview' : 'ppapPswApprove')}</strong>{' · '}
    <span>{t(item.decision === 'accepte' ? 'ppapPswInternalAccepted' : 'ppapRefused')} · {item.acteur} · {date(item.date)}</span>
    {item.motif && <p>{item.motif}</p>}
  </li>)}</ol> : <p>{t('ppapPswNoDecisions')}</p>
  const evidence = psw.preuves.length ? <ol className="ppap-psw-evidence">{psw.preuves.map((proof, index) =>
    <li key={proof.version ? `${proof.categorie}:${proof.version}` : index}>
      <span>{t('ppapElementNumber', { number: proof.categorie })} · {t(proofStateLabels[proof.etat])}</span>
      {proof.libelle && <span>{proof.libelle} · v{proof.numero}</span>}
      {proof.version && <code>{proof.version}</code>}
    </li>)}</ol> : <p>{t('ppapPswEvidenceOnReview')}</p>

  function save() {
    const candidate = pswFields.safeParse(draft)
    if (!candidate.success) { setError('ppapPswMandatory'); return }
    void action(() => savePsw(local.version, local.revision, candidate.data))
  }
  function decide(outcome: PswDecision) {
    if (outcome === 'refuse' && !motif.trim()) { setError('ppapPswRefusalReason'); return }
    void action(() => decidePsw(local.version, step, outcome, motif))
  }

  return <section className="ppap-submission-view">
    <header className="ppap-submission-heading"><h2>{t('ppapPswHeading')}</h2><p className="ppap-psw-draft-mark">{t('ppapPswUnsigned')}</p></header>
    <SubmissionPanel title={t('ppapIdentification')}>
      <SubmissionValues entries={identification} />
      <div className="ppap-form-grid ppap-submission-fields"><PswFieldsForm fields={persistedIdentification} draft={draft} edit={edit} /></div>
    </SubmissionPanel>
    <SubmissionPanel title={t('ppapPswResults')}>
      <div className="ppap-form-grid"><PswFieldsForm fields={persistedResults} draft={draft} edit={edit} /></div>
    </SubmissionPanel>
    <SubmissionPanel title={t('ppapPswProofs')}>{evidence}</SubmissionPanel>
    <SubmissionPanel title={t('ppapPswWorkflow')}>
      <p className="ppap-notice">{t('ppapPswPublicationBlocked')}</p>
      {decisions}
      {editable && <div className="ppap-psw-print-actions">
        <Button type="button" disabled={busy || (!dirty && error !== 'ppapPswIdentityChanged')} onClick={save}>{t('ppapPswSave')}</Button>
        <Button type="button" variant="outline" disabled={busy || dirty || !psw.donnees}
          onClick={() => void action(() => submitPsw(local.version, local.revision))}>{t('ppapPswVerify')}</Button>
      </div>}
      {canReview && <div className="ppap-form-grid ppap-submission-fields">
        <label>{t('ppapReason')}<textarea maxLength={4000} value={motif} disabled={busy} onChange={event => setMotif(event.target.value)} /></label>
        <div className="ppap-psw-print-actions">
          <Button type="button" disabled={busy} onClick={() => decide('accepte')}>
            {t(step === 'verification' ? 'ppapPswAcceptReview' : 'ppapPswAcceptApproval')}
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => decide('refuse')}>{t('ppapPswRefuse')}</Button>
        </div>
      </div>}
      {canRevise && <div className="ppap-psw-print-actions">
        <Button type="button" variant="outline" disabled={busy} onClick={() => void action(() => revisePsw(local.version))}>{t('ppapPswNewRevision')}</Button>
      </div>}
      {error && <div role="alert" className="ppap-notice">{t(error)} {error === 'ppapPswConcurrent' &&
        <Button type="button" variant="outline" onClick={() => { setError(''); setReload(value => value + 1) }}>{t('ppapRetry')}</Button>}</div>}
    </SubmissionPanel>
    {(psw.statut === 'approuve' || psw.statut === 'publie') && <SignedPsw key={psw.version} version={psw.version}
      canDeposit={psw.courante && psw.peut_modifier && psw.statut === 'approuve'} canVerify={psw.courante && psw.peut_decider} />}
    {psw.donnees && <SubmissionPrint active showPreview={showPreview} printLabel="ppapPswPrintUnsigned" onToggle={() => setShowPreview(value => !value)}>
      <header><p className="ppap-psw-draft-mark">{t('ppapPswUnsigned')}</p><h2>{t('ppapPswHeading')}</h2></header>
      <SubmissionValues entries={identification} />
      <SubmissionValues entries={[...persistedIdentification, ...persistedResults].map(field => [field.label, psw.donnees?.[field.key]])} />
      <section><h3>{t('ppapPswProofs')}</h3>{evidence}</section>
      <section><h3>{t('ppapPswWorkflow')}</h3>{decisions}</section>
      <p>{t('ppapPswPublicationBlocked')}</p>
    </SubmissionPrint>}
  </section>
}
