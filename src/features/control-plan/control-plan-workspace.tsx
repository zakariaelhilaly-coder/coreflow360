import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { can, type AccessContext } from '@/services/permissions/access'
import { actOnPlan, controlPlanErrorKey, createControlPlan, draftPayload, isPlanTransportError, loadControlPlans, loadPlanProjects } from './control-plan-service'
import type { StationCache } from './control-plan-cache'
import { planType, readyForReview, type Plan, type PlanAction, type PlanData,
  type PlanType, type PlanVersion, type ReplacementReview, type Source, type SourceChange } from './control-plan-model'
import { ControlRow } from './control-plan-row'
import { StationWorkspace } from './control-plan-station'
import './control-plan.css'

export function ControlPlanWorkspace({ context, actor }: { context: AccessContext; actor: string }) {
  const { t } = useTranslation()
  const [projects, setProjects] = useState<Awaited<ReturnType<typeof loadPlanProjects>> | null>()
  const [projectOffline, setProjectOffline] = useState(false)
  const [projectRefresh, setProjectRefresh] = useState(0)
  const [cache, setCache] = useState<StationCache>()
  const { entreprise_id, site_id, projet_id } = context
  const [selected, setSelected] = useState(projet_id ?? '')
  useEffect(() => {
    if (!globalThis.indexedDB || !globalThis.crypto?.subtle) return
    let active = true
    let unsubscribe: (() => void) | undefined
    void import('./control-plan-cache').then(({ watchStationCache }) => {
      if (active) unsubscribe = watchStationCache(actor, setCache)
    }).catch(() => undefined)
    return () => { active = false; unsubscribe?.() }
  }, [actor])
  useEffect(() => {
    const reconnect = () => setProjectRefresh(value => value + 1)
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [])
  useEffect(() => {
    let active = true
    if (!navigator.onLine) {
      setProjectOffline(true)
      return
    }
    void loadPlanProjects({ entreprise_id, site_id, projet_id }).then(
      data => { if (active) { setProjects(data); setProjectOffline(false) } },
      error => {
        if (!active) return
        const offline = controlPlanErrorKey(error) !== 'permission' && isPlanTransportError(error)
        setProjectOffline(offline)
        setProjects(current => offline ? current ?? null : null)
      },
    )
    return () => { active = false }
  }, [entreprise_id, site_id, projet_id, projectRefresh])
  useEffect(() => {
    if (!cache || !projects || projectOffline) return
    const scope = { company: entreprise_id, site: site_id }
    if (!projet_id) void cache.restrictProjects(scope, projects.map(item => item.id)).catch(() => undefined)
    else if (!projects.some(item => item.id === projet_id)) {
      void cache.invalidate({ ...scope, project: projet_id }).catch(() => undefined)
    }
  }, [cache, projects, projectOffline, entreprise_id, site_id, projet_id])
  const project = projects?.find(item => item.id === selected)?.id ??
    (projects?.length === 1 ? projects[0].id : projectOffline && projet_id ? projet_id : '')
  return <section className="control-plan">
    <header><h1>{t('controlPlan.title')}</h1><p>{t('controlPlan.subtitle')}</p></header>
    {projects === undefined && !projectOffline && <p role="status">{t('loading')}</p>}
    {projects === null && !projectOffline && <p role="alert">{t('controlPlan.unavailable')}</p>}
    {projectOffline && !project && <p role="status">{t('controlPlan.offlineProjectRequired')}</p>}
    {projects?.length === 0 && <p>{t('controlPlan.noProjects')}</p>}
    {Boolean(projects?.length) && <label className="control-plan-project">{t('controlPlan.project')}
      <select value={project} onChange={event => setSelected(event.target.value)}>
        <option value="">{t('controlPlan.chooseProject')}</option>
        {projects?.map(item => <option key={item.id} value={item.id}>{item.client || item.id}</option>)}
      </select>
    </label>}
    {project && <ProjectPlans key={project} project={project} actor={actor} context={context} cache={cache} />}
  </section>
}

function ProjectPlans({ project, actor, context, cache }: {
  project: string; actor: string; context: AccessContext; cache?: StationCache
}) {
  const { t } = useTranslation()
  const tr = (key: string) => t('controlPlan.' + key)
  const [result, setResult] = useState<{ data: PlanData } | { error: ReturnType<typeof controlPlanErrorKey>; offline?: boolean }>()
  const [reload, setReload] = useState(0)
  const [selected, setSelected] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [creating, setCreating] = useState(false)
  const [station, setStation] = useState(() => !navigator.onLine)
  const mayCreate = can(context, 'plan', 'C')
  const company = context.entreprise_id
  const site = context.site_id
  const scope = { company, site, project }

  useEffect(() => {
    const reconnect = () => setReload(value => value + 1)
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [])
  useEffect(() => {
    let active = true
    if (!navigator.onLine) {
      setResult(current => current && 'data' in current ? current : { error: 'unavailable', offline: true })
      return
    }
    void loadControlPlans(project).then(
      data => { if (active) setResult({ data }) },
      error => {
        if (!active) return
        const reason = controlPlanErrorKey(error)
        const offline = reason !== 'permission' && isPlanTransportError(error)
        if (offline) setStation(true)
        setResult({ error: reason, offline })
      },
    )
    return () => { active = false }
  }, [project, reload])

  useEffect(() => {
    if (!cache || !result) return
    const target = { company, site, project }
    if ('data' in result) {
      void cache.restrictStations(target, result.data.stations.map(item => item.id)).catch(() => undefined)
    } else if (result.error === 'permission' || result.error === 'backendPending') {
      void cache.invalidate(target).catch(() => undefined)
    }
  }, [cache, result, company, site, project])

  if ((station || (result && 'error' in result && result.offline)) &&
    !(result && 'error' in result && !result.offline)) {
    return <>
      {result && 'data' in result && <Button className="control-plan-station-back" variant="outline"
        onClick={() => setStation(false)}>{tr('plans')}</Button>}
      <StationWorkspace scope={scope} stations={result && 'data' in result ? result.data.stations : undefined} cache={cache} />
    </>
  }
  if (!result) return <p role="status">{tr('busy')}</p>
  if ('error' in result) return <div className="control-plan-box">
    <p role="alert">{tr(result.error === 'backendPending' ? 'modulePending' : result.error)}</p>
    <Button variant="outline" onClick={() => {
      setResult(undefined)
      setReload(value => value + 1)
    }}>{tr('retry')}</Button>
  </div>

  const { data } = result
  const plans = data.plans.filter(plan => plan.label.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()) &&
    (!type || plan.type === type) && (!status || plan.versions[0].status === status))
  const plan = data.plans.find(item => item.versions.some(version => version.id === selected))
  const version = plan?.versions.find(item => item.id === selected)
  function changed(id: string) {
    setSelected(id)
    setResult(undefined)
    setReload(value => value + 1)
  }

  return <>
    <div className="control-plan-toolbar">
      <p><strong>{tr('product')}</strong> · {data.product ?? tr('placeholder')}</p>
      <Button variant="outline" onClick={() => setStation(true)}>{tr('stationView')}</Button>
      {mayCreate && <Button onClick={() => setCreating(value => !value)}><Plus aria-hidden="true" />{tr('new')}</Button>}
    </div>
      <dl className="control-plan-metrics">
        <div><dt>{tr('plans')}</dt><dd>{data.plans.length}</dd></div>
        <div><dt>{tr('drafts')}</dt><dd>{data.plans.filter(item => item.versions[0].status === 'brouillon').length}</dd></div>
        <div><dt>{tr('published')}</dt><dd>{data.plans.flatMap(item => item.versions).filter(item => item.status === 'publie').length}</dd></div>
      </dl>
      {creating && mayCreate && <CreatePlan project={project} data={data} onCancel={() => setCreating(false)}
        onCreated={id => { setCreating(false); changed(id) }} />}
      <section className="control-plan-box" aria-label={tr('plans')}>
        <div className="control-plan-toolbar">
          <label>{tr('search')}<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
          <label>{tr('type')}<select value={type} onChange={event => setType(event.target.value)}>
            <option value="">{tr('allTypes')}</option>
            {planType.options.map(option => <option key={option} value={option}>{tr('types.' + option)}</option>)}
          </select></label>
          <label>{tr('workflow')}<select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">{tr('allStatuses')}</option>
            {['brouillon', 'verification', 'approuve', 'publie'].map(value =>
              <option key={value} value={value}>{tr('statuses.' + value)}</option>)}
          </select></label>
        </div>
        {plans.length === 0 ? <p>{tr('noPlans')}</p> : <ul className="control-plan-list">{plans.map(item => (
          <li key={item.id}><button type="button" aria-pressed={plan?.id === item.id} onClick={() => setSelected(item.versions[0].id)}>
            <strong>{item.label}</strong><span>{tr('types.' + item.type)}</span>
            <span>{tr('version')} {item.versions[0].number} · {tr('statuses.' + item.versions[0].status)}</span>
          </button></li>
        ))}</ul>}
      </section>
      {plan && version && <PlanDetails key={version.id + ':' + reload} project={project} plan={plan} version={version}
        data={data} context={context} actor={actor} onSelect={setSelected} onSaved={changed} />}
  </>
}

function CreatePlan({ project, data, onCancel, onCreated }: {
  project: string; data: PlanData; onCancel: () => void; onCreated: (id: string) => void;
}) {
  const { t } = useTranslation()
  const tr = (key: string) => t('controlPlan.' + key)
  const [document] = useState(() => crypto.randomUUID())
  const [label, setLabel] = useState('')
  const [type, setType] = useState<PlanType>('prototype')
  const [criteria, setCriteria] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function create(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      onCreated(await createControlPlan(project, document, label, type, criteria))
    } catch (failure) {
      setError(controlPlanErrorKey(failure))
      setBusy(false)
    }
  }
  return <form className="control-plan-box control-plan-create" onSubmit={event => void create(event)}>
    <h2>{tr('new')}</h2>
    <fieldset disabled={busy}>
      <label>{tr('name')}<input required value={label} maxLength={160} onChange={event => setLabel(event.target.value)} /></label>
      <label>{tr('type')}<select value={type} onChange={event => setType(planType.parse(event.target.value))}>
        {planType.options.map(option => <option key={option} value={option}>{tr('types.' + option)}</option>)}
      </select></label>
      <label>{tr('criteria')}<textarea value={criteria} maxLength={4000} onChange={event => setCriteria(event.target.value)} /></label>
      <p>{tr('product')} · {data.product ?? tr('placeholder')}</p>
      <div className="control-plan-toolbar"><Button type="submit">{tr(busy ? 'busy' : 'create')}</Button>
        <Button variant="outline" type="button" onClick={onCancel}>{tr('cancel')}</Button></div>
    </fieldset>
    {error && <p role="alert">{tr(error)}</p>}
  </form>
}

