import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, ArrowUp, ClipboardCheck, Clock4, FileCheck2, Layers3, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Status } from './model'
import './amdec.css'

const OverviewCharts = lazy(() => import('./overview-charts'))
const states: Record<Status, [string,string]> = {
  brouillon: ['Brouillon','Draft'], verification: ['En vérification','Under review'],
  approuve: ['Approuvée','Approved'], publie: ['Publiée','Published'],
}

export type OverviewStudy = {
  id: string; title: string; type: 'DFMEA' | 'PFMEA'; versions: { number: number; status: Status }[]
  priorities: ('H'|'M'|'L'|null)[]
  actions: { state: string; due: string | null }[]
  activity?: string
}
type Props = {
  rows?: OverviewStudy[] | null
  project?: string
  preview?: boolean
  onOpen: (id: string) => void
  create?: (close: () => void) => ReactNode
  onRetry?: () => void
}

export function Overview({ rows, project, preview, onOpen, create, onRetry }: Props) {
  const { i18n } = useTranslation()
  const en = i18n.language.startsWith('en')
  const t = (fr: string, eng: string) => en ? eng : fr
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [descending, setDescending] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [today] = useState(()=>new Date())
  const dateKey = [today.getFullYear(), String(today.getMonth()+1).padStart(2,'0'), String(today.getDate()).padStart(2,'0')].join('-')
  const latest = (row: OverviewStudy) => row.versions.at(-1)
  const visible = useMemo(() => (rows ?? []).filter(row => (!type || row.type === type) &&
    (!status || row.versions.at(-1)?.status === status) && row.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    .sort((a,b) => (descending ? -1 : 1)*a.title.localeCompare(b.title)), [rows,type,status,query,descending])
  const counts = { DFMEA: visible.filter(row=>row.type==='DFMEA').length, PFMEA: visible.filter(row=>row.type==='PFMEA').length }
  const published = visible.filter(row=>latest(row)?.status==='publie').length
  const inProgress = visible.filter(row=>['brouillon','verification'].includes(latest(row)?.status??'')).length
  const actions = visible.flatMap(row=>row.actions).filter(row=>row.state!=='closed')
  const late = actions.filter(row=>row.due && row.due<dateKey).length
  const priorities = visible.flatMap(row=>row.priorities)
  const metrics = [
    { icon:Layers3, label:t('Études','Studies'), value:visible.length, detail:counts.DFMEA+' DFMEA · '+counts.PFMEA+' PFMEA' },
    { icon:FileCheck2, label:t('Publiées','Published'), value:published, detail:inProgress+' '+t('en cours','in progress') },
    { icon:ClipboardCheck, label:t('Actions ouvertes','Open actions'), value:actions.length, detail:t('À suivre','To track') },
    { icon:Clock4, label:t('En retard','Overdue'), value:late, detail:t('Actions ouvertes','Open actions'), warning:late>0 },
  ]
  const recent=visible.filter(row=>row.activity).sort((a,b)=>(b.activity??'').localeCompare(a.activity??'')).slice(0,4)
  return <div className="am-workspace am-overview">
    <header className="am-header am-hero">
      <div><div className="am-eyebrow"><img className="am-brand-mark" src={import.meta.env.BASE_URL + 'favicon.svg'} alt=""/> Q-NEXUS <span>/</span> {t('INGÉNIERIE QUALITÉ','QUALITY ENGINEERING')}</div>
        <h1>{t('Espace AMDEC','FMEA workspace')}</h1><p>{project || 'Six Core Tools. One Connected Platform.'}</p>
      </div>
      <div className="am-hero-actions">{preview && <span className="am-hero-tag">{t('Données fictives','Fictional data')}</span>}
        {create && <button className="am-primary" onClick={()=>setShowCreate(open=>!open)} aria-expanded={showCreate}><Plus size={17}/>{t('Nouvelle étude','New study')}</button>}</div>
    </header>
    {showCreate && create && <section className="am-panel am-create">{create(()=>setShowCreate(false))}</section>}
    {rows === undefined && <div className="am-metrics" role="status" aria-label={t('Chargement des études','Loading studies')}>
      {[1,2,3,4].map(n=><div className="am-skeleton" key={n}/>)}</div>}
    {rows === null && <div className="am-panel am-create" role="alert">{t('Impossible de charger les études.','Could not load studies.')}
      {onRetry && <button onClick={onRetry}>{t('Réessayer','Retry')}</button>}</div>}
    {rows && <>
      <div className="am-metrics">{metrics.map(({icon:Icon,label,value,detail,warning})=><article className="am-metric" key={label}>
        <div><span>{label}</span><Icon size={17} className={warning?'am-warning':''} aria-hidden="true"/></div>
        <strong className={warning?'am-warning':''}>{value}</strong><small>{detail}</small>
      </article>)}</div>
      <div className="am-insight-grid">
        <section className="am-panel am-distribution"><h2>{t('Répartition des études','Study distribution')}</h2>
          <Suspense fallback={<div className="am-skeleton am-chart-placeholder"/>}><OverviewCharts counts={counts} priorities={priorities} en={en}/></Suspense>
        </section>
        <section className="am-panel am-activity"><h2>{t('Activité récente','Recent activity')}</h2>
          {recent.length===0 && <p className="am-muted">{t('Aucune décision datée dans ce périmètre.','No dated decisions in this scope.')}</p>}
          {recent.map(row=><button onClick={()=>onOpen(row.id)} key={row.id}><span>{row.title}<small>{new Date(row.activity!).toLocaleDateString(en?'en':'fr')}</small></span><ArrowRight size={16}/></button>)}
        </section>
      </div>
      <section className="am-panel am-study-register">
        <div className="am-section-heading"><h2>{t('Registre des études','Study register')}</h2><span className="am-chip">{visible.length}</span></div>
        <div className="am-filterbar">
          <label className="am-search"><Search size={16} aria-hidden="true"/><input type="search" aria-label={t('Rechercher une étude','Search studies')} placeholder={t('Rechercher une étude…','Search studies…')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
          <label><span className="sr-only">{t('Type d’étude','Study type')}</span><select value={type} onChange={e=>setType(e.target.value)}>
            <option value="">{t('Tous les types','All types')}</option><option>DFMEA</option><option>PFMEA</option>
          </select></label>
          <label><span className="sr-only">{t('Statut','Status')}</span><select value={status} onChange={e=>setStatus(e.target.value)}>
            <option value="">{t('Tous les statuts','All statuses')}</option>{Object.entries(states).map(([id,label])=><option key={id} value={id}>{label[Number(en)]}</option>)}
          </select></label>
          <button aria-label={t('Trier par intitulé','Sort by title')} onClick={()=>setDescending(v=>!v)}>{descending?<ArrowDown size={16}/>:<ArrowUp size={16}/>}</button>
          {(query||type||status)&&<button onClick={()=>{setQuery('');setType('');setStatus('')}}><SlidersHorizontal size={15}/>{t('Effacer','Clear')}</button>}
        </div>
        {!visible.length && <div className="am-empty"><Layers3 size={28}/><p>{t('Aucune étude dans cette sélection.','No studies match this selection.')}</p></div>}
        <ul className="am-study-rows">{visible.map(row=><li key={row.id}><button onClick={()=>onOpen(row.id)}>
          <span className={'am-type '+row.type.toLowerCase()}>{row.type}</span><strong>{row.title}</strong>
          <span className={'am-status '+latest(row)?.status}>{latest(row)?states[latest(row)!.status][Number(en)]:t('Sans version','No version')}</span>
          <span className="am-muted">{latest(row)?'v'+latest(row)!.number:'—'}</span><ArrowRight size={16} aria-hidden="true"/>
        </button></li>)}</ul>
      </section>
    </>}
  </div>
}
