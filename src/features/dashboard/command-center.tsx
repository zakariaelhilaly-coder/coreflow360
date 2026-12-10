import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarClock, CircleAlert, ClipboardList, ShieldCheck, Waypoints } from 'lucide-react'
import type { ProjectStatuses } from '@/services/workspace/project-statuses'
import type { Snapshot, ThreadNode } from '@/services/coherence/contracts'
import { contextKey, type AccessContext } from '@/services/permissions/access'
import { navigation, type WorkspacePage } from '@/layouts/workspace-navigation'
import { commandSummary, referenceKinds, sourceRoute } from './command-data'
import './command-center.css'

const names = { apqp: 'APQP', amdec: 'AMDEC', plan: 'Plan', msa: 'MSA', spc: 'SPC', ppap: 'PPAP' }
const actionLabels: Record<string, [string, string]> = {
  PFMEA_PLAN:['Contrôle PFMEA','PFMEA control'], REVISION_MATCH:['Révision','Revision'], INSTRUMENT_AVAILABLE:['Instrument','Gauge'],
  CALIBRATION_CURRENT:['Étalonnage','Calibration'], MSA_QUALIFICATION:['Qualification','Qualification'], MSA_DOMAIN:['Domaine MSA','MSA domain'],
  CAPABILITY_REQUIRED:['Capabilité','Capability'], PLAN_APPLICABLE:['Version du Plan','Plan version'], ALERT_REACTION:['Réaction SPC','SPC reaction'],
  ALERT_ROUTING:['Routage','Routing'], DELIVERABLE_COMPLETE:['Livrable APQP','APQP deliverable'], MILESTONE_READY:['Jalon APQP','APQP milestone'],
  PPAP_EVIDENCE:['Preuve PPAP','PPAP evidence'], AMDEC_ACTION:['Action AMDEC','FMEA action'],
}
const availability = {
  available: ['Visible', 'Visible'], insufficient: ['Données insuffisantes', 'Insufficient evidence'],
  denied: ['Accès restreint', 'Restricted'], unavailable: ['Indisponible', 'Unavailable'],
}

