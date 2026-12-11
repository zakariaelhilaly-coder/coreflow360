import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertCircle, ArrowLeft, ArrowRight, BadgeCheck, BookOpenCheck, Boxes, BriefcaseBusiness, Check,
  ChevronRight, CircleAlert, ClipboardList, Clock3, FileCheck2, FileText, FolderKanban,
  Gauge, History, Layers3, LockKeyhole, Search, ShieldCheck, Sparkles, Filter, Info,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { can, type AccessContext } from '@/services/permissions/access'
import { createPPAP, loadPPAP } from '@/features/ppap/ppap-service'
import { displayPpapStatus as displayStatus, ppapElementByNumber, ppapElements, ppapLevelGuidance, proofStateLabels } from './ppap-catalog'
import { PpapPlanEvidence } from './ppap-plan-evidence'
import { CustomerSubmission, PpapHistory } from './ppap-delivery'
import { PpapStatus as Status, ProofDetails } from './ppap-documents'
import { FaiWorkspace } from './ppap-fai'
import { ClientPpap, PpapOwner } from './ppap-official'
import { PswWorkspace, VersionedPsw } from './ppap-psw'
import { PpapProfileAssignment, PpapProfileCatalog } from './ppap-profiles'
import { PpapEvidenceEditor } from './ppap-evidence'
import { loadPpapProofStates, type PpapLinkedProof } from './ppap-profile-service'
import { getPpapEvidenceStatus, ppapTabKeys, type PpapCreationDraft, type PpapData, type PpapDossier, type PpapProductRow, type PpapProjectRow, type PpapTab } from './ppap-types'
import './ppap.css'
import './ppap-submission.css'

type View = 'dashboard' | 'list' | 'profiles' | 'create' | 'detail'
const emptyDossiers: PpapDossier[] = []

function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim()
}

function projectLabel(project: PpapProjectRow | null, product: PpapProductRow | null, t: (key: string) => string) {
  if (!project) return t('ppapUnavailable')
  const productLabel = product ? `${product.reference} · ${product.designation}` : ''
  return [productLabel, project.client].filter(Boolean).join(' · ') || t('ppapUnavailable')
}

function expectedStatus(dossier: PpapDossier) {
  // The dossier status is the stored record. Version status is shown separately;
  // it is never promoted to dossier status when more than one version exists.
  return dossier.statut
}

function evidenceSummary(dossier: PpapDossier, versionId = dossier.versions.length === 1 ? dossier.versions[0]?.id : undefined) {
  const elements = dossier.elements.filter(element => element.version_id === versionId)
  if (!elements.length || elements.some(element => element.statut === 'applicabilite_a_definir' || element.statut.startsWith('profil_'))) {
    return { available: null, missing: null, notApplicable: null, coverage: null }
  }
  const applicable = elements.filter(element => element.applicabilite)
  const available = applicable.filter(element => getPpapEvidenceStatus(element) === 'preuve_liee').length
  const missing = applicable.length - available
  const notApplicable = elements.filter(element => !element.applicabilite).length
  const coverage = elements.length === ppapElements.length && applicable.length
    ? Math.round(available / applicable.length * 100)
    : null
  return { available, missing, notApplicable, coverage }
}

function Metric({ icon: Icon, label, value, hint, alert = false }: { icon: typeof FolderKanban; label: string; value: string | number; hint?: string; alert?: boolean }) {
  return <Card className={`ppap-metric${alert ? ' is-alert' : ''}`}><CardContent>
    <span className="ppap-metric-icon"><Icon aria-hidden="true" /></span><small>{label}</small><strong>{value}</strong>{hint && <span className="ppap-metric-hint">{hint}</span>}
  </CardContent></Card>
}

