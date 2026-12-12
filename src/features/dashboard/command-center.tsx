import { Link } from 'react-router-dom'
import { Activity, ArrowRight, ArrowUpRight, CalendarClock, CircleAlert, ClipboardList, Clock3, FileCheck2, FolderKanban, Gauge, GitBranch, Layers3, ListChecks, ShieldCheck, Waypoints } from 'lucide-react'
import type { ProjectStatuses } from '@/services/workspace/project-statuses'
import type { Snapshot, ThreadNode } from '@/services/coherence/contracts'
import { can, contextKey, type AccessContext } from '@/services/permissions/access'
import { navigation, type WorkspacePage } from '@/layouts/workspace-navigation'
import { commandSummary, referenceKinds, sourceRoute } from './command-data'
import { CommandSpc } from './command-spc'
import './command-center.css'

const names = { apqp: 'APQP', amdec: 'AMDEC', plan: 'Plan', msa: 'MSA', spc: 'SPC', ppap: 'PPAP' }
const coreTools = [
  { id: 'apqp', label: ['APQP', 'APQP'], purpose: ['Planification qualité', 'Quality planning'], icon: GitBranch, tone: 'coral' },
  { id: 'amdec', label: ['AMDEC', 'FMEA'], purpose: ['Analyse des risques', 'Risk analysis'], icon: ShieldCheck, tone: 'mint' },
  { id: 'plan', label: ['Plan de surveillance', 'Control plan'], purpose: ['Contrôles du processus', 'Process controls'], icon: ListChecks, tone: 'aqua' },
  { id: 'msa', label: ['MSA', 'MSA'], purpose: ['Systèmes de mesure', 'Measurement systems'], icon: Gauge, tone: 'teal' },
  { id: 'spc', label: ['SPC', 'SPC'], purpose: ['Maîtrise statistique', 'Statistical control'], icon: Activity, tone: 'steel' },
  { id: 'ppap', label: ['PPAP', 'PPAP'], purpose: ['Validation client', 'Customer approval'], icon: Layers3, tone: 'night' },
] as const

const activityKinds: Record<string, [string, string]> = {
  alert: ['Signal SPC', 'SPC signal'], subgroup: ['Mesure SPC', 'SPC measurement'],
  plan: ['Version du Plan', 'Control plan version'], study: ['Étude MSA', 'MSA study'],
  dossier: ['Dossier PPAP', 'PPAP submission'], milestone: ['Jalon APQP', 'APQP milestone'],
}

const activityIcons = { alert: CircleAlert, subgroup: Activity, plan: ListChecks, study: Gauge, dossier: FileCheck2, milestone: CalendarClock }

function readableLabel(node: ThreadNode, en: boolean) {
  if (node.kind === 'subgroup' && /^\d{4}-\d{2}-\d{2}/.test(node.label)) return en ? 'Confirmed subgroup' : 'Sous-groupe confirmé'
  if (node.kind !== 'alert') return node.label
  if (node.label === 'point_hors_limite' || /^(primary|dispersion):N1$/.test(node.label)) {
    return en ? 'Point outside control limits' : 'Point hors limites de contrôle'
  }
  return /^[a-z0-9_:-]+$/i.test(node.label)
    ? (en ? 'Control chart signal' : 'Signal de carte de contrôle') : node.label
}