export function CommandCenter({ name, active, contexts, snapshot, waiting, error, contextsKnown = true, projectStatuses, en, pages, object, onRetry }: {
  name: string; active?: AccessContext; contexts: AccessContext[]; snapshot?: Snapshot; waiting?: boolean; error?: boolean; contextsKnown?: boolean; projectStatuses?: ProjectStatuses;
  en: boolean; pages: WorkspacePage[]; object?: string | null; onRetry?: () => void;
}) {
  const activeCount = projectStatuses?.states.size
    ? [...projectStatuses.states.values()].filter(status => ['actif', 'en_cours'].includes(status)).length : null
  const summary = snapshot && commandSummary(snapshot)
  const projectCount = new Set(contexts.flatMap(context => context.projet_id ?? [])).size
  const apqpLate = summary && snapshot?.availability.apqp === 'available'
    ? summary.actions.filter(row => row.code === 'DELIVERABLE_COMPLETE').length : null
  const alerts = summary && snapshot?.availability.spc === 'available'
    ? snapshot.nodes.filter(row => row.kind === 'alert' && ['ouverte', 'accusee'].includes(row.status ?? '')).length : null
  const metrologyDue = snapshot?.availability.msa === 'available'
    ? snapshot.nodes.filter(row => row.kind === 'calibration' && row.due && Date.parse(row.due) <= Date.parse(snapshot.evaluatedAt)).length : null
  const project = snapshot?.nodes.find(node => node.kind === 'project')
  const selected = object && snapshot?.nodes.find(node => node.id === object)
  const t = (fr: string, english: string) => en ? english : fr
  const quick = pages.includes('admin') ? ['admin', 'references'] as const
    : pages.includes('apqp') ? ['apqp', 'projects'] as const
    : pages.includes('atelier') ? ['atelier', 'spc'] as const : pages.includes('spc') ? ['spc', 'actions'] as const : ['amdec', 'msa'] as const
  const counts = (kind: string, statuses?: string[]) => snapshot?.nodes.filter(node => node.kind === kind
    && (!statuses || statuses.includes(node.status ?? ''))).length ?? 0
  const qualified = summary?.findings.filter(row => row.code === 'MSA_QUALIFICATION' && row.state === 'pass').length ?? 0
  const evidence = summary?.findings.filter(row => row.code === 'PPAP_EVIDENCE' && row.state === 'pass').length ?? 0
  const observed = {
    apqp: t(counts('deliverable',['termine']) + ' livrables terminés', counts('deliverable',['termine']) + ' completed deliverables'),
    amdec: t('AP élevée · ' + counts('risk',['H']), counts('risk',['H']) + ' high-AP risks'),
    plan: t('Lignes visibles · ' + counts('line'), counts('line') + ' visible lines'),
    msa: t(qualified + ' verdicts conformes', qualified + ' passing verdicts'),
    spc: t(counts('alert',['reaction_saisie','cloturee']) + ' alertes avec réaction', counts('alert',['reaction_saisie','cloturee']) + ' alerts with reaction'),
    ppap: t(evidence + ' preuves contrôlées conformes', evidence + ' checked evidence items passed'),
  }
  const kpis = [
    { name: t('Projets accessibles','Accessible projects'), value: contextsKnown ? projectCount : null, source: t('Affectations autorisées','Authorized assignments'), icon: ClipboardList },
    { name: t('Projets actifs visibles','Visible active projects'), value: activeCount,
      source: projectStatuses ? t('Projets · ','Projects · ') + timeLabel(projectStatuses.evaluatedAt, en) : t('États de projet indisponibles','Project status unavailable'), icon: ClipboardList },
    { name: t('Blocages identifiés','Identified blockers'), value: summary?.blockers.length ?? null, source: t('Contrôles de cohérence','Consistency checks'), icon: ShieldCheck },
    { name: t('Livrables APQP en retard','Late APQP deliverables'), value: apqpLate, source: t('Livrables visibles','Visible deliverables'), icon: CalendarClock },
    { name: t('Alertes SPC sans réaction','SPC alerts awaiting reaction'), value: alerts, source: t('Alertes visibles','Visible alerts'), icon: CircleAlert },
    { name: t('Étalonnages échus visibles','Visible expired calibrations'), value: metrologyDue, source: t('Étalonnages visibles','Visible calibrations'), icon: CalendarClock },
  ]
  return <>
    <header className="cc-heading">
      <div><p className="qn-muted">{t('Pilotage qualité','Quality operations')}</p>
        <h1>{t('Bienvenue, ','Welcome, ')}{name}</h1>
        <p>{active ? [active.entreprise, active.site, active.projet].filter(Boolean).join(' · ')
          : t('Aucun contexte autorisé.','No authorized context.')}</p></div>
      {pages.includes('thread') && <Link className="qn-primary" to={navigation.thread.path}><Waypoints size={17} />
        {t('Explorer le Digital Thread','Explore the Digital Thread')}</Link>}
    </header>
    {(project?.status || quick.some(id => pages.includes(id))) && <div className="cc-quick">
      {project?.status && <span className="qn-badge">{t('État projet','Project status')} · {project.status === 'en_cours' ? t('En cours','In progress') : project.status}</span>}
      {quick.filter(id => pages.includes(id)).map(id => <Link className="qn-button" key={id} to={navigation[id].path}>
        {navigation[id].name[en ? 1 : 0]}</Link>)}
    </div>}
    {waiting && <p role="status" className="qn-empty">{t('Chargement des preuves qualité…','Loading quality evidence…')}</p>}
    {error && <div role="alert" className="qn-alert">{t('Données qualité indisponibles dans ce périmètre.','Quality evidence unavailable in this scope.')}
      {onRetry && <button type="button" className="qn-button" onClick={onRetry}>{t('Réessayer','Retry')}</button>}</div>}
    {object && selected && <ObjectCard object={selected} en={en} pages={pages} />}
    {object && snapshot && !selected && <p role="status">{t('Objet indisponible dans ce périmètre.','Object unavailable in this scope.')}</p>}
    <div className="cc-kpis">{kpis.map(item => <article className="qn-card" key={item.name}>
      <div><item.icon size={17} aria-hidden="true" /><h2>{item.name}</h2></div>
      <strong>{item.value ?? '—'}</strong><small>{item.source}</small>
    </article>)}</div>
    {active && !active.projet_id && <p className="qn-empty">{t('Sélectionnez un projet autorisé pour consulter les preuves qualité.',
      'Select an authorized project to view its quality evidence.')}</p>}
    {summary && snapshot && <div className="cc-grid">
      <section className="qn-card"><div className="cc-section"><div><h2>{t('Avancement des Core Tools','Core Tools readiness')}</h2>
        <p className="qn-muted">{t('Indice interne · contrôles mesurés','Internal index · measured checks')}</p></div></div>
        <div className="qn-table-wrap"><table className="qn-table"><thead><tr><th>Module</th><th>{t('Maturité','Readiness')}</th>
          <th>{t('Suivi observable','Observed progress')}</th><th>{t('Disponibilité','Availability')}</th></tr></thead><tbody>
          {summary.data.map(row => <tr key={row.module}><th scope="row">{names[row.module]}</th>
            <td>{row.criteria === 0 && row.availability === 'available' ? t('Non applicable','Not applicable')
              : row.score === null ? '—' : row.score + '%'}</td><td>{row.visible === null ? '—' : observed[row.module]}</td>
            <td><span className="qn-badge">{availability[row.availability][en ? 1 : 0]}</span></td></tr>)}
        </tbody></table></div>
        <p className="cc-foot">{t('Évaluation','Evaluated')} <time dateTime={snapshot.evaluatedAt}>{timeLabel(snapshot.evaluatedAt, en)}</time>
          {' · '}{active?.projet ?? snapshot.scope.project}</p>
      </section>
      <section className="qn-card"><div className="cc-section"><h2>{t('Actions prioritaires','Priority actions')}</h2>
        {pages.includes('actions') && <Link to={navigation.actions.path}>{t('Toutes les actions','All actions')} <ArrowUpRight size={13} /></Link>}</div>
        {summary.actions.length === 0 ? <p className="qn-empty">{t('Aucune action visible.','No visible action.')}</p> :
          <ul className="cc-actions">{summary.actions.slice(0, 6).map((item, index) => {
            const path = sourceRoute(item.source, pages)
            return <li key={item.code + item.source.id + index}><div>
              <small>{names[item.module]} · {actionLabels[item.code]?.[en ? 1 : 0] ?? item.code}</small>
              <strong>{path ? <Link to={path}>{item.source.label}</Link> : item.source.label}</strong>
              {item.due && <time dateTime={item.due}>{item.due.slice(0, 10)}</time>}</div>
              <span className="qn-badge" data-tone={item.priority}>{item.priority === 'critical' ? t('Critique','Critical') : t('Élevée','High')}</span>
            </li>
          })}</ul>}
      </section>
    </div>}
  </>
}