function PlanDetails({ project, plan, version, data, actor, context, onSelect, onSaved }: {
  project: string; plan: Plan; version: PlanVersion; data: PlanData; actor: string;
  context: AccessContext; onSelect: (id: string) => void; onSaved: (id: string) => void;
}) {
  const { t, i18n } = useTranslation()
  const tr = (key: string) => t('controlPlan.' + key)
  const [tab, setTab] = useState<'controls' | 'origins' | 'workflow' | 'history'>(version.status === 'brouillon' && !version.rows.length ? 'origins' : 'controls')
  const [rows, setRows] = useState(version.rows)
  const [criteria, setCriteria] = useState(version.criteria)
  const [source, setSource] = useState(version.pfmea ?? '')
  const [origins, setOrigins] = useState<{ pfmea: string; rows: Source[] }>()
  const [sourceError, setSourceError] = useState('')
  const [issues, setIssues] = useState<Source[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attested, setAttested] = useState(false)
  const [replacement, setReplacement] = useState<ReplacementReview>()
  const [refusalReason, setRefusalReason] = useState('')
  const [effective, setEffective] = useState('')
  const mayEdit = can(context, 'plan', 'U') && can(context, 'amdec', 'R')
  const mayDecide = can(context, 'plan', 'V')
  const legacy = version.legacy ?? (version.author === null && (mayEdit || mayDecide))
  const editable = mayEdit && version.status === 'brouillon' && !legacy
  const rejected = version.decisions.some(decision => !decision.accepted)
  const verified = version.decisions.some(decision => decision.step === 'verification' && decision.accepted)
  const deciding = mayDecide && version.status === 'verification' && version.author !== actor && !legacy && !rejected
  const mayRevise = can(context, 'plan', 'C') && version.number === plan.versions[0].number &&
    (version.status === 'approuve' || version.status === 'publie' || rejected)
  const replacing = Boolean(version.pfmea && source && source !== version.pfmea)
  const changed = rows !== version.rows || criteria !== version.criteria

  useEffect(() => {
    if (!source) return
    let active = true
    void loadControlPlans(project, source).then(
      response => { if (active) { setSourceError(''); setOrigins({ pfmea: source, rows: response.sources }) } },
      error => { if (active) setSourceError(controlPlanErrorKey(error)) },
    )
    return () => { active = false }
  }, [project, source])

  async function action(name: PlanAction) {
    setError('')
    setIssues([])
    let input: import('@/types/database.types').Json = {}
    if (name === 'enregistrer' || name === 'soumettre') {
      const payload = draftPayload(rows, criteria)
      if (!payload.success) {
        setError('invalid')
        return
      }
      input = payload.data
    }
    if (name === 'soumettre' && !readyForReview(rows, plan.type, criteria)) {
      setError('incomplete')
      return
    }
    if (name === 'generer' && changed) {
      setError('unsaved')
      return
    }
    setBusy(true)
    try {
      if (name === 'generer') input = replacing && replacement
        ? { pfmea: source, replace: true, review: replacement.review } : { pfmea: source }
      if (name === 'verifier' || name === 'approuver' || name === 'refuser') {
        input = { attested, step: verified ? 'approbation' : 'verification' }
        if (name === 'refuser') input.reason = refusalReason.trim()
      }
      if (name === 'publier') input = { effective: new Date(effective).toISOString() }
      const result = await actOnPlan(project, version.id, version.etag, name, input)
      if (result.issues?.length) setIssues(result.issues)
      else if (result.emptySource) setError('emptySource')
      else if (result.replacement) setReplacement(result.replacement)
      else onSaved(result.id)
    } catch (failure) {
      const message = controlPlanErrorKey(failure)
      if (message === 'replacementReviewRequired') setReplacement(undefined)
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="control-plan-box" aria-label={plan.label}>
    <header className="control-plan-toolbar">
      <div><h2>{plan.label}</h2><p>{tr('types.' + plan.type)} · {tr('statuses.' + version.status)}</p></div>
      <label>{tr('version')}<select value={version.id} disabled={busy} onChange={event => onSelect(event.target.value)}>
        {plan.versions.map(item => <option key={item.id} value={item.id}>{item.number} · {tr('statuses.' + item.status)}</option>)}
      </select></label>
    </header>
    {legacy && <p>{tr('legacy')}</p>}
    <div className="control-plan-tabs" aria-label={plan.label}>
      {(['controls', 'origins', 'workflow', 'history'] as const).map(value =>
        <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}>{tr(value)}</button>)}
    </div>
    <fieldset className="control-plan-editor" disabled={busy}>
      {tab === 'controls' && <>
        {editable ? <label>{tr('criteria')}<textarea value={criteria} maxLength={4000} onChange={event => setCriteria(event.target.value)} /></label>
          : <p><strong>{tr('criteria')}</strong> · {criteria || tr('placeholder')}</p>}
        {!rows.length && <p>{tr('noLines')}</p>}
        {rows.map((row, index) => <ControlRow key={row.source ?? index} row={row} index={index} data={data} project={project}
          evidence={row.source ? version.evidence?.[row.source] : undefined}
          source={origins?.rows.find(item => item.source === row.source)} editable={editable} canCheck={mayEdit || mayDecide}
          onChange={patch => setRows(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item))} />)}
        {editable && <div className="control-plan-toolbar">
          <Button variant="outline" onClick={() => void action('enregistrer')}>{tr('save')}</Button>
          <Button onClick={() => void action('soumettre')}>{tr('submit')}</Button>
        </div>}
      </>}
      {tab === 'origins' && <>
        <label>{tr('source')}<select aria-label={tr('source')} value={source} disabled={!editable || Boolean(version.pfmea && !version.parent)}
          onChange={event => { setSource(event.target.value); setIssues([]); setSourceError(''); setReplacement(undefined) }}>
          <option value="">{tr('select')}</option>
          {data.pfmeas.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        {!data.pfmeas.length && <p>{tr('noSources')}</p>}
        {sourceError && <p role="alert">{tr(sourceError)}</p>}
        {origins?.pfmea === source && <ul>{origins.rows.map(item => <li key={item.source}>
          {tr('kinds.' + item.kind)} · {item.description}{item.issue && <> · {tr('issues.' + item.issue)}</>}
        </li>)}</ul>}
        {replacing && replacement && <div role="status">
          <p>{tr('replaceSource')}</p>
          <SourceChanges changes={replacement.changes} />
        </div>}
        {editable && <Button disabled={!source} onClick={() => void action('generer')}>
          {tr(replacing ? replacement ? 'confirmReplacement' : 'compareSource' : 'generate')}
        </Button>}
      </>}
      {tab === 'workflow' && <>
        <DecisionHistory version={version} />
        {deciding && <>
          <label className="control-plan-check"><input type="checkbox" checked={attested} onChange={event => setAttested(event.target.checked)} />{tr('attest')}</label>
          <label>{tr('refusalReason')}<textarea maxLength={4000} value={refusalReason}
            onChange={event => setRefusalReason(event.target.value)} /></label>
          <div className="control-plan-toolbar">
            <Button disabled={!attested} onClick={() => void action(verified ? 'approuver' : 'verifier')}>{tr(verified ? 'approve' : 'verify')}</Button>
            <Button variant="outline" disabled={!attested || !refusalReason.trim()} onClick={() => void action('refuser')}>{tr('refuse')}</Button>
          </div>
        </>}
        {mayDecide && version.status === 'approuve' && !legacy && <>
          <label>{tr('effective')}<input type="datetime-local" value={effective} onChange={event => setEffective(event.target.value)} /></label>
          <Button disabled={!effective} onClick={() => void action('publier')}>{tr('publish')}</Button>
        </>}
        {mayRevise && <Button variant="outline" onClick={() => void action('reviser')}>{tr('revise')}</Button>}
      </>}
      {tab === 'history' && <ul>{plan.versions.map(item => <li key={item.id}>
        <Button variant="outline" onClick={() => onSelect(item.id)}>{tr('version')} {item.number} · {tr('statuses.' + item.status)}</Button>
        {item.effective && <p>{tr('effective')} · {new Date(item.effective).toLocaleString(i18n.language)}</p>}
        <DecisionHistory version={item} />
        {(item.replacements ?? []).map(archive => <details key={archive.at}>
          <summary>{tr('replacementArchive')} · {new Date(archive.at).toLocaleString(i18n.language)}</summary>
          <SourceChanges changes={archive.changes} />
          {archive.rows.map((row, index) => <div key={row.source ?? index}>
            <ControlRow project={project} row={row} index={index} data={data}
              editable={false} canCheck={false} onChange={() => {}} />
            {row.justification && <p>{tr('justification')} · {row.justification}</p>}
          </div>)}
        </details>)}
      </li>)}</ul>}
    </fieldset>
    {busy && <p role="status">{tr('busy')}</p>}
    {error && <p role="alert">{tr(error)} {error === 'conflict' &&
      <Button variant="outline" onClick={() => onSaved(version.id)}>{tr('retry')}</Button>}</p>}
    {issues.length > 0 && <ul role="alert">{issues.map(item => <li key={item.source}>{item.description} · {tr('issues.' + item.issue)}</li>)}</ul>}
  </section>
}

function SourceChanges({ changes }: { changes: SourceChange[] }) {
  const { t } = useTranslation()
  return <ul>{changes.map(item => <li key={`${item.previousSource}:${item.nextSource}`}>
    {t('controlPlan.sourceChanges.' + item.state)} · {item.previousDescription ?? item.nextDescription}
    {item.previousDescription && item.nextDescription && item.previousDescription !== item.nextDescription &&
      <> → {item.nextDescription}</>}
  </li>)}</ul>
}

function DecisionHistory({ version }: { version: PlanVersion }) {
  const { t, i18n } = useTranslation()
  return <ul>{version.decisions.map((decision, index) => <li key={decision.at + index}>
    {t('controlPlan.steps.' + decision.step)} · {t(decision.accepted ? 'controlPlan.decisionAccepted' : 'controlPlan.decisionRejected')}
    {' · '}{decision.actor}{' · '}{new Date(decision.at).toLocaleString(i18n.language)}
    {decision.reason && <> · {decision.reason}</>}
  </li>)}</ul>
}