export function PPAPWorkspace({ context }: { context: AccessContext }) {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<PpapData>()
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [view, setView] = useState<View>('dashboard')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [levelFilter, setLevelFilter] = useState('all')
  const [selectedId, setSelectedId] = useState('')
  const [selectedVersionId, setSelectedVersionId] = useState('')
  const [tab, setTab] = useState<PpapTab>('overview')
  const [draft, setDraft] = useState<PpapCreationDraft>({ projet_id: '', reference: '', niveau: '', motif: '' })
  const [validationChecked, setValidationChecked] = useState(false)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const [creating, setCreating] = useState(false)
  const [creationError, setCreationError] = useState('')
  const [created, setCreated] = useState(false)
  const requests = useRef(new Map<string, string>())
  const submitting = useRef(false)
  const shareParameter = new URLSearchParams(window.location.search).get('ppap-share')
  const clientShare = shareParameter && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(shareParameter) ? shareParameter : null
  const hasRead = can(context, 'ppap', 'R') || can(context, 'ppap', 'C')
  const hasCreate = can(context, 'ppap', 'C')
  const canEditProfile = can(context, 'ppap', 'U')
  const canPrepare = hasCreate || can(context, 'ppap', 'U')
  const creationUnavailable = Boolean(data?.previewOnly || data?.unavailable.includes('creation'))
  const creationProjects = data?.projects.filter(project => project.peut_creer !== false &&
    project.entreprise_id === context.entreprise_id && project.site_id === context.site_id &&
    (!context.projet_id || project.id === context.projet_id)) ?? []

  useEffect(() => {
    let live = true
    if (!hasRead || clientShare) return
    void loadPPAP(context).then(result => {
      if (live) { setData(result); setLoading(false) }
    }).catch(() => {
      if (live) { setFailed(true); setData(undefined); setLoading(false) }
    })
    return () => { live = false }
  }, [context, hasRead, reload, clientShare])

  const dossiers = data?.dossiers ?? emptyDossiers
  const selectedDossier = dossiers.find(dossier => dossier.id === selectedId)
  const selectedVersion = selectedDossier?.versions.find(version => version.id === selectedVersionId)
  const filtered = useMemo(() => dossiers.filter(dossier => {
    const search = normalizeSearch(`${dossier.document?.libelle ?? ''} ${dossier.project?.client ?? ''} ${dossier.product?.reference ?? ''} ${dossier.product?.designation ?? ''} ${dossier.project?.id ?? ''} ${dossier.id}`)
    const matchesSearch = !normalizeSearch(query) || search.includes(normalizeSearch(query))
    const matchesStatus = statusFilter === 'all' || dossier.statut === statusFilter
    const matchesLevel = levelFilter === 'all' || String(dossier.niveau) === levelFilter
    return matchesSearch && matchesStatus && matchesLevel
  }), [dossiers, query, statusFilter, levelFilter])
  const statusOptions = [...new Set(dossiers.map(dossier => dossier.statut))].sort()
  const levelOptions = [...new Set(dossiers.map(dossier => dossier.niveau))].sort((a, b) => a - b)

  function showDetail(dossier: PpapDossier) {
    setCreated(false)
    setSelectedId(dossier.id)
    setSelectedVersionId(dossier.versions.length === 1 ? dossier.versions[0]!.id : '')
    setTab('overview')
    setView('detail')
  }

  async function submitDraft() {
    if (!hasCreate || submitting.current) return
    const { projet_id: projectId, niveau: level } = draft
    const reference = draft.reference.trim()
    const reason = draft.motif.trim()
    const errors: string[] = []
    if (!creationProjects.some(project => project.id === projectId)) errors.push('project')
    if (!reference || reference.length > 160) errors.push('reference')
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 1 || level > 5) errors.push('level')
    if (reason.length > 4000) errors.push('reason')
    setValidationErrors(errors)
    setValidationChecked(true)
    setCreationError('')
    if (errors.length || creationUnavailable || typeof level !== 'number') return

    const key = JSON.stringify([projectId, reference, level, reason])
    const requestId = requests.current.get(key) ?? crypto.randomUUID()
    requests.current.set(key, requestId)
    submitting.current = true
    setCreating(true)
    try {
      const result = await createPPAP({ projectId, requestId, reference, level, reason })
      requests.current.delete(key)
      setSelectedId(result.dossier)
      setSelectedVersionId(result.version)
      setTab('elements')
      setCreated(true)
      setDraft({ projet_id: '', reference: '', niveau: '', motif: '' })
      setValidationChecked(false)
      setView('detail')
      setLoading(true)
      setReload(value => value + 1)
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
      setCreationError(code === '42501' ? 'ppapNoPermission' : code === 'PGRST202' ? 'ppapRpcUnavailable' : 'ppapCreateError')
    } finally {
      submitting.current = false
      setCreating(false)
    }
  }

  if (clientShare) return <ClientPpap key={clientShare} share={clientShare} />

  if (!hasRead) return <section className="ppap-shell"><div className="ppap-state ppap-error" role="alert"><ShieldCheck />{t('ppapNoPermission')}</div></section>
  if (loading) return <section className="ppap-shell"><div className="ppap-state" role="status"><span className="ppap-spinner" />{t('ppapLoading')}</div></section>
  if (failed) return <section className="ppap-shell"><div className="ppap-state ppap-error" role="alert"><AlertCircle /><span>{t(created ? 'ppapCreatedNotVisible' : 'ppapLoadError')}</span><Button type="button" onClick={() => { setLoading(true); setFailed(false); setReload(value => value + 1) }}>{t('ppapRetry')}</Button></div></section>

  const countStatus = (status: string) => dossiers.filter(dossier => dossier.statut === status).length
  const totalCoverage = dossiers.map(dossier => evidenceSummary(dossier)).filter(summary => summary.coverage !== null)
  const meanCoverage = totalCoverage.length ? `${Math.round(totalCoverage.reduce((sum, item) => sum + (item.coverage ?? 0), 0) / totalCoverage.length)}%` : '—'

  return <section className="ppap-shell">
    <header className="ppap-heading">
      <div><h1>{t('ppapTitle')}</h1><p>{t('ppapIntro')}</p></div>
      <div className="ppap-heading-actions">{(!hasCreate || creationUnavailable) && <span className="ppap-readonly"><LockKeyhole size={15} />{t('ppapReadOnly')}</span>}
        {hasCreate && <Button type="button" disabled={creating} onClick={() => {
          setCreationError(''); setValidationChecked(false); setCreated(false); setView('create')
        }}><FileCheck2 size={16} />{t('ppapCreate')}</Button>}
      </div>
    </header>

    {data?.unavailable.includes('project_scope') && <div className="ppap-notice" role="status"><CircleAlert size={17} />{t('ppapScopeUnavailable')}</div>}
    {data?.unavailable.includes('products') && <div className="ppap-notice" role="status"><CircleAlert size={17} />{t('ppapProductsUnavailable')}</div>}

    <nav className="ppap-primary-tabs" aria-label={t('ppapTitle')}>
      {(['dashboard', 'list'] as const).map(item => <button key={item} type="button" disabled={creating} aria-current={view === item ? 'page' : undefined} className={view === item ? 'is-active' : ''} onClick={() => { setCreated(false); setView(item) }}>
        {item === 'dashboard' ? <Gauge size={16} /> : <FolderKanban size={16} />}{t(item === 'dashboard' ? 'ppapDashboard' : 'ppapList')}
      </button>)}
      {!data?.previewOnly && <button type="button" disabled={creating} aria-current={view === 'profiles' ? 'page' : undefined}
        className={view === 'profiles' ? 'is-active' : ''} onClick={() => { setCreated(false); setView('profiles') }}>
        <BookOpenCheck size={16} />{t('ppapProfiles')}
      </button>}
    </nav>

    {view === 'dashboard' && <>
      <div className="ppap-metrics">
        <Metric icon={FolderKanban} label={t('ppapTotal')} value={dossiers.length} />
        <Metric icon={Clock3} label={t('ppapInPreparation')} value={countStatus('brouillon')} />
        <Metric icon={ClipboardList} label={t('ppapInReview')} value={countStatus('verification')} />
        <Metric icon={BadgeCheck} label={t('ppapApproved')} value={countStatus('approuve')} />
        <Metric icon={FileCheck2} label={t('ppapPublished')} value={countStatus('publie')} />
        <Metric icon={Gauge} label={t('ppapCoverage')} value={meanCoverage} hint={t('ppapCoverageHelp')} />
      </div>
      <div className="ppap-dashboard-grid">
        <Card className="ppap-panel"><CardContent><div className="ppap-panel-heading"><div><h2>{t('ppapByStatus')}</h2><p>{t('ppapStatus')}</p></div><Layers3 /></div>
          {statusOptions.length ? <div className="ppap-status-chart">{statusOptions.map(status => <div key={status} className="ppap-chart-row"><Status value={status} /><div className="ppap-chart-track"><span style={{ width: `${dossiers.length ? countStatus(status) / dossiers.length * 100 : 0}%` }} /></div><strong>{countStatus(status)}</strong></div>)}</div> : <p className="ppap-muted">{t('ppapDashboardUnavailable')}</p>}
        </CardContent></Card>
        <Card className="ppap-panel"><CardContent><div className="ppap-panel-heading"><div><h2>{t('ppapByLevel')}</h2><p>{t('ppapLevel')}</p></div><Boxes /></div>
          <div className="ppap-level-grid">{[1, 2, 3, 4, 5].map(level => <div key={level}><span>{t('ppapLevelLabel', { level })}</span><strong>{dossiers.filter(dossier => dossier.niveau === level).length}</strong></div>)}</div>
        </CardContent></Card>
      </div>
      <Card className="ppap-panel"><CardContent><div className="ppap-panel-heading"><div><h2>{t('ppapRecent')}</h2><p>{t('ppapRecentUnavailable')}</p></div><History /></div>
        <DossierList dossiers={dossiers.slice(0, 5)} onOpen={showDetail} empty={t('ppapNoDossiers')} />
      </CardContent></Card>
    </>}

    {view === 'list' && <Card className="ppap-list-card"><CardContent>
      <div className="ppap-list-heading"><div><h2>{t('ppapList')}</h2><p data-testid="ppap-results-count">{t('ppapResults', { visible: filtered.length, total: dossiers.length })}</p></div>
        <div className="ppap-filters"><label className="ppap-search"><Search size={16} /><span className="ppap-sr-only">{t('ppapSearch')}</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder={t('ppapSearch')} /></label>
          <label><span className="ppap-sr-only">{t('ppapFilterStatus')}</span><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">{t('ppapFilterStatus')}</option>{statusOptions.map(value => <option key={value} value={value}>{displayStatus(value, t)}</option>)}</select></label>
          <label><span className="ppap-sr-only">{t('ppapFilterLevel')}</span><select value={levelFilter} onChange={event => setLevelFilter(event.target.value)}><option value="all">{t('ppapFilterLevel')}</option>{levelOptions.map(value => <option key={value} value={value}>{t('ppapLevelLabel', { level: value })}</option>)}</select></label>
        </div>
      </div>
      {dossiers.length === 0 ? <div className="ppap-empty"><FileText /><h3>{t('ppapNoDossiers')}</h3></div> : filtered.length === 0 ? <div className="ppap-empty"><Search /><h3>{t('ppapNoResults')}</h3></div> : <div className="ppap-table-wrap" tabIndex={0} role="region" aria-label={t('ppapList')}><table><thead><tr><th>{t('ppapReference')}</th><th>{t('ppapProduct')}</th><th>{t('ppapProject')}</th><th>{t('ppapCustomer')}</th><th>{t('ppapLevel')}</th><th>{t('ppapVersion')}</th><th>{t('ppapStatus')}</th><th>{t('ppapEvidenceCoverage')}</th><th>{t('ppapLastModified')}</th></tr></thead>
        <tbody>{filtered.map(dossier => <DossierRow key={dossier.id} dossier={dossier} onOpen={() => showDetail(dossier)} />)}</tbody></table></div>}
    </CardContent></Card>}

    {view === 'create' && <CreateForm projects={creationProjects} data={data} draft={draft} setDraft={setDraft}
      hasCreate={hasCreate} checked={validationChecked} errors={validationErrors} submit={submitDraft}
      creating={creating} unavailable={creationUnavailable} failure={creationError} onCancel={() => setView('list')} />}
    {view === 'profiles' && <PpapProfileCatalog projects={data?.projects ?? []} products={data?.products ?? []} />}
    {view === 'detail' && created && <p role="status" className="ppap-notice">{t('ppapCreated')}</p>}
    {view === 'detail' && created && !selectedDossier && <div role="alert" className="ppap-notice">
      {t('ppapCreatedNotVisible')} <Button type="button" onClick={() => { setLoading(true); setReload(value => value + 1) }}>{t('ppapRetry')}</Button>
    </div>}

    {view === 'detail' && selectedDossier && <>
      <button className="ppap-back" type="button" onClick={() => setView('list')}><ArrowLeft size={16} />{t('ppapList')}</button>
      <section className="ppap-detail-head"><div><span className="ppap-eyebrow"><FileCheck2 size={14} />{t('ppapDetail')}</span><h2>{selectedDossier.document?.libelle ?? t('ppapUnavailable')}</h2><div className="ppap-detail-meta"><span>{projectLabel(selectedDossier.project, selectedDossier.product, t)}</span><span>·</span><span>{t('ppapLevelLabel', { level: selectedDossier.niveau })}</span></div></div><Status value={expectedStatus(selectedDossier)} /></section>
      <nav className="ppap-detail-tabs" aria-label={t('ppapDetail')}>{ppapTabKeys.map(key => <button type="button" key={key} aria-current={tab === key ? 'page' : undefined} className={tab === key ? 'is-active' : ''} onClick={() => setTab(key)}>{t(({ overview: 'ppapOverview', elements: 'ppapElements', requirements: 'ppapRequirements', psw: 'ppapPsw', fai: 'ppapFai', customer: 'ppapCustomerSubmission', history: 'ppapHistory' })[key])}</button>)}</nav>
      {tab === 'overview' && <Overview dossier={selectedDossier} selectedVersionId={selectedVersionId} setSelectedVersionId={setSelectedVersionId} selectedVersion={selectedVersion} />}
      {tab === 'overview' && data && !data.previewOnly && <PpapOwner key={selectedDossier.id} dossier={selectedDossier.id} />}
      {tab === 'elements' && <Elements key={selectedVersionId} dossier={selectedDossier} versionId={selectedVersionId} setVersionId={setSelectedVersionId}
        previewOnly={Boolean(data?.previewOnly)} writable={canEditProfile} onChanged={() => setReload(value => value + 1)} />}
      {tab === 'requirements' && (data?.previewOnly
        ? <Requirements dossier={selectedDossier} versionId={selectedVersionId} data={data} language={i18n.language.startsWith('fr') ? 'fr' : 'en'} />
        : <>
          {selectedDossier.versions.length > 1 && <label className="ppap-version-select">{t('ppapSelectVersion')}
            <select value={selectedVersionId} onChange={event => setSelectedVersionId(event.target.value)}>
              <option value="">—</option>
              {selectedDossier.versions.map(version => <option key={version.id} value={version.id}>v{version.numero} · {displayStatus(version.statut, t)}</option>)}
            </select>
          </label>}
          {selectedVersion ? <PpapProfileAssignment key={selectedVersion.id} version={selectedVersion} project={selectedDossier.projet_id}
            level={selectedDossier.niveau} writable={canEditProfile} onChanged={() => setReload(value => value + 1)}
            onPreparePsw={() => setTab('psw')} />
            : <p>{t('ppapSelectVersion')}</p>}
        </>)}
      {(tab === 'psw' || tab === 'fai' || tab === 'customer') && selectedDossier.versions.length > 1 &&
        <label className="ppap-version-select ppap-submission-version">{t('ppapSelectVersion')}
          <select value={selectedVersionId} onChange={event => setSelectedVersionId(event.target.value)}>
            <option value="">—</option>
            {selectedDossier.versions.map(version => <option key={version.id} value={version.id}>v{version.numero} · {displayStatus(version.statut, t)}</option>)}
          </select>
        </label>}
      {data?.previewOnly
        ? <PswWorkspace key={`psw:${selectedId}:${selectedVersionId}`} dossier={selectedDossier} version={selectedVersion} editable={canPrepare} active={tab === 'psw'} />
        : tab === 'psw' && (selectedVersion
          ? <VersionedPsw key={selectedVersion.id} version={selectedVersion} onChanged={next => {
            if (next) setSelectedVersionId(next)
            setReload(value => value + 1)
          }} />
          : <p>{t('ppapSelectVersion')}</p>)}
      <FaiWorkspace key={`fai:${selectedId}:${selectedVersionId}`} dossier={selectedDossier} version={selectedVersion}
        previewOnly={Boolean(data?.previewOnly)} editable={canPrepare} active={tab === 'fai'} />
      <CustomerSubmission key={`customer:${selectedId}:${selectedVersionId}`} dossier={selectedDossier} version={selectedVersion} previewOnly={Boolean(data?.previewOnly)} editable={canPrepare} active={tab === 'customer'} />
      {tab === 'history' && <PpapHistory dossier={selectedDossier} version={selectedVersion} setVersionId={setSelectedVersionId} previewOnly={Boolean(data?.previewOnly)} />}
    </>}
  </section>
}