function statusLabel(status: string, en: boolean) {
  const labels: Record<string, [string, string]> = {
    en_cours: ['En cours', 'In progress'], actif: ['Actif', 'Active'], brouillon: ['Brouillon', 'Draft'],
    termine: ['Terminé', 'Completed'], suspendu: ['Suspendu', 'Suspended'], annule: ['Annulé', 'Cancelled'],
    publie: ['Publié', 'Published'], approuve: ['Approuvé', 'Approved'],
    ouverte: ['Ouverte', 'Open'], accusee: ['Acquittée', 'Acknowledged'], cloturee: ['Clôturée', 'Closed'],
  }
  return labels[status]?.[en ? 1 : 0] ?? status.replaceAll('_', ' ').replaceAll('-', ' ')
}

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
  const measured = summary?.data.reduce((count, row) => count + row.denominator, 0) ?? 0
  const passed = summary?.data.reduce((count, row) => count + row.numerator, 0) ?? 0
  const readiness = measured ? Math.round(passed * 100 / measured) : null
  const firstName = name.trim().split(/[. +@]+/)[0]
  const shortName = firstName ? firstName[0].toLocaleUpperCase() + firstName.slice(1) : name
  const project = snapshot?.nodes.find(node => node.kind === 'project')
  const selected = object && snapshot?.nodes.find(node => node.id === object)
  const recent = snapshot?.nodes.filter(node => node.date && Object.hasOwn(activityIcons, node.kind) &&
    Number.isFinite(Date.parse(node.date)) && Date.parse(node.date) <= Date.parse(snapshot.evaluatedAt))
    .sort((a, b) => Date.parse(b.date!) - Date.parse(a.date!)).slice(0, 5) ?? []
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
    { name: t('Projets accessibles','Accessible projects'), value: contextsKnown ? projectCount : null, source: t('Affectations autorisées','Authorized assignments'), icon: FolderKanban },
    { name: t('Projets actifs visibles','Visible active projects'), value: activeCount,
      source: projectStatuses ? t('Projets · ','Projects · ') + timeLabel(projectStatuses.evaluatedAt, en) : t('États de projet indisponibles','Project status unavailable'), icon: ClipboardList },
    { name: t('Blocages identifiés','Identified blockers'), value: summary?.blockers.length ?? null, source: t('Contrôles de cohérence','Consistency checks'), icon: ShieldCheck },
    { name: t('Livrables APQP en retard','Late APQP deliverables'), value: apqpLate, source: t('Livrables visibles','Visible deliverables'), icon: CalendarClock },
    { name: t('Alertes SPC sans réaction','SPC alerts awaiting reaction'), value: alerts, source: t('Alertes visibles','Visible alerts'), icon: CircleAlert },
    { name: t('Étalonnages échus visibles','Visible expired calibrations'), value: metrologyDue, source: t('Étalonnages visibles','Visible calibrations'), icon: CalendarClock },
  ]
  return <>
    <div className="cc-dashboard"><header className="cc-heading">
      <img className="cc-hero-image" src="/qn-industrial-hero.webp" alt="" fetchPriority="high" />
      <div className="cc-welcome">
        <h1 aria-label={t('Bienvenue, ', 'Welcome, ') + name}>{t('Bonjour ', 'Hello ')}{shortName},</h1>
        <p>{t('Pilotez la qualité industrielle et vos six Core Tools.',
          'Manage industrial quality and your six Core Tools.')}</p>
        <div className="cc-hero-context">{active ? [active.entreprise, active.site, active.projet].filter(Boolean).join(' · ')
          : t('Aucun contexte autorisé.','No authorized context.')}</div>
        <div className="cc-quick">
          {project?.status && <span className="qn-badge">{t('État projet','Project status')} · {statusLabel(project.status, en)}</span>}
          {pages.includes('thread') && <Link className="qn-primary" to={navigation.thread.path}><Waypoints size={15} />
            {t('Explorer le Digital Thread','Explore the Digital Thread')}</Link>}
          {quick.filter(id => pages.includes(id)).map(id => <Link className="qn-button" key={id} to={navigation[id].path}>
            {navigation[id].name[en ? 1 : 0]}</Link>)}
        </div>
      </div>
    </header>
    {waiting && <p role="status" className="qn-empty">{t('Chargement des preuves qualité…','Loading quality evidence…')}</p>}
    {error && <div role="alert" className="qn-alert">{t('Données qualité indisponibles dans ce périmètre.','Quality evidence unavailable in this scope.')}
      {onRetry && <button type="button" className="qn-button" onClick={onRetry}>{t('Réessayer','Retry')}</button>}</div>}
    {object && selected && <ObjectCard object={selected} en={en} pages={pages} />}
    {object && snapshot && !selected && <p role="status">{t('Objet indisponible dans ce périmètre.','Object unavailable in this scope.')}</p>}
    <div className="cc-kpis" aria-label={t('Indicateurs qualité','Quality indicators')}>{kpis.map((item, index) =>
      <article className="qn-card cc-kpi" data-tone={['mint', 'teal', 'coral', 'steel', 'night', 'aqua'][index]} key={item.name}>
        <div className="cc-kpi-top"><span className="cc-tile-icon"><item.icon size={19} aria-hidden="true" /></span><h2>{item.name}</h2></div>
        <strong>{item.value ?? '—'}</strong><small>{item.source}</small>
      </article>)}</div>
    <h2 className="cc-tool-heading">{t('Accès rapide aux Core Tools', 'Quick access to Core Tools')}</h2>
    <nav className="cc-tools" aria-label="Core Tools">
      {coreTools.map(({ id, label, purpose, icon: Icon, tone }) => {
        const contents = <>
          <Icon className="cc-tool-watermark" size={89} aria-hidden="true" /><span className="cc-tile-icon"><Icon size={25} aria-hidden="true" /></span>
          <strong>{label[en ? 1 : 0]}</strong><small>{purpose[en ? 1 : 0]}</small>
        </>
        return pages.includes(id)
          ? <Link className="cc-tool qn-card" data-tone={tone} key={id} to={navigation[id].path}>{contents}<span className="cc-tool-arrow"><ArrowRight size={14} aria-hidden="true" /></span></Link>
          : <div className="cc-tool qn-card" data-tone={tone} key={id}>{contents}<small className="cc-tool-restricted">{t('Accès indisponible','Access unavailable')}</small></div>
      })}
    </nav>
    {active && !active.projet_id && <p className="qn-empty">{t('Sélectionnez un projet autorisé pour consulter les preuves qualité.',
      'Select an authorized project to view its quality evidence.')}</p>}
    <div className="cc-grid">
      <CommandSpc key={active ? contextKey(active) + active.droits.join('|') : 'none'}
        project={pages.includes('spc') && can(active, 'spc', 'R') ? active?.projet_id ?? undefined : undefined} en={en} />
      <section className="qn-card cc-progress"><div className="cc-section"><div><h2>{t('Avancement des Core Tools','Core Tools readiness')}</h2>
        <p className="qn-muted">{t('Contrôles conformes sur les contrôles mesurés','Passing checks out of measured checks')}</p></div></div>
      {summary && snapshot ? <>
        {readiness === null ? <p className="qn-empty">{t('Aucun contrôle mesuré disponible.', 'No measured checks available.')}</p>
          : <div className="cc-overview">
            <div className="cc-donut" role="img" aria-label={t('Contrôles mesurés conformes', 'Passing measured checks') + ' · ' + readiness + '%'}>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle className="cc-donut-track" cx="60" cy="60" r="51" />
                <circle className="cc-donut-value" cx="60" cy="60" r="51" pathLength="100" strokeDasharray={readiness + ' 100'} />
              </svg>
              <div><strong>{readiness}%</strong><small>{t('Conformes', 'Passing')}</small></div>
            </div>
            <dl className="cc-overview-legend">
              <div><dt>{t('Conformes', 'Passing')}</dt><dd>{passed}</dd></div>
              <div><dt>{t('Écarts constatés', 'Failed checks')}</dt><dd>{measured - passed}</dd></div>
            </dl>
          </div>}
        <details className="cc-details"><summary>{t('Détail des indicateurs','Indicator details')}</summary>
        <div className="qn-table-wrap"><table className="qn-table"><thead><tr><th>Module</th><th>{t('Maturité','Readiness')}</th>
          <th>{t('Suivi observable','Observed progress')}</th><th>{t('Disponibilité','Availability')}</th></tr></thead><tbody>
          {summary.data.map(row => <tr key={row.module}><th scope="row">{names[row.module]}</th>
            <td>{row.criteria === 0 && row.availability === 'available' ? t('Non applicable','Not applicable')
              : row.score === null ? '—' : row.score + '%'}</td><td>{row.visible === null ? '—' : observed[row.module]}</td>
            <td><span className="qn-badge">{availability[row.availability][en ? 1 : 0]}</span></td></tr>)}
        </tbody></table></div>
        </details><p className="cc-foot">{t('Évaluation','Evaluated')} <time dateTime={snapshot.evaluatedAt}>{timeLabel(snapshot.evaluatedAt, en)}</time>
          {' · '}{active?.projet}</p>
      </> : <p className="qn-empty">{t('Aucun indicateur mesuré disponible.','No measured indicators available.')}</p>}
      </section>
      <section className="qn-card cc-activity"><div className="cc-section">
        <h2><Clock3 size={18} aria-hidden="true" /> {t('Activités récentes','Recent activity')}</h2>
      </div>
        {recent.length ? <ul className="cc-actions">{recent.map(node => {
          const path = navigation.home.path + '?objet=' + encodeURIComponent(node.id)
          const Icon = activityIcons[node.kind as keyof typeof activityIcons]
          const label = readableLabel(node, en)
          return <li key={node.id}><span className="cc-activity-icon"><Icon size={17} aria-hidden="true" /></span><div><small>{activityKinds[node.kind][en ? 1 : 0]}</small>
            <strong><Link to={path}>{label}</Link></strong>
            <time dateTime={node.date!}>{timeLabel(node.date!, en)}</time></div></li>
        })}</ul> : <p className="qn-empty">{t('Aucune activité datée visible.','No dated activity is visible.')}</p>}
      </section>
      <section className="qn-card cc-priority"><div className="cc-section"><h2>{t('Actions prioritaires','Priority actions')}</h2>
        {pages.includes('actions') && <Link to={navigation.actions.path}>{t('Toutes les actions','All actions')} <ArrowUpRight size={13} /></Link>}</div>
        {!summary?.actions.length ? <p className="qn-empty">{t('Aucune action visible.','No visible action.')}</p> :
          <ul className="cc-actions">{summary.actions.slice(0, 6).map((item, index) => {
            const path = sourceRoute(item.source, pages)
            return <li key={item.code + item.source.id + index}><div>
              <small>{names[item.module]} · {actionLabels[item.code]?.[en ? 1 : 0] ?? t('Contrôle qualité','Quality check')}</small>
              <strong>{path ? <Link to={path}>{readableLabel(item.source, en)}</Link> : readableLabel(item.source, en)}</strong>
              {item.due && <time dateTime={item.due}>{timeLabel(item.due, en)}</time>}</div>
              <span className="qn-badge" data-tone={item.priority}>{item.priority === 'critical' ? t('Critique','Critical') : t('Élevée','High')}</span>
            </li>
          })}</ul>}
      </section>
    </div></div>
  </>
}