function timeLabel(timestamp: string, en: boolean) {
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp))
}

function ObjectCard({ object, en, pages }: { object: ThreadNode; en: boolean; pages: WorkspacePage[] }) {
  const path = sourceRoute(object, pages)
  return <section className="qn-card cc-object"><small>{object.module.toUpperCase()} · {object.kind}</small>
    <h2>{object.label}</h2><p>{object.key}{object.version ? ' · V' + object.version : ''}{object.status ? ' · ' + object.status : ''}</p>
    {path && <Link to={path}>{en ? 'Open module' : 'Ouvrir le module'} <ArrowUpRight size={14} /></Link>}
  </section>
}

export function ProjectDirectory({ contexts, select, en, statuses }: { contexts: AccessContext[]; select: (key: string) => void; en: boolean; statuses?: ProjectStatuses }) {
  return <section className="qn-card"><div className="qn-table-wrap"><table className="qn-table">
    <thead><tr><th>{en ? 'Project' : 'Projet'}</th><th>{en ? 'Company' : 'Entreprise'}</th><th>Site</th><th>{en ? 'Status' : 'État'}</th></tr></thead>
    <tbody>{contexts.filter(item => item.projet_id).map(item => <tr key={contextKey(item)}>
      <td><Link to={navigation.home.path} onClick={() => select(contextKey(item))}>{item.projet}</Link></td>
      <td>{item.entreprise}</td><td>{item.site}</td><td>{statuses?.states.get(contextKey(item)) ?? '—'}</td></tr>)}</tbody>
  </table></div></section>
}

export function ReferenceData({ snapshot, pages, en }: { snapshot: Snapshot; pages: WorkspacePage[]; en: boolean }) {
  const objects = snapshot.nodes.filter(node => referenceKinds.has(node.kind))
  return objects.length ? <div className="cc-references">
    {objects.map(object => <ObjectCard key={object.id} object={object} pages={pages} en={en} />)}
  </div> : <p className="qn-empty">{en ? 'No visible reference data.' : 'Aucun référentiel visible.'}</p>
}