function DossierList({ dossiers, onOpen, empty }: { dossiers: PpapDossier[]; onOpen: (dossier: PpapDossier) => void; empty: string }) {
  const { t } = useTranslation()
  if (!dossiers.length) return <p className="ppap-muted">{empty}</p>
  return <ul className="ppap-recent-list">{dossiers.map(dossier => <li key={dossier.id}><button type="button" onClick={() => onOpen(dossier)}>
    <span className="ppap-list-icon"><FileCheck2 size={16} /></span><span className="ppap-recent-copy"><strong>{dossier.document?.libelle ?? t('ppapUnavailable')}</strong><small>{projectLabel(dossier.project, dossier.product, t)} · {t('ppapLevelLabel', { level: dossier.niveau })}</small></span><Status value={dossier.statut} /><ChevronRight size={16} />
  </button></li>)}</ul>
}

function DossierRow({ dossier, onOpen }: { dossier: PpapDossier; onOpen: () => void }) {
  const { t } = useTranslation()
  const summary = evidenceSummary(dossier)
  const versionLabel = dossier.versionIsAmbiguous ? t('ppapVersionsCount', { count: dossier.versions.length }) : dossier.versions.length === 1 ? `v${dossier.versions[0]!.numero} · ${displayStatus(dossier.versions[0]!.statut, t)}` : '—'
  const reference = dossier.document?.libelle ?? t('ppapUnavailable')
  return <tr><td><button type="button" className="ppap-table-action" onClick={onOpen} aria-label={`${t('ppapDetail')} ${reference}`}>{reference}<ArrowRight size={15} aria-hidden="true" /></button></td><td>{dossier.product ? <>{dossier.product.reference}<small>{dossier.product.designation}</small></> : '—'}</td><td>{projectLabel(dossier.project, dossier.product, t)}</td><td>{dossier.project?.client ?? '—'}</td><td>{t('ppapLevelLabel', { level: dossier.niveau })}</td><td>{versionLabel}</td><td><Status value={dossier.statut} /></td><td>{summary.coverage === null ? '—' : `${summary.coverage}%`}</td><td title={t('ppapLastModifiedUnavailable')}>—</td></tr>
}

