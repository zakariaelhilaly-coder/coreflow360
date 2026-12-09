import {apqpErrorMessage,templateSchedule} from './apqp-template'
import { CatalogueOperations, ProjectOperations } from './apqp-operations'
import { useEffect, useState } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'
import {
  AlertCircle, ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, Check, ChevronDown,
  CircleAlert, ClipboardCheck, Clock3, Factory, Flag, FolderKanban, Gauge, Layers3,
  ListFilter, Plus, Search, ShieldCheck, Sparkles, Target, UsersRound,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { AccessContext } from '@/services/permissions/access'
import { can } from '@/services/permissions/access'
import { apqpCall, loadAPQP, type APQPData, type APQPProject, type APQPPhase, type APQPRevision } from '@/features/apqp/apqp-service'
import './apqp.css'

type View = 'overview' | 'plan' | 'milestones' | 'characteristics'
type Draft = { project: string; client: string; product: string; model: string; owner: string; start: string; due: string }
type ChecklistItem = { label: string; completed: boolean }

const phaseLabels = ['phaseOne', 'phaseTwo', 'phaseThree', 'phaseFour', 'phaseFive'] as const
const completeStatuses = new Set(['termine', 'terminee', 'complete', 'completed', 'publie', 'approuve'])

function isComplete(status: string) { return completeStatuses.has(status.toLowerCase()) }
function normalizeSearch(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim() }
function countLabel(t: TFunction, count: number, singular: string, plural: string) {
  return t(count === 1 ? singular : plural, { count })
}
function todayISO() { return new Date().toISOString().slice(0, 10) }
function dateValue(value: string | null | undefined) { return value ? new Date(`${value.slice(0, 10)}T00:00:00`) : undefined }
function formatDate(value: string | null | undefined, language: string) {
  const date = dateValue(value)
  return date ? new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date) : '—'
}
function safeChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(item => {
    if (!item || typeof item !== 'object') return []
    const data = item as Record<string, unknown>
    const label = typeof data.label === 'string' ? data.label : typeof data.libelle === 'string' ? data.libelle : ''
    if (!label) return []
    return [{ label, completed: data.done === true || data.completed === true || data.termine === true }]
  })
}
function signatureDetails(value: unknown): { signer?: string; date?: string; decision?: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const record = value as Record<string, unknown>
  const text = (...keys: string[]) => keys.map(key => record[key]).find((item): item is string => typeof item === 'string' && item.length > 0)
  return {
    signer: text('signataire', 'signer', 'signer_name', 'utilisateur_nom'),
    date: text('date_signature', 'signed_at', 'date'),
    decision: text('decision'),
  }
}
function specification(revision: APQPRevision) {
  const unit = revision.unite ? ` ${revision.unite}` : ''
  if (revision.lsl !== null && revision.usl !== null) return `${revision.lsl} ≤ ${revision.nominal ?? '—'} ≤ ${revision.usl}${unit}`
  if (revision.lsl !== null) return `${revision.lsl} ≤ ${revision.nominal ?? '—'}${unit}`
  if (revision.usl !== null) return `${revision.nominal ?? '—'} ≤ ${revision.usl}${unit}`
  return `${revision.nominal ?? '—'}${unit}`
}
function currentRevision(revisions: APQPRevision[]) {
  return [...revisions].sort((a, b) => b.numero - a.numero)[0]
}