function timeLabel(timestamp: string, en: boolean) {
  const date = new Date(timestamp)
  return Number.isFinite(date.valueOf())
    ? new Intl.DateTimeFormat(en ? 'en-GB' : 'fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : '—'
}

function ObjectCard({ object, en, pages }: { object: ThreadNode; en: boolean; pages: WorkspacePage[] }) {
  const path = sourceRoute(object, pages)
  return <section className="qn-card cc-object"><small>{object.module.toUpperCase()} · {activityKinds[object.kind]?.[en ? 1 : 0] ?? (en ? 'Quality record' : 'Élément qualité')}</small>
    <h2>{readableLabel(object, en)}</h2><p>{en ? 'Reference' : 'Référence'} · {object.key}{object.version ? ' · V' + object.version : ''}{object.status ? ' · ' + statusLabel(object.status, en) : ''}</p>
    {path && <Link to={path}>{en ? 'Open module' : 'Ouvrir le module'} <ArrowUpRight size={14} /></Link>}
  </section>
}

export function ProjectDirectory({ contexts, select, en, statuses }: { contexts: AccessContext[]; select: (key: string) => void; en: boolean; statuses?: ProjectStatuses }) {
  return <section className="qn-card"><div className="qn-table-wrap"><table className="qn-table">
    <thead><tr><th>{en ? 'Project' : 'Projet'}</th><th>{en ? 'Company' : 'Entreprise'}</th><th>Site</th><th>{en ? 'Status' : 'État'}</th></tr></thead>
    <tbody>{contexts.filter(item => item.projet_id).map(item => <tr key={contextKey(item)}>
      <td><Link to={navigation.home.path} onClick={() => select(contextKey(item))}>{item.projet}</Link></td>
      <td>{item.entreprise}</td><td>{item.site}</td><td>{statusLabel(statuses?.states.get(contextKey(item)) ?? '—', en)}</td></tr>)}</tbody>
  </table></div></section>
}

export function ReferenceData({ snapshot, pages, en }: { snapshot: Snapshot; pages: WorkspacePage[]; en: boolean }) {
  const objects = snapshot.nodes.filter(node => referenceKinds.has(node.kind))
  return objects.length ? <div className="cc-references">
    {objects.map(object => <ObjectCard key={object.id} object={object} pages={pages} en={en} />)}
  </div> : <p className="qn-empty">{en ? 'No visible reference data.' : 'Aucun référentiel visible.'}</p>
}