function CreateForm({ projects, data, draft, setDraft, hasCreate, checked, errors, submit, creating, unavailable, failure, onCancel }: {
  projects: PpapProjectRow[]; data?: PpapData; draft: PpapCreationDraft; setDraft: (draft: PpapCreationDraft) => void
  hasCreate: boolean; checked: boolean; errors: string[]; submit: () => Promise<void>
  creating: boolean; unavailable: boolean; failure: string; onCancel: () => void
}) {
  const { t } = useTranslation()
  const update = <K extends keyof PpapCreationDraft>(key: K, value: PpapCreationDraft[K]) => setDraft({ ...draft, [key]: value })
  const selectedProject = projects.find(project => project.id === draft.projet_id)
  const product = data?.products.find(item => item.id === selectedProject?.produit_id)
  return <Card className="ppap-form-card"><CardContent><div className="ppap-panel-heading"><h2>{t('ppapCreate')}</h2><LockKeyhole /></div>
    <div className="ppap-notice"><CircleAlert size={17} /><span>{t(unavailable ? 'ppapRpcUnavailable' : 'ppapProfileAfterCreation')}</span></div>
    {!hasCreate && <p role="alert" className="ppap-error-inline">{t('ppapNoPermission')}</p>}
    {failure && <p role="alert" className="ppap-error-inline">{t(failure)}</p>}
    <form onSubmit={event => { event.preventDefault(); void submit() }} noValidate>
      <fieldset className="ppap-form-grid" disabled={!hasCreate || creating}>
        <label>{t('ppapProject')}<select value={draft.projet_id} onChange={event => update('projet_id', event.target.value)}><option value="">{t('ppapSelectProject')}</option>{projects.map(project => <option key={project.id} value={project.id}>{projectLabel(project, data?.products.find(item => item.id === project.produit_id) ?? null, t)}</option>)}</select>{errors.includes('project') && checked && <small className="ppap-field-error">{t('ppapRequired')}</small>}</label>
        <label>{t('ppapReferenceForm')}<input value={draft.reference} maxLength={160} onChange={event => update('reference', event.target.value)} aria-invalid={checked && errors.includes('reference')} />{errors.includes('reference') && checked && <small className="ppap-field-error">{t('ppapRequired')}</small>}</label>
        <label>{t('ppapProduct')}<input value={product ? `${product.reference} · ${product.designation}` : ''} readOnly placeholder={t('ppapUnavailable')} /></label>
        <label>{t('ppapCustomer')}<input value={selectedProject?.client ?? ''} readOnly placeholder={t('ppapUnavailable')} /></label>
        <label>{t('ppapLevel')}<select value={draft.niveau} onChange={event => update('niveau', event.target.value ? Number(event.target.value) : '')}><option value="">—</option>{[1, 2, 3, 4, 5].map(level => <option key={level} value={level}>{t('ppapLevelLabel', { level })}</option>)}</select>{errors.includes('level') && checked && <small className="ppap-field-error">{t('ppapRequired')}</small>}</label>
        <label>{t('ppapSubmissionReason')}<input value={draft.motif} maxLength={4000} onChange={event => update('motif', event.target.value)} /></label>
      </fieldset>
      {checked && (errors.length > 0 || unavailable) && <p className="ppap-local-validation" role="status">{errors.length ? t('ppapInvalidDraft') : t('ppapLocalValidationOnly')}</p>}
      <div className="ppap-form-actions">
        <Button type="button" variant="outline" disabled={creating} onClick={onCancel}>{t('ppapCancel')}</Button>
        <Button type="submit" variant="outline" disabled={!hasCreate || creating || !projects.length}><Check size={16} />{t(unavailable ? 'ppapLocalValidation' : creating ? 'ppapCreating' : 'ppapCreateDraft')}</Button>
        {unavailable && <Button type="button" disabled>{t('ppapCreateDisabled')}</Button>}
      </div>
    </form>
  </CardContent></Card>
}