export function APQPWorkspace({ context }: { context: AccessContext }) {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<APQPData>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [selectedId, setSelectedId] = useState('')
  const [view, setView] = useState<View>('overview')
  const [saveStatus, setSaveStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState<Draft>({ project: '', client: '', product: '', model: '', owner: '', start: '', due: '' })

  useEffect(() => {
    let live = true
    void loadAPQP(context).then(result => {
      if (!live) return
      setData(result)
      setSelectedId(current => result.projects.some(project => project.id === current) ? current : '')
      setLoading(false)
    }).catch(() => {
      if (live) { setError(true); setData(undefined); setLoading(false) }
    })
    return () => { live = false }
  }, [context, reload])

  const projects = data?.projects ?? []
  const selectedProject = projects.find(project => project.id === selectedId)
  const canCreate = !context.projet_id && can(context, 'apqp', 'C')
  const visibleProjects = projects.filter(project => {
    const product = data?.products.find(item => item.id === project.produit_id)
    const searchable = normalizeSearch(`${project.titre_apqp ?? ''} ${product?.designation ?? ''} ${product?.reference ?? ''} ${project.client ?? ''}`)
    const textMatch = !normalizeSearch(query) || searchable.includes(normalizeSearch(query))
    const statusMatch = status === 'all' || project.statut.toLowerCase() === status
    return textMatch && statusMatch
  })

  const projectPhases = data?.phases.filter(phase => phase.projet_id === selectedProject?.id).sort((a, b) => a.numero - b.numero) ?? []
  const projectDeliverables = data?.deliverables.filter(item => item.projet_id === selectedProject?.id) ?? []
  const projectMilestones = data?.milestones.filter(item => item.projet_id === selectedProject?.id).sort((a, b) => (a.echeance ?? '').localeCompare(b.echeance ?? '')) ?? []
  const projectCharacteristics = data?.characteristics.filter(item => item.projet_id === selectedProject?.id) ?? []
  const projectRevisions = data?.revisions.filter(item => item.projet_id === selectedProject?.id) ?? []
  const overdue = data?.deliverables.filter(item => item.statut && !isComplete(item.statut) && item.echeance && item.echeance < todayISO()).length ?? 0
  const completedDeliverables = data?.deliverables.filter(item => isComplete(item.statut)).length ?? 0
  const totalDeliverables = data?.deliverables.length ?? 0
  const completion = totalDeliverables ? Math.round(completedDeliverables / totalDeliverables * 100) : 0

  const beginCreate = () => {
    setSelectedId('')
    setCreating(true); setSaveStatus('')
    setDraft({ project: '', client: '', product: '', model: '', owner: '', start: '', due: '' })
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!data?.catalogue || !canCreate || saving) return
    setSaving(true); setSaveStatus('')
    try {
      const id = await apqpCall('apqp_creer', {
        p_site:context.site_id,p_modele:draft.model,p_produit:draft.product,p_titre:draft.project,p_client:draft.client,
        p_responsable:draft.owner||null,p_debut:draft.start||null,p_fin:draft.due||null,
      })
      setCreating(false);setSelectedId(id);setReload(value=>value+1)
    } catch (error) {
      setSaveStatus(apqpErrorMessage(error,i18n.language.startsWith('en')))
    } finally { setSaving(false) }
  }

  const backToList = () => { setCreating(false); setSelectedId('') }

  if (loading) return <section className="apqp-shell"><div className="apqp-loading" role="status"><span className="apqp-spinner" />{t('apqpLoading')}</div></section>
  if (error || !data) return <section className="apqp-shell"><div className="apqp-state apqp-error" role="alert">
    <AlertCircle size={21} /><div><h2>{t('apqpLoadError')}</h2><p>{t('apqpLoadErrorBody')}</p></div>
    <Button variant="outline" onClick={() => { setLoading(true); setError(false); setReload(value => value + 1) }}>{t('retry')}</Button>
  </div></section>

  return <section className={data.catalogue ? "apqp-shell apqp-connected" : "apqp-shell"} aria-labelledby="apqp-title">
    <header className="apqp-heading">
      <div>
        <div className="apqp-eyebrow"><Factory size={15} />{t('apqpEyebrow')}</div>
        <h1 id="apqp-title">{t('apqpTitle')}</h1>
        <p>{t('apqpIntro')}</p>
      </div>
      <div className="apqp-heading-actions">
        {(!data.catalogue || !can(context,'apqp','U')) && <span className="apqp-readonly"><ShieldCheck size={15} />{t('apqpReadOnly')}</span>}
        <Button className="apqp-primary-action" onClick={beginCreate}><Plus size={17} />{t('apqpNewProject')}</Button>
      </div>
    </header>

    {creating ? <ProjectForm data={data} draft={draft} setDraft={setDraft} onSubmit={event=>void saveProject(event)} onCancel={backToList} canCreate={canCreate} saving={saving} status={saveStatus} />
      : selectedProject ? <>
        <button type="button" className="apqp-back" onClick={backToList}><ArrowLeft size={16} />{t('apqpBackProjects')}</button>
        <ProjectDetail project={selectedProject} product={data.products.find(product => product.id === selectedProject.produit_id)} phases={projectPhases} deliverables={projectDeliverables} owners={data.owners}
          milestones={projectMilestones} characteristics={projectCharacteristics} revisions={projectRevisions}
          view={view} setView={setView} language={i18n.language} canWrite={can(context, 'apqp', 'U')}
          operations={data.catalogue && <ProjectOperations key={selectedProject.id} data={data} project={selectedProject} context={context}
            view={view} refresh={()=>setReload(value=>value+1)} />} />

      </> : <>
        {data.catalogue && <CatalogueOperations data={data} context={context} refresh={()=>setReload(value=>value+1)} />}
        <div className="apqp-metrics">
          <Metric icon={<FolderKanban />} label={t('apqpMetricProjects')} value={projects.length} hint={t('apqpMetricProjectsHint')} />
          <Metric icon={<Gauge />} label={t('apqpMetricProgress')} value={`${completion}%`} hint={t('apqpProgressBasis', { done: completedDeliverables, total: totalDeliverables })} />
          <Metric icon={<CircleAlert />} label={t('apqpMetricOverdue')} value={overdue} hint={t('apqpOverdueHint')} alert={overdue > 0} />
          <Metric icon={<Flag />} label={t('apqpMetricMilestones')} value={data.milestones.length} hint={t('apqpMilestoneHint')} />
        </div>

        <Card className="apqp-list-card">
          <div className="apqp-list-head">
            <div><h2>{t('apqpProjects')}</h2><p>{t('apqpResultsCount', { visible: visibleProjects.length, total: projects.length })}</p></div>
            <div className="apqp-filters">
              <label className="apqp-search"><Search size={17} /><span className="sr-only">{t('apqpSearch')}</span>
                <input value={query} onChange={event => setQuery(event.target.value)} placeholder={t('apqpSearch')} /></label>
              <label className="apqp-status-filter"><ListFilter size={16} /><span className="sr-only">{t('apqpFilterStatus')}</span>
                <select value={status} onChange={event => setStatus(event.target.value)}>
                  <option value="all">{t('apqpAllStatuses')}</option>
                  <option value="actif">{t('apqpActive')}</option><option value="brouillon">{t('apqpDraft')}</option>
                  <option value="termine">{t('apqpComplete')}</option><option value="suspendu">{t('apqpPaused')}</option>
                </select></label>
            </div>
          </div>
          {visibleProjects.length ? <div className="apqp-project-grid">{visibleProjects.map(project => {
            const phases = data.phases.filter(item => item.projet_id === project.id)
            const deliverables = data.deliverables.filter(item => item.projet_id === project.id)
            const product = data.products.find(item => item.id === project.produit_id)
            const done = deliverables.filter(item => isComplete(item.statut)).length
            const progress = deliverables.length ? Math.round(done / deliverables.length * 100) : 0
            const late = deliverables.filter(item => !isComplete(item.statut) && item.echeance && item.echeance < todayISO()).length
            return <button type="button" className="apqp-project-card" key={project.id} onClick={() => setSelectedId(project.id)}>
              <span className="apqp-project-top"><span className="apqp-project-icon"><Layers3 size={18} /></span><Status status={project.statut} t={t} /><ArrowRight size={16} /></span>
              <strong>{project.titre_apqp ?? product?.designation ?? project.client ?? t('apqpUntitled')}</strong>
              <span className="apqp-project-customer">{project.client}{product ? ` · ${product.reference}` : ''}</span>
              <span className="apqp-project-meta">{countLabel(t, phases.length, 'apqpPhaseCountOne', 'apqpPhaseCount')}<i />{countLabel(t, deliverables.length, 'apqpDeliverableCountOne', 'apqpDeliverableCount')}</span>
              <span className="apqp-progress-label"><span>{t('apqpProgress')}</span><strong>{progress}%</strong></span>
              <span className="apqp-progress-track"><span style={{ width: `${progress}%` }} /></span>
              <span className="apqp-project-bottom">{late ? <em><CircleAlert size={14} />{t('apqpLateCount', { count: late })}</em> : <span>{t('apqpOnTrack')}</span>}<small>{t('apqpOpenProject')}</small></span>
            </button>
          })}</div> : <div className="apqp-empty"><div className="apqp-empty-icon"><FolderKanban size={24} /></div>
            <h3>{projects.length ? t('apqpNoSearchResults') : t('apqpNoProjects')}</h3>
            <p>{projects.length ? t('apqpNoSearchResultsBody') : t('apqpNoProjectsBody')}</p>
            {!projects.length && <Button className="apqp-primary-action" onClick={beginCreate}><Plus size={16} />{t('apqpNewProject')}</Button>}
          </div>}
        </Card>
      </>}
  </section>
}