function Overview({ dossier, selectedVersionId, setSelectedVersionId, selectedVersion }: { dossier: PpapDossier; selectedVersionId: string; setSelectedVersionId: (value: string) => void; selectedVersion?: PpapDossier['versions'][number] }) {
  const { t } = useTranslation()
  const summary = evidenceSummary(dossier, selectedVersion?.id ?? '')
  return <div className="ppap-detail-content">
    <div className="ppap-detail-stats"><Metric icon={Boxes} label={t('ppapAvailable')} value={summary.available ?? '—'} /><Metric icon={CircleAlert} label={t('ppapMissing')} value={summary.missing ?? '—'} alert={Boolean(summary.missing)} /><Metric icon={Layers3} label={t('ppapNotApplicable')} value={summary.notApplicable ?? '—'} /><Metric icon={Gauge} label={t('ppapEvidenceCoverage')} value={summary.coverage === null ? '—' : `${summary.coverage}%`} hint={t('ppapNotApproval')} /></div>
    <div className="ppap-overview-grid"><Card className="ppap-panel"><CardContent><div className="ppap-panel-heading"><div><h2>{t('ppapIdentification')}</h2><p>{dossier.document?.libelle ?? dossier.id}</p></div><BriefcaseBusiness /></div>
      <dl className="ppap-definition-list"><div><dt>{t('ppapProject')}</dt><dd>{projectLabel(dossier.project, dossier.product, t)}</dd></div><div><dt>{t('ppapProduct')}</dt><dd>{dossier.product ? `${dossier.product.reference} · ${dossier.product.designation}` : t('ppapUnavailable')}</dd></div><div><dt>{t('ppapCustomer')}</dt><dd>{dossier.project?.client ?? '—'}</dd></div><div><dt>{t('ppapLevel')}</dt><dd>{t('ppapLevelLabel', { level: dossier.niveau })}</dd></div><div><dt>{t('ppapOfficialStatus')}</dt><dd><Status value={dossier.statut} /></dd></div><div><dt>{t('ppapApprovalDistinct')}</dt><dd>{t('ppapUnavailable')}</dd></div><div><dt>{t('ppapClientDecision')}</dt><dd>{t('ppapUnavailable')}</dd></div></dl>
    </CardContent></Card>
    <Card className="ppap-panel"><CardContent><div className="ppap-panel-heading"><div><h2>{t('ppapEvidence')}</h2><p>{t('ppapVersion')}</p></div><FileText /></div>
      {dossier.versionIsAmbiguous && <p className="ppap-notice"><CircleAlert size={16} />{t('ppapVersionAmbiguous')}</p>}
      {dossier.versions.length > 1 && <label className="ppap-version-select">{t('ppapSelectVersion')}<select value={selectedVersionId} onChange={event => setSelectedVersionId(event.target.value)}><option value="">—</option>{dossier.versions.map(version => <option key={version.id} value={version.id}>v{version.numero} · {displayStatus(version.statut, t)}</option>)}</select></label>}
      {dossier.versions.length === 0 ? <p className="ppap-muted">{t('ppapNoVersion')}</p> : dossier.versions.length === 1 && <p className="ppap-version-one">{t('ppapVersionSingle')} · v{dossier.versions[0]!.numero}</p>}
      {selectedVersion && <div className="ppap-version-info"><span>{t('ppapVersionStatus')}</span><Status value={selectedVersion.statut} /><span>{t('ppapProofCount', { count: selectedVersion.proofsCount })}</span></div>}
      <p className="ppap-disclaimer"><ShieldCheck size={16} />{t('ppapNotApproval')}</p>
    </CardContent></Card></div>
  </div>
}