function Metric({ icon, label, value, hint, alert = false }: { icon: ReactNode; label: string; value: string | number; hint: string; alert?: boolean }) {
  return <Card className={`apqp-metric${alert ? ' is-alert' : ''}`}><CardContent>
    <span className="apqp-metric-icon">{icon}</span><span className="apqp-metric-label">{label}</span>
    <strong>{value}</strong><small>{hint}</small>
  </CardContent></Card>
}

function Status({ status, t }: { status: string; t: (key: string) => string }) {
  const key = status.toLowerCase()
  const label = ({ actif: 'apqpActive', brouillon: 'apqpDraft', planifie: 'apqpPlanned', en_cours: 'apqpInProgress', termine: 'apqpComplete', publie: 'apqpPublished', approuve: 'apqpApproved', suspendu: 'apqpPaused' } as Record<string, string>)[key] ?? status
  return <span className={`apqp-status-pill status-${key}`}>{t(label)}</span>
}

function SignatureRecord({ value, decision, language, t }: { value: unknown; decision: string | null; language: string; t: (key: string) => string }) {
  const details = signatureDetails(value)
  const decisionKey = ({ go: 'apqpDecisionGo', reserve: 'apqpDecisionReserve', stop: 'apqpDecisionStop' } as Record<string, string>)[details.decision ?? decision ?? '']
  return <div className="apqp-signed"><BadgeCheck size={16} /><strong>{t('apqpSignedRecord')}</strong>
    {details.signer && <span>{t('apqpSigner')}: {details.signer}</span>}
    {details.date && <span>{t('apqpSignatureDate')}: {formatDate(details.date, language)}</span>}
    {decisionKey && <span>{t('apqpSignatureDecision')}: {t(decisionKey)}</span>}
  </div>
}

function ProjectForm({ data, draft, setDraft, onSubmit, onCancel, canCreate, saving, status }: {
  data: APQPData; draft: Draft; setDraft: (draft: Draft) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void; canCreate: boolean; saving:boolean; status:string
}) {
  const {t,i18n}=useTranslation()
  const phases=data.models.find(item=>item.id===draft.model)?.contenu?.phases??[]
  let dates:ReturnType<typeof templateSchedule>=[]
  let invalidDates=''
  try{dates=templateSchedule(phases,draft.start||null,draft.due||null)}
  catch(error){invalidDates=apqpErrorMessage(error,i18n.language.startsWith('en'))}
  return <Card className="apqp-form-card">
    <div className="apqp-form-heading"><div className="apqp-section-icon"><Plus size={19} /></div><div><h2>{t('apqpCreateHeading')}</h2><p>{t('apqpCreateIntro')}</p></div></div>
    {!data.catalogue && <div className="apqp-rpc-notice"><ShieldCheck size={18} /><div><strong>{t('apqpWritesUnavailable')}</strong><p>{canCreate ? t('apqpWritesUnavailableBody') : t('apqpCreatePermissionBody')}</p></div></div>}
    {data.catalogue&&<h3>Smart Project Builder</h3>}
    {status&&<p role="alert">{status}</p>}
    <form onSubmit={onSubmit}>
      <div className="apqp-form-grid">
        <label>{t('apqpProjectName')}<input value={draft.project} onChange={event => setDraft({ ...draft, project: event.target.value })} placeholder={t('apqpProjectPlaceholder')} required /></label>
        <label>{t('apqpCustomer')}<input value={draft.client} onChange={event => setDraft({ ...draft, client: event.target.value })} placeholder={t('apqpCustomerPlaceholder')} required /></label>
        <label>{t('apqpProduct')}<select aria-label={t('apqpProduct')} value={draft.product} onChange={event => setDraft({ ...draft, product: event.target.value })}>
          <option value="">{t('apqpSelectProduct')}</option>{data.products.map(product => <option key={product.id} value={product.id}>{product.reference} · {product.designation}</option>)}
        </select>{!data.products.length && <small>{t('apqpProductsUnavailable')}</small>}</label>
        <label>{t('apqpTemplate')}<select aria-label={t('apqpTemplate')} value={draft.model} onChange={event => setDraft({ ...draft, model: event.target.value })}>
          <option value="">{t('apqpSelectTemplate')}</option>{data.models.filter(model=>!data.catalogue||model.statut_apqp==='approuve').map(model => <option key={model.id} value={model.id}>{model.client} · {model.type} · v{model.version}</option>)}
          <option value="aiag">AIAG APQP</option><option value="as9145">AS9145</option><option value="customer">{t('apqpCustomerTemplate')}</option>
        </select></label>
        <label>{t('apqpProjectOwner')}<select value={draft.owner} onChange={event => setDraft({ ...draft, owner: event.target.value })}>
          <option value="">{t('apqpSelectOwner')}</option>{Object.entries(data.owners).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>{!Object.keys(data.owners).length && <small>{t('apqpOwnersUnavailable')}</small>}</label>
        <label>{t('apqpPlannedStart')}<input type="date" value={draft.start} onChange={event => setDraft({ ...draft, start: event.target.value })} /></label>
        <label>{t('apqpProjectDue')}<input type="date" value={draft.due} onChange={event => setDraft({ ...draft, due: event.target.value })} /></label>
      </div>
      <div className="apqp-form-note"><CalendarDays size={16} /><span>{t('apqpCreatePhaseNote')}</span></div>
      {invalidDates&&<p role="alert">{invalidDates}</p>}
      {phases.length>0&&<ol className="apqp-template-summary">{phases.map((phase,index)=><li key={index}>
        <strong>{phase.label}</strong>
        {dates[index]?.start&&<span> · {formatDate(dates[index].start,i18n.language)} – {formatDate(dates[index].end,i18n.language)}</span>}
        {(phase.deliverables?.length??0)>0&&<ul>{phase.deliverables?.map((item,i)=><li key={i}>{t('apqpDeliverable')} · {item}</li>)}</ul>}
        {(phase.milestones?.length??0)>0&&<ul>{phase.milestones?.map((item,i)=><li key={i}>{item.label}</li>)}</ul>}
      </li>)}</ol>}
      <div className="apqp-form-actions"><Button type="button" variant="outline" onClick={onCancel}>{t('apqpCancel')}</Button>
        <Button className="apqp-primary-action" type="submit" disabled={!canCreate || !data.catalogue || saving || Boolean(invalidDates) || !draft.model || !draft.product}>{data.catalogue ? t('apqpNewProject') : t('apqpSaveDisabled')}</Button></div>
    </form>
  </Card>
}

function ProjectDetail({ project, product, phases, deliverables, owners, milestones, characteristics, revisions, view, setView, language, canWrite, operations }: {
  project: APQPProject; product?: APQPData['products'][number]; phases: APQPPhase[]; deliverables: APQPData['deliverables']; owners: Record<string, string>; milestones: APQPData['milestones'];
  characteristics: APQPData['characteristics']; revisions: APQPRevision[]; view: View; setView: (view: View) => void; language: string; canWrite: boolean; operations?:ReactNode
}) {
  const { t } = useTranslation()
  const tabs: { id: View; icon: ReactNode; label: string }[] = [
    { id: 'overview', icon: <Gauge size={16} />, label: t('apqpOverview') },
    { id: 'plan', icon: <CalendarDays size={16} />, label: t('apqpPlanning') },
    { id: 'milestones', icon: <Flag size={16} />, label: t('apqpMilestones') },
    { id: 'characteristics', icon: <Target size={16} />, label: t('apqpCharacteristics') },
  ]
  return <>
    <div className="apqp-detail-heading"><div><span className="apqp-eyebrow">{t('apqpProjectLabel')}</span><h2>{project.titre_apqp ?? product?.designation ?? project.client ?? t('apqpUntitled')}</h2>
      {product && <p className="apqp-customer-line">{project.client} · {product.reference}</p>}
      <div className="apqp-detail-meta"><span><Factory size={15} />{t('apqpSiteProject')}</span><Status status={project.statut} t={t} /></div></div>
      <div className="apqp-detail-actions"><Button variant="outline" disabled title={t('apqpWritesUnavailable')} data-legacy-write><Plus size={16} />{t('apqpEditProject')}</Button></div></div>
    <nav className="apqp-tabs" aria-label={t('apqpProjectNavigation')}>
      {tabs.map(tab => <button key={tab.id} type="button" className={view === tab.id ? 'is-active' : ''} aria-current={view === tab.id ? 'page' : undefined} onClick={() => setView(tab.id)}>{tab.icon}{tab.label}</button>)}
    </nav>
    {view === 'overview' && <Overview phases={phases} deliverables={deliverables} milestones={milestones} revisions={revisions} language={language} />}
    {view === 'plan' && <Planning phases={phases} deliverables={deliverables} owners={owners} language={language} canWrite={canWrite} operations={operations} />}
    {view === 'milestones' && <Milestones phases={phases} milestones={milestones} owners={owners} language={language} canWrite={canWrite} />}
    {view === 'characteristics' && <Characteristics characteristics={characteristics} revisions={revisions} canWrite={canWrite} />}
    {view !== 'plan' && operations}
  </>
}

function Overview({ phases, deliverables, milestones, revisions, language }: {
  phases: APQPPhase[]; deliverables: APQPData['deliverables']; milestones: APQPData['milestones']; revisions: APQPRevision[]; language: string
}) {
  const { t } = useTranslation()
  const done = deliverables.filter(item => isComplete(item.statut)).length
  const progress = deliverables.length ? Math.round(done / deliverables.length * 100) : 0
  return <div className="apqp-detail-content">
    <div className="apqp-detail-stats"><MiniStat icon={<Layers3 />} label={t('apqpPhases')} value={`${phases.length}/5`} />
      <MiniStat icon={<ClipboardCheck />} label={t('apqpDeliverables')} value={`${done}/${deliverables.length}`} />
      <MiniStat icon={<Flag />} label={t('apqpMilestones')} value={milestones.length} />
      <MiniStat icon={<Target />} label={t('apqpCharacteristics')} value={revisions.length} /></div>
    <div className="apqp-content-grid">
      <Card className="apqp-panel"><div className="apqp-panel-heading"><div><h3>{t('apqpFivePhases')}</h3><p>{t('apqpPhaseOverview')}</p></div><span className="apqp-overall-progress">{progress}%</span></div>
        <div className="apqp-phase-list">{phaseLabels.map((key, index) => {
          const phase = phases.find(item => item.numero === index + 1)
          const items = phase ? deliverables.filter(item => item.phase_id === phase.id) : []
          const complete = items.filter(item => isComplete(item.statut)).length
          return <div className="apqp-phase-row" key={key}><span className={`apqp-phase-number${phase && phase.statut === 'termine' ? ' is-done' : ''}`}>{phase?.statut === 'termine' ? <Check size={14} /> : `0${index + 1}`}</span>
            <div className="apqp-phase-copy"><strong>{phase?.libelle ?? t(key)}</strong><small>{phase ? countLabel(t, items.length, 'apqpDeliverableCountOne', 'apqpDeliverableCount') : t('apqpPhaseNotCreated')}</small></div>
            <span className="apqp-phase-progress">{items.length ? `${Math.round(complete / items.length * 100)}%` : '—'}</span>
          </div>
        })}</div>
      </Card>
      <Card className="apqp-panel"><div className="apqp-panel-heading"><div><h3>{t('apqpNextMilestones')}</h3><p>{t('apqpMilestonesSubtitle')}</p></div><Flag size={18} /></div>
        {milestones.filter(milestone => !isComplete(milestone.statut)).length ? <ul className="apqp-upcoming">{milestones.filter(milestone => !isComplete(milestone.statut)).slice(0, 4).map(milestone => <li key={milestone.id}><span className="apqp-upcoming-date">{formatDate(milestone.echeance, language)}</span><span><strong>{milestone.libelle}</strong><small>{t('apqpPhaseNumber', { number: phases.find(item => item.id === milestone.phase_id)?.numero ?? '—' })}</small></span><Status status={milestone.statut} t={t} /></li>)}</ul>
          : <EmptyInline text={t('apqpNoMilestones')} />}
      </Card>
    </div>
  </div>
}

function MiniStat({ icon, label, value }: { icon: ReactNode; label: string; value: string | number }) {
  return <Card className="apqp-mini-stat"><CardContent><span>{icon}</span><small>{label}</small><strong>{value}</strong></CardContent></Card>
}

function Planning({ phases, deliverables, owners, language, canWrite, operations }: { phases: APQPPhase[]; deliverables: APQPData['deliverables']; owners: Record<string, string>; language: string; canWrite: boolean; operations?:ReactNode }) {
  const { t } = useTranslation()
  const [range, setRange] = useState<number | 'all'>(6)
  const [selected, setSelected] = useState('')
  const [expandedPhase, setExpandedPhase] = useState('')
  const ganttItems: GanttItem[] = [
    ...phases.map(phase => ({ id: phase.id, label: phase.libelle, start: phase.debut, end: phase.echeance, type: 'phase' as const, status: phase.statut, owner: phase.responsable_id ? owners[phase.responsable_id] ?? t('apqpResponsibleAssigned') : t('apqpUnassigned') })),
    ...deliverables.map(item => ({ id: item.id, label: item.libelle, start: item.echeance, end: item.echeance, type: 'deliverable' as const, status: item.statut, owner: item.responsable_id ? owners[item.responsable_id] ?? t('apqpResponsibleAssigned') : t('apqpUnassigned') })),
  ]
  const dated = ganttItems.filter(item => item.start || item.end)
  const chosen = ganttItems.find(item => item.id === selected)
  return <div className="apqp-detail-content">
    <div className="apqp-planning-heading"><div><h3>{t('apqpFivePhases')}</h3><p>{t('apqpPlanningIntro')}</p></div>
      <Button disabled title={t('apqpWritesUnavailable')} data-legacy-write><Plus size={16} />{t('apqpAddDeliverable')}</Button></div>
    {!phases.length && <div className="apqp-state"><Layers3 size={22} /><p>{t('apqpNoPhases')}</p></div>}
    <div className="apqp-phase-management">{phaseLabels.map((label, index) => {
      const phase = phases.find(item => item.numero === index + 1)
      const items = phase ? deliverables.filter(item => item.phase_id === phase.id) : []
      return <Card className="apqp-phase-card" key={label}><CardContent>
        <div className="apqp-phase-card-top"><span className="apqp-phase-number">0{index + 1}</span>{phase ? <Status status={phase.statut} t={t} /> : <span className="apqp-status-pill status-missing">{t('apqpMissing')}</span>}</div>
        <h4>{phase?.libelle ?? t(label)}</h4><p>{countLabel(t, items.length, 'apqpDeliverableCountOne', 'apqpDeliverableCount')}</p>
        <div className="apqp-phase-dates"><span><CalendarDays size={14} />{formatDate(phase?.debut, language)}</span><ArrowRight size={14} /><span>{formatDate(phase?.echeance, language)}</span></div>
        <button type="button" className="apqp-inline-edit" disabled title={t('apqpWritesUnavailable')} data-legacy-write><UsersRound size={14} />{phase?.responsable_id ? owners[phase.responsable_id] ?? t('apqpResponsibleAssigned') : t('apqpAssignResponsible')}</button>
        <button type="button" className="apqp-phase-details-toggle" aria-expanded={expandedPhase === phase?.id} disabled={!phase} onClick={() => phase && setExpandedPhase(expandedPhase === phase.id ? '' : phase.id)}>{t(expandedPhase === phase?.id ? 'apqpHidePhaseDetails' : 'apqpViewPhaseDetails')} <ChevronDown size={14} /></button>
      </CardContent></Card>
    })}</div>
    {expandedPhase && phases.some(phase => phase.id === expandedPhase) && <Card className="apqp-phase-detail" aria-live="polite">
      {(() => { const phase = phases.find(item => item.id === expandedPhase)!; const items = deliverables.filter(item => item.phase_id === phase.id)
        return <><div className="apqp-panel-heading"><div><h3>{phase.libelle}</h3><p>{phase.responsable_id ? owners[phase.responsable_id] ?? t('apqpResponsibleAssigned') : t('apqpUnassigned')} · {formatDate(phase.debut, language)} – {formatDate(phase.echeance, language)}</p></div><Status status={phase.statut} t={t} /></div>
          {items.length ? <div className="apqp-table-scroll"><table><thead><tr><th>{t('apqpDeliverable')}</th><th>{t('apqpResponsible')}</th><th>{t('apqpDueDate')}</th><th>{t('apqpStatus')}</th></tr></thead><tbody>{items.map(item => <tr key={item.id}><td>{item.libelle}</td><td>{item.responsable_id ? owners[item.responsable_id] ?? t('apqpResponsibleAssigned') : t('apqpUnassigned')}</td><td>{formatDate(item.echeance, language)}</td><td><Status status={item.statut} t={t} /></td></tr>)}</tbody></table></div> : <EmptyInline text={t('apqpNoDeliverables')} />}
        </>
      })()}
    </Card>}

    <Card className="apqp-gantt-card"><div className="apqp-panel-heading"><div><h3>{t('apqpGantt')}</h3><p>{t('apqpGanttIntro')}</p></div>
      <div className="apqp-range-switch" role="group" aria-label={t('apqpGanttRange')}>
        {[3, 6, 12].map(months => <button type="button" key={months} className={range === months ? 'is-active' : ''} aria-pressed={range === months} onClick={() => setRange(months)}>{t('apqpMonths', { count: months })}</button>)}
        <button type="button" className={range === 'all' ? 'is-active' : ''} aria-pressed={range === 'all'} onClick={() => setRange('all')}>{t('apqpWholeProject')}</button>
      </div></div>
      <div className="apqp-gantt-legend"><span><i />{t('apqpPhase')}</span><span><i className="deliverable-key" />{t('apqpDeliverable')}</span></div>
      {dated.length ? <Gantt items={dated} range={range} language={language} selected={selected} onSelect={setSelected} /> : <EmptyInline text={t('apqpNoTimelineDates')} />}
      {chosen && <div className="apqp-gantt-selection" role="status"><strong>{chosen.label}</strong><span>{chosen.type === 'phase' ? t('apqpPhase') : t('apqpDeliverable')}</span><Status status={chosen.status} t={t} />
        <span>{formatDate(chosen.start, language)} – {formatDate(chosen.end, language)}</span><span>{t('apqpResponsible')}: {chosen.owner}</span><button type="button" onClick={() => setSelected('')} aria-label={t('apqpClearSelection')}>×</button></div>}
    </Card>
    {operations}
    <Card className="apqp-panel apqp-deliverables-table"><div className="apqp-panel-heading"><div><h3>{t('apqpDeliverables')}</h3><p>{t('apqpDeliverablesSubtitle')}</p></div>
      <Button disabled title={t('apqpWritesUnavailable')} data-legacy-write><Plus size={16} />{t('apqpAddDeliverable')}</Button></div>
      {deliverables.length ? <div className="apqp-table-scroll"><table><thead><tr><th>{t('apqpDeliverable')}</th><th>{t('apqpPhase')}</th><th>{t('apqpResponsible')}</th><th>{t('apqpDueDate')}</th><th>{t('apqpStatus')}</th><th></th></tr></thead><tbody>
        {deliverables.map(item => <tr key={item.id}><td><strong>{item.libelle}</strong></td><td>{phases.find(phase => phase.id === item.phase_id)?.libelle ?? '—'}</td><td>{item.responsable_id ? owners[item.responsable_id] ?? t('apqpResponsibleAssigned') : '—'}</td><td>{formatDate(item.echeance, language)}</td><td><Status status={item.statut} t={t} /></td><td><button className="apqp-row-action" disabled title={t('apqpWritesUnavailable')} data-legacy-write><ChevronDown size={15} /></button></td></tr>)}
      </tbody></table></div> : <EmptyInline text={t('apqpNoDeliverables')} />}
    </Card>
    <div className="apqp-rpc-notice compact" data-legacy-write><ShieldCheck size={17} /><span>{canWrite ? t('apqpWriteReadyNotice') : t('apqpReadOnlyNotice')}</span></div>
  </div>
}

type GanttItem = { id: string; label: string; start: string | null; end: string | null; type: 'phase' | 'deliverable'; status: string; owner: string }
function Gantt({ items, range, language, selected, onSelect }: { items: GanttItem[]; range: number | 'all'; language: string; selected: string; onSelect: (id: string) => void }) {
  const { t } = useTranslation()
  const startValues = items.map(item => Date.parse(`${(item.start ?? item.end ?? '').slice(0, 10)}T00:00:00`)).filter(Number.isFinite)
  const endValues = items.map(item => Date.parse(`${(item.end ?? item.start ?? '').slice(0, 10)}T00:00:00`)).filter(Number.isFinite)
  const first = new Date(Math.min(...startValues)); first.setDate(1)
  const last = new Date(Math.max(...endValues)); last.setDate(1)
  const fullMonths = (last.getFullYear() - first.getFullYear()) * 12 + last.getMonth() - first.getMonth() + 1
  const columnCount = range === 'all' ? fullMonths : range
  const columns = Array.from({ length: columnCount }, (_, index) => { const date = new Date(first); date.setMonth(first.getMonth() + index); return date })
  const startTime = first.getTime()
  const timelineEnd = new Date(first); timelineEnd.setMonth(first.getMonth() + columnCount)
  const totalDays = (timelineEnd.getTime() - startTime) / 86_400_000
  return <div className="apqp-gantt-scroll"><div className="apqp-gantt" style={{ '--gantt-columns': columnCount } as CSSProperties}>
    <div className="apqp-gantt-head"><span>{t('apqpTimelineItem')}</span><div>{columns.map(date => <span key={date.toISOString()}>{new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', { month: 'short', year: '2-digit' }).format(date)}</span>)}</div></div>
    {items.map(item => {
      const start = dateValue(item.start) ?? dateValue(item.end)
      const end = dateValue(item.end) ?? start
      if (!start || !end || end.getTime() < startTime || start.getTime() >= timelineEnd.getTime()) return null
      const left = Math.max(0, Math.min(100, (start.getTime() - startTime) / 86_400_000 / totalDays * 100))
      const right = Math.max(0, Math.min(100, (end.getTime() - startTime + 86_400_000) / 86_400_000 / totalDays * 100))
      const width = item.start && item.end && right > left ? Math.max(2, right - left) : 1.5
      return <div className="apqp-gantt-row" key={item.id}><span className="apqp-gantt-label" title={item.label}>{item.label}</span>
        <div className="apqp-gantt-track">{columns.map(date => <span className="apqp-gantt-gridline" key={date.toISOString()} />)}
          <button type="button" className={`apqp-gantt-bar ${item.type}${isComplete(item.status) ? ' done' : ''}${selected === item.id ? ' is-selected' : ''}`}
            style={{ left: `${left}%`, width: `${width}%` }} onClick={() => onSelect(item.id)} title={`${item.label}: ${formatDate(item.start, language)} — ${formatDate(item.end, language)}`} aria-label={item.label} />
        </div></div>
    })}
  </div></div>
}

function Milestones({ phases, milestones, owners, language, canWrite }: { phases: APQPPhase[]; milestones: APQPData['milestones']; owners: Record<string, string>; language: string; canWrite: boolean; operations?:ReactNode }) {
  const { t } = useTranslation()
  return <div className="apqp-detail-content">
    <div className="apqp-planning-heading"><div><h3>{t('apqpGateReviews')}</h3><p>{t('apqpMilestoneReviewIntro')}</p></div><Button disabled title={t('apqpWritesUnavailable')} data-legacy-write><Plus size={16} />{t('apqpAddMilestone')}</Button></div>
    {milestones.length ? <div className="apqp-milestone-list">{milestones.map(item => {
      const checklist = safeChecklist(item.checklist)
      return <Card className="apqp-milestone-card" key={item.id}><CardContent>
        <div className="apqp-milestone-head"><span className="apqp-milestone-icon"><Flag size={18} /></span><div><small>{t('apqpPhaseNumber', { number: phases.find(phase => phase.id === item.phase_id)?.numero ?? '—' })}</small><h4>{item.libelle}</h4></div><Status status={item.statut} t={t} /></div>
        <div className="apqp-milestone-summary"><span><CalendarDays size={15} />{formatDate(item.echeance, language)}</span><span><UsersRound size={15} />{item.responsable_id ? owners[item.responsable_id] ?? t('apqpResponsibleAssigned') : t('apqpUnassigned')}</span>
          {item.decision && <span className={`apqp-decision decision-${item.decision}`}>{t(({ go: 'apqpDecisionGo', reserve: 'apqpDecisionReserve', stop: 'apqpDecisionStop' } as Record<string, string>)[item.decision] ?? item.decision)}</span>}
        </div>
        <div className="apqp-checklist"><h5><ClipboardCheck size={16} />{t('apqpChecklist')} <span>{checklist.filter(entry => entry.completed).length}/{checklist.length}</span></h5>
          {checklist.length ? <ul>{checklist.map((entry, index) => <li key={`${entry.label}-${index}`}><span className={entry.completed ? 'is-checked' : ''}>{entry.completed && <Check size={12} />}</span>{entry.label}</li>)}</ul> : <p className="apqp-inline-empty">{t('apqpNoChecklist')}</p>}
        </div>
        {Boolean(item.signature) && <SignatureRecord value={item.signature} decision={item.decision} language={language} t={t} />}
        <div className="apqp-decision-actions" data-legacy-write><span>{t('apqpGateDecision')}</span>
          <Button variant="outline" disabled title={t('apqpWritesUnavailable')} data-legacy-write>{t('apqpDecisionGo')}</Button>
          <Button variant="outline" disabled title={t('apqpWritesUnavailable')} data-legacy-write>{t('apqpDecisionReserve')}</Button>
          <Button variant="outline" disabled title={t('apqpWritesUnavailable')} data-legacy-write>{t('apqpDecisionStop')}</Button>
        </div>
      </CardContent></Card>
    })}</div> : <div className="apqp-empty"><div className="apqp-empty-icon"><Flag size={24} /></div><h3>{t('apqpNoMilestones')}</h3><p>{t('apqpNoMilestonesBody')}</p></div>}
    <div className="apqp-rpc-notice compact" data-legacy-write><ShieldCheck size={17} /><span>{canWrite ? t('apqpWorkflowNotice') : t('apqpReadOnlyNotice')}</span></div>
  </div>
}

function Characteristics({ characteristics, revisions, canWrite }: { characteristics: APQPData['characteristics']; revisions: APQPRevision[]; canWrite: boolean }) {
  const { t } = useTranslation()
  const categories = ['CC', 'SC', 'KC']
  return <div className="apqp-detail-content">
    <div className="apqp-characteristic-summary">{categories.map(category => { const count = revisions.filter(item => item.categorie === category).length; return <div className={`apqp-category-stat category-${category.toLowerCase()}`} key={category}><span>{category}</span><strong>{count}</strong><small>{countLabel(t, count, 'apqpSpecialCategoryOne', 'apqpSpecialCategory')}</small></div> })}
      <Button disabled title={t('apqpWritesUnavailable')} data-legacy-write><Plus size={16} />{t('apqpNewCharacteristic')}</Button></div>
    {characteristics.length ? <Card className="apqp-characteristics-card"><div className="apqp-table-scroll"><table><thead><tr><th>{t('apqpCharacteristic')}</th><th>{t('apqpCategory')}</th><th>{t('apqpCustomerSymbol')}</th><th>{t('apqpSpecification')}</th><th>{t('apqpRevision')}</th><th>{t('apqpStatus')}</th></tr></thead><tbody>
      {characteristics.map(characteristic => {
        const revisionsFor = revisions.filter(item => item.caracteristique_id === characteristic.id)
        const revision = currentRevision(revisionsFor)
        return <tr key={characteristic.id}><td><strong>{revision?.designation ?? characteristic.reference}</strong><small className="apqp-secondary-line">{characteristic.reference}</small></td>
          <td><Category value={revision?.categorie} /></td><td>{revision?.symbole_client || '—'}</td>
          <td>{revision ? <span className="apqp-spec">{specification(revision)}</span> : '—'}</td>
          <td>{revision ? `R${revision.numero}` : '—'}</td><td>{revision ? <Status status={revision.statut} t={t} /> : <span className="apqp-status-pill status-missing">{t('apqpMissing')}</span>}</td></tr>
      })}
    </tbody></table></div></Card> : <div className="apqp-empty"><div className="apqp-empty-icon"><Target size={24} /></div><h3>{t('apqpNoCharacteristics')}</h3><p>{t('apqpNoCharacteristicsBody')}</p></div>}
    <Card className="apqp-characteristic-form" data-legacy-write><div className="apqp-panel-heading"><div><h3>{t('apqpCharacteristicRegister')}</h3><p>{t('apqpCharacteristicRegisterIntro')}</p></div><Sparkles size={19} /></div>
      <div className="apqp-form-grid">
        <label>{t('apqpCharacteristicReference')}<input placeholder="CC-001" disabled /></label>
        <label>{t('apqpDesignation')}<input placeholder={t('apqpDesignationPlaceholder')} disabled /></label>
        <label>{t('apqpCategory')}<select disabled defaultValue=""><option value="">{t('apqpSelectCategory')}</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
        <label>{t('apqpCustomerSymbol')}<input placeholder={t('apqpSymbolPlaceholder')} disabled /></label>
        <label>{t('apqpNominal')}<input type="number" disabled placeholder="0.00" /></label>
        <label>{t('apqpTolerance')}<span className="apqp-tolerance-fields"><input type="number" aria-label={t('apqpLowerLimit')} placeholder={t('apqpLowerLimit')} disabled /><input type="number" aria-label={t('apqpUpperLimit')} placeholder={t('apqpUpperLimit')} disabled /></span></label>
        <label>{t('apqpUnit')}<input placeholder="mm" disabled /></label>
        <label>{t('apqpMeasurementType')}<select disabled><option>{t('apqpVariable')}</option><option>{t('apqpAttribute')}</option></select></label>
      </div>
      <div className="apqp-rpc-notice compact" data-legacy-write><ShieldCheck size={17} /><span>{canWrite ? t('apqpWriteReadyNotice') : t('apqpReadOnlyNotice')}</span></div>
    </Card>
  </div>
}

function Category({ value }: { value: string | null | undefined }) {
  const { t } = useTranslation()
  if (!value) return <span className="apqp-category-blank">—</span>
  return <span className={`apqp-category category-${value.toLowerCase()}`}>{value}<small>{t(({ CC: 'apqpCriticalCharacteristic', SC: 'apqpSignificantCharacteristic', KC: 'apqpKeyCharacteristic' } as Record<string, string>)[value] ?? '')}</small></span>
}

function EmptyInline({ text }: { text: string }) { return <div className="apqp-inline-empty"><Clock3 size={17} />{text}</div> }