const proofStatusPriority = [
  ['valide', 'preuve_liee'], ['obsolete', 'preuve_obsolete'], ['invalide', 'preuve_invalide'],
  ['invisible', 'preuve_invisible'], ['plan_en_attente', 'plan_en_attente'],
] as const

function Elements({ dossier, versionId, setVersionId, previewOnly, writable, onChanged }: {
  dossier: PpapDossier; versionId: string; setVersionId: (value: string) => void
  previewOnly: boolean; writable: boolean; onChanged: () => void
}) {
  const { t, i18n } = useTranslation()
  const [source, setSource] = useState('all')
  const [status, setStatus] = useState('all')
  const [applicability, setApplicability] = useState('all')
  const [editing, setEditing] = useState('')
  const [states, setStates] = useState<PpapLinkedProof[]>([])
  const [stateError, setStateError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const draft = dossier.versions.some(version => version.id === versionId && version.statut === 'brouillon')
  useEffect(() => {
    if (!versionId || previewOnly) return
    let active = true
    void loadPpapProofStates(versionId).then(result => {
      if (active) { setStates(result); setStateError(false) }
    }).catch(() => {
      if (active) setStateError(true)
    })
    return () => { active = false }
  }, [versionId, previewOnly, refresh])
  const records = new Map(dossier.elements.filter(element => element.version_id === versionId).map(element => [element.numero, element]))
  const versionElements = ppapElements.map(definition => {
    const element = records.get(definition.number)
    const proofStates = new Map(states.filter(state => state.element_id === element?.id).map(state => [state.version_document_id, state.etat]))
    const serverStatus = element?.applicabilite
      ? proofStatusPriority.find(([state]) => [...proofStates.values()].includes(state))?.[1]
      : undefined
    const managed = element?.statut.startsWith('profil_')
    const planPending = Boolean(draft && managed && element?.applicabilite && definition.number === 7 && !element.proofs.length)
    const pswPending = Boolean(draft && managed && element?.applicabilite && definition.number === 18)
    const evidenceStatus = planPending ? 'plan_en_attente' : pswPending ? 'psw_en_attente' : serverStatus ?? getPpapEvidenceStatus(element)
    return { definition, element, evidenceStatus, managed, planPending, pswPending, proofStates }
  })
  const elements = versionElements.filter(({ definition, element, evidenceStatus }) =>
    (source === 'all' || definition.source === source)
    && (status === 'all' || evidenceStatus === status)
    && (applicability === 'all' || (element?.statut === 'applicabilite_a_definir' ? 'pending' : String(element?.applicabilite)) === applicability))
  const statuses = [...new Set(versionElements.map(item => item.evidenceStatus))].sort()
  const sources = [...new Set(ppapElements.map(definition => definition.source))].sort()
  return <Card className="ppap-list-card"><CardContent><div className="ppap-list-heading"><div><h2>{t('ppapElements')}</h2><p>{t('ppapEvidence')}</p></div>{dossier.versions.length > 1 && <label className="ppap-version-select">{t('ppapSelectVersion')}<select value={versionId} onChange={event => setVersionId(event.target.value)}><option value="">—</option>{dossier.versions.map(version => <option key={version.id} value={version.id}>v{version.numero} · {displayStatus(version.statut, t)}</option>)}</select></label>}</div>
    {!versionId ? <div className="ppap-empty"><Boxes /><p>{t('ppapEmptyElements')}</p></div> : <>
      <div className="ppap-element-filters"><Filter size={16} /><label><span>{t('ppapSourceFilter')}</span><select value={source} onChange={event => setSource(event.target.value)}><option value="all">{t('ppapAllSources')}</option>{sources.map(item => <option key={item} value={item}>{t(`ppapSource_${item}`)}</option>)}</select></label><label><span>{t('ppapElementStatusFilter')}</span><select value={status} onChange={event => setStatus(event.target.value)}><option value="all">{t('ppapAllElementStatuses')}</option>{statuses.map(item => <option key={item} value={item}>{displayStatus(item, t)}</option>)}</select></label><label><span>{t('ppapApplicabilityFilter')}</span><select value={applicability} onChange={event => setApplicability(event.target.value)}><option value="all">{t('ppapAllApplicability')}</option><option value="true">{t('ppapApplicable')}</option><option value="false">{t('ppapNotApplicableShort')}</option><option value="pending">{t('ppapApplicabilityPending')}</option></select></label><span className="ppap-element-count">{t('ppapElementResults', { visible: elements.length, total: versionElements.length })}</span></div>
      {stateError && <p role="alert" className="ppap-notice">{t('ppapProofStateError')}</p>}
      {elements.length === 0 ? <div className="ppap-empty"><Search /><p>{t('ppapNoElementResults')}</p></div> : <div className="ppap-element-grid">{elements.map(({ definition, element, evidenceStatus, managed, planPending, pswPending, proofStates }) => (
        <article key={definition.number} className={`ppap-element-card ${evidenceStatus}`}>
          <span className="ppap-element-number">{String(definition.number).padStart(2, '0')}</span>
          <div className="ppap-element-heading"><h3>{i18n.language.startsWith('fr') ? definition.fr : definition.en}</h3><span>{t(`ppapSource_${definition.source}`)}</span></div>
          <Status value={evidenceStatus} />
          {element && evidenceStatus !== 'applicabilite_a_definir' && <>
            <div className="ppap-element-meta">
              <span>{t('ppapApplicability')} · {element.applicabilite ? t('ppapApplicable') : t('ppapNotApplicableShort')}</span>
              {!element.applicabilite && <p>{t('ppapReason')} · {element.justification || t('ppapUnavailable')}</p>}
            </div>
            {definition.number === 7 && !previewOnly && element?.applicabilite &&
              <PpapPlanEvidence version={versionId} writable={draft && writable} onChanged={() => { setRefresh(value => value + 1); onChanged() }} />}
            {editing === element.id && !previewOnly && writable && draft && managed
              ? <PpapEvidenceEditor key={element.id} element={element} states={proofStates} onChanged={() => {
                setRefresh(value => value + 1)
                onChanged()
              }} />
              : <div className="ppap-proof-list">
                {element.proofs.map(proof => {
                  const state = proofStates.get(proof.version_document_id)
                  return <div key={proof.version_document_id} className="ppap-evidence-link">
                    {state !== 'invisible' && <ProofDetails proof={proof} elementNumber={element.numero} previewOnly={previewOnly} />}
                    {state && <span>{t(proofStateLabels[state])}</span>}
                  </div>
                })}
                {!element.proofs.length && element.applicabilite && !planPending && !pswPending && <span className="ppap-proof-empty"><FileText size={14} />{t('ppapNoProof')}</span>}
              </div>}
            {!previewOnly && writable && draft && managed &&
              ((element.applicabilite && !planPending && !pswPending) || element.proofs.length > 0) &&
              <Button type="button" variant="outline" aria-expanded={editing === element.id}
                onClick={() => setEditing(current => current === element.id ? '' : element.id)}>
                {t(editing === element.id ? 'ppapProofClose' : 'ppapProofManage')}
              </Button>}
          </>}
        </article>
      ))}</div>}
    </>}
  </CardContent></Card>
}

function Requirements({ dossier, versionId, data, language }: { dossier: PpapDossier; versionId: string; data?: PpapData; language: 'fr' | 'en' }) {
  const { t } = useTranslation()
  const requirements = data?.previewOnly
    ? data.customerRequirements?.filter(item => item.client === dossier.project?.client && item.level === dossier.niveau) ?? []
    : []
  const currentElements = dossier.elements.filter(element => element.version_id === versionId)
  return <div className="ppap-requirements-view">
    <Card className="ppap-panel"><CardContent><div className="ppap-panel-heading"><div><h2>{t('ppapLevel')} {dossier.niveau}</h2><p>{t('ppapLevelGuidanceDisclaimer')}</p></div><BookOpenCheck /></div><div className="ppap-level-guidance">{ppapLevelGuidance[language].map((description, index) => <article key={index} className={index + 1 === dossier.niveau ? 'is-current' : ''}><span>{t('ppapLevelLabel', { level: index + 1 })}{index + 1 === dossier.niveau && <strong>{t('ppapCurrentLevel')}</strong>}</span><p>{description}</p></article>)}</div></CardContent></Card>
    <Card className="ppap-panel"><CardContent><div className="ppap-panel-heading"><div><h2>{t('ppapCustomerRequirements')}</h2><p>{dossier.project?.client ?? t('ppapUnavailable')} · {t('ppapLevelLabel', { level: dossier.niveau })}</p></div><Info /></div>
      {requirements.length ? <><div className="ppap-preview-config-label"><Sparkles size={15} />{t('ppapPreviewRequirementsOnly')} · {requirements[0]!.version} · {requirements[0]!.effectiveDate}</div><div className="ppap-requirement-list">{requirements.map(requirement => {
        const element = currentElements.find(item => item.numero === requirement.elementNumber)
        const definition = ppapElementByNumber.get(requirement.elementNumber)
        return <article key={`${requirement.version}:${requirement.elementNumber}`}><span className="ppap-element-number">{String(requirement.elementNumber).padStart(2, '0')}</span><div><h3>{definition ? (language === 'fr' ? definition.fr : definition.en) : t('ppapElementNumber', { number: requirement.elementNumber })}</h3><p>{t('ppapExpectedDocument')}: {requirement.document}</p>{element && !element.applicabilite && element.justification && <small>{t('ppapReason')}: {element.justification}</small>}</div><span className={`ppap-requirement-state ${requirement.required ? 'is-required' : 'is-optional'}`}>{requirement.required ? t('ppapRequiredByCustomer') : t('ppapOptionalByCustomer')}</span></article>
      })}</div></> : <div className="ppap-requirements-empty"><BookOpenCheck /><p>{t('ppapNoCustomerProfile')}</p><small>{t('ppapNoUniversalMatrix')}</small></div>}
    </CardContent></Card>
  </div>
}
