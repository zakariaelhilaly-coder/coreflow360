import { useMemo, useState } from 'react'
import { Background, Controls, Position, ReactFlow, type Node } from '@xyflow/react'
import { Activity, ArrowUpRight, GitBranch, ListTodo, Search, ShieldCheck, Waypoints } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { modules, type Snapshot, type ThreadNode } from '@/services/coherence/contracts'
import { evaluate, readiness } from '@/services/coherence/evaluate'
import { explore, scenarioSchema, simulate, type Scenario } from '@/services/impact/thread'
import { qualityActions } from '@/services/workflow/quality-actions'
import '@xyflow/react/dist/style.css'
import './intelligence.css'

const moduleNames = { apqp: 'APQP', amdec: 'AMDEC', plan: 'Plan', msa: 'MSA', spc: 'SPC', ppap: 'PPAP' }
const routes = { apqp: '/espace/apqp', amdec: '/espace/amdec', msa: '/espace/msa', spc: '/espace/spc', ppap: '/espace/ppap' } as const
const labels = {
  PFMEA_PLAN: ['Couverture du contrôle PFMEA', 'PFMEA control coverage'],
  REVISION_MATCH: ['Cohérence de la révision', 'Revision consistency'],
  INSTRUMENT_AVAILABLE: ['Disponibilité du moyen', 'Gauge availability'],
  CALIBRATION_CURRENT: ['Validité de l’étalonnage', 'Calibration validity'],
  MSA_QUALIFICATION: ['Qualification MSA', 'MSA qualification'],
  MSA_DOMAIN: ['Compatibilité du domaine MSA', 'MSA domain compatibility'],
  CAPABILITY_REQUIRED: ['Preuve de capabilité requise', 'Required capability evidence'],
  PLAN_APPLICABLE: ['Version applicable du Plan', 'Applicable plan version'],
  ALERT_REACTION: ['Réaction à l’alerte', 'Alert reaction'],
  ALERT_ROUTING: ['Routage de l’alerte', 'Alert routing'],
  DELIVERABLE_COMPLETE: ['Complétude du livrable', 'Deliverable completion'],
  MILESTONE_READY: ['Critères du jalon', 'Milestone criteria'],
  PPAP_EVIDENCE: ['Validité de la preuve PPAP', 'PPAP evidence validity'],
  AMDEC_ACTION: ['Action AMDEC ouverte', 'Open FMEA action'],
}
const states = {
  pass: ['Conforme', 'Pass'], fail: ['Écart', 'Fail'], 'not-applicable': ['Non applicable', 'Not applicable'],
  insufficient: ['Données insuffisantes', 'Insufficient data'], denied: ['Accès restreint', 'Restricted'],
  unavailable: ['Source indisponible', 'Source unavailable'],
}
const scenarios: Record<Scenario, [string, string]> = {
  tolerance: ['Tolérance', 'Tolerance'], method: ['Méthode de mesure', 'Measurement method'],
  instrument: ['Instrument', 'Gauge'], revision: ['Révision', 'Revision'], operation: ['Opération', 'Operation'], station: ['Poste', 'Station'],
}
const icons = [Waypoints, ShieldCheck, GitBranch, Activity, ListTodo]

export function IntelligenceDashboard({ snapshot, preview = false, initialTab = 0, sourcePaths = routes }: {
  snapshot: Snapshot; preview?: boolean; initialTab?: number; sourcePaths?: Partial<Record<ThreadNode['module'], string>>
}) {
  const { i18n } = useTranslation()
  const [locale, setLocale] = useState<'fr' | 'en'>('fr')
  const lang = (preview ? locale : i18n.language ?? 'fr').startsWith('en') ? 1 : 0
  const t = (fr: string, en: string) => lang ? en : fr
  const [tab, setTab] = useState(initialTab)
  const revisions = snapshot.nodes.filter(node => node.kind === 'revision')
    .sort((a, b) => Number(b.version) - Number(a.version))
  const [selectedRevision, setSelectedRevision] = useState('')
  const revision = revisions.find(node => node.id === selectedRevision) ?? revisions[0]
  const [selected, setSelected] = useState('')
  const [search, setSearch] = useState('')
  const [module, setModule] = useState('')
  const [priority, setPriority] = useState('')
  const [due, setDue] = useState('')
  const [owner, setOwner] = useState('')
  const [project, setProject] = useState('')
  const [scenario, setScenario] = useState<Scenario>('tolerance')
  const [scenarioObject, setScenarioObject] = useState('')
  const findings = useMemo(() => evaluate(snapshot), [snapshot])
  const index = useMemo(() => readiness(snapshot, findings), [snapshot, findings])
  const actions = useMemo(() => qualityActions(snapshot, findings), [snapshot, findings])
  const revisionId = revision?.id
  const graph = revisionId ? explore(snapshot, revisionId) : null
  const detail = graph?.nodes.find(node => node.id === selected) ?? revision
  const projectName = snapshot.nodes.find(node => node.kind === 'project')?.label ?? snapshot.scope.project
  const filteredActions = actions.filter(row => (!module || row.module === module) && (!priority || row.priority === priority)
    && (!project || row.project === project) && (!due || Boolean(row.due && row.due.slice(0, 10) <= due))
    && (!owner || row.owner === owner))
  const blockers = findings.filter(row => row.severity === 'critical' && row.state === 'fail').length
  const tabNames = [t('Fil numérique', 'Digital thread'), t('Cohérence', 'Consistency'),
    t('Simulation', 'Impact simulator'), t('Maturité', 'Readiness index'), t('Actions', 'Action center')]
  const matches = (node: ThreadNode) => (!module || node.module === module)
    && (!search || (node.label + ' ' + node.key).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
  const visible = graph?.nodes.filter(node => node.id === revision?.id || matches(node)) ?? []
  const visibleIds = new Set(visible.map(node => node.id))
  const ranks = new Map<number, number>()
  const levels = new Map<number, number>()
  for (const item of visible) {
    const depth = graph?.depth.get(item.id) ?? 0
    levels.set(depth, (levels.get(depth) ?? 0) + 1)
  }
  const graphNodes: Node[] = visible.map(node => {
    const depth = graph?.depth.get(node.id) ?? 0
    const rank = ranks.get(depth) ?? 0
    ranks.set(depth, rank + 1)
    return { id: node.id, position: { x: depth * 240, y: (rank - ((levels.get(depth) ?? 1) - 1) / 2) * 82 },
      sourcePosition: Position.Right, targetPosition: Position.Left, data: {
      label: <><small>{moduleNames[node.module]} · {node.kind}</small><strong>{node.label}</strong></>,
    }, className: 'qi-node qi-node-' + node.module, selected: detail?.id === node.id }
  })
  const graphEdges = graph?.edges.filter(edge => visibleIds.has(edge.from) && visibleIds.has(edge.to))
    .map(edge => {
      const reverse = (graph.depth.get(edge.from) ?? 0) > (graph.depth.get(edge.to) ?? 0)
      return { id: [edge.from, edge.to, edge.relation].join('/'), source: reverse ? edge.to : edge.from,
        target: reverse ? edge.from : edge.to, ariaLabel: edge.relation,
        style: { stroke: '#739391', strokeWidth: 1.7, strokeDasharray: edge.from === revision?.id || edge.to === revision?.id ? undefined : '5 4' } }
    }) ?? []
  const source = (node: ThreadNode) => {
    const href = ['flow', 'operation', 'station'].includes(node.kind) ? undefined : sourcePaths[node.module]
    return !preview && href ? <Link to={href}>{t('Ouvrir le module', 'Open module')} <ArrowUpRight size={14} /></Link> : null
  }
  const empty = <p className="qi-empty">{t('Aucun objet visible pour cette sélection.', 'No visible object for this selection.')}</p>
  const chooseRevision = (id: string) => { setSelectedRevision(id); setSelected(''); setScenarioObject('') }
  const moduleFilter = <select aria-label={t('Module', 'Module')} value={module} onChange={event => setModule(event.target.value)}>
    <option value="">{t('Tous les modules', 'All modules')}</option>
    {modules.filter(key => snapshot.availability[key] !== 'denied').map(key => <option key={key} value={key}>{moduleNames[key]}</option>)}
  </select>
  const revisionPicker = <label>{t('Révision exacte', 'Exact revision')}<select value={revision?.id ?? ''} onChange={event => chooseRevision(event.target.value)}>
    {revisions.map(node => <option value={node.id} key={node.id}>{node.label} · V{node.version ?? '?'}</option>)}
  </select></label>
  const results = scenarioObject || revision?.id ? simulate(snapshot, scenarioObject || revision!.id, scenario) : []
  return <div className="qi">
    {preview && <header className="qi-top">
      <div className="qi-brand"><span><Waypoints size={20} /></span>Q-NEXUS</div>
      {preview && <div className="qi-top-right"><span>{t('Prévisualisation fictive', 'Synthetic preview')}</span>
        <button onClick={() => setLocale(lang ? 'fr' : 'en')}>{lang ? 'FR' : 'EN'}</button></div>}
    </header>}
    <div className="qi-main">
      <div className="qi-heading">
        <div><p>{t('QUALITÉ INDUSTRIELLE', 'INDUSTRIAL QUALITY')}</p><h1>Quality Intelligence</h1>
          <span>{projectName}</span></div>
        <div className="qi-kpis"><div><strong>{snapshot.nodes.length}</strong><span>{t('Objets visibles', 'Visible objects')}</span></div>
          <div><strong>{blockers}</strong><span>{t('Blocages identifiés', 'Identified blockers')}</span></div>
          <div><strong>{actions.length}</strong><span>{t('Actions ouvertes', 'Open actions')}</span></div></div>
      </div>
      <nav className="qi-tabs" aria-label={t('Vues qualité', 'Quality views')}>
        {tabNames.map((name, i) => { const Icon = icons[i]; return <button key={i} aria-current={tab === i ? 'page' : undefined}
          onClick={() => setTab(i)}><Icon size={17} />{name}</button> })}
      </nav>
      {tab === 0 && <section className="qi-card">
        <div className="qi-section"><div><h2>Digital Thread 360</h2><p>{t('Traçabilité sur les relations enregistrées.', 'Traceability through recorded relationships.')}</p></div></div>
        <div className="qi-toolbar">{revisionPicker}{moduleFilter}
          <label className="qi-search"><Search size={16} /><input aria-label={t('Chercher dans le fil', 'Search the thread')}
            placeholder={t('Libellé ou identifiant', 'Label or ID')} value={search} onChange={event => setSearch(event.target.value)} /></label>
        </div>
        {revision ? <div className="qi-thread">
          <div className="qi-graph" aria-label="Digital Thread 360">
            <ReactFlow key={revision.id} nodes={graphNodes} edges={graphEdges} onNodeClick={(_, node) => setSelected(node.id)}
              nodesDraggable={false} nodesConnectable={false} fitView fitViewOptions={{ padding: .17 }} minZoom={.15} maxZoom={2}>
              <Background gap={18} color="#b7cfcb" /><Controls showInteractive={false} />
            </ReactFlow>
          </div>
          <aside className="qi-detail">
            <h3>{t('Détail de l’objet', 'Object details')}</h3>
            {detail && <><strong>{detail.label}</strong><dl><dt>{t('Identifiant', 'Identifier')}</dt><dd>{detail.key}</dd>
              <dt>{t('Type', 'Type')}</dt><dd>{detail.kind}</dd><dt>Version</dt><dd>{detail.version ?? '—'}</dd>
              <dt>{t('Statut', 'Status')}</dt><dd>{detail.status ?? '—'}</dd><dt>Date</dt><dd>{detail.date ?? '—'}</dd>
              <dt>{t('Relation', 'Relationship')}</dt><dd>{detail.id === revision.id ? t('Révision explorée', 'Selected revision')
                : graph?.depth.get(detail.id) === 1 ? t('Directe', 'Direct') : t('Indirecte', 'Indirect')}</dd>
              </dl>{source(detail)}</>}
            <label>{t('Objets du fil', 'Thread objects')}<select value={detail?.id ?? ''} onChange={event => setSelected(event.target.value)}>
              {visible.map(node => <option key={node.id} value={node.id}>{node.label}</option>)}
            </select></label>
          </aside>
        </div> : empty}
        <div className="qi-foot">{t('Trait plein : direct. Pointillé : indirect. Les sources indisponibles peuvent limiter le fil.',
          'Solid: direct. Dashed: indirect. Unavailable sources may limit the thread.')}
          {modules.filter(key => snapshot.availability[key] !== 'available').map(key => <span key={key}>{moduleNames[key]} · {
            states[snapshot.availability[key] as keyof typeof states]?.[lang]}</span>)}</div>
      </section>}
      {tab === 1 && <section className="qi-card"><div className="qi-section"><div><h2>{tabNames[1]}</h2>
        <p>{t('Évaluation', 'Evaluated')} · {snapshot.evaluatedAt}</p></div>{moduleFilter}</div>
        <ul className="qi-results">{findings.filter(row => !module || row.module === module).map((row, i) => <li key={row.code + i}>
          <div><small>{moduleNames[row.module]} · {row.code} · {row.severity}</small><strong>{labels[row.code][lang]}</strong>
            <p>{row.object?.label}{row.object?.version && ' · V' + row.object.version}</p>
            {row.proof.length > 0 && <p>{t('Preuves', 'Evidence')} · {row.proof.map(proof => proof.label + (proof.version ? ' V' + proof.version : '')).join(' · ')}</p>}
            {row.state === 'fail' && <p>{t('Examiner la preuve et ouvrir le workflow du module source.', 'Review the evidence and use the source workflow.')}</p>}
            {row.object && source(row.object)}</div>
          <span className={'qi-state qi-' + row.state}>{states[row.state][lang]}</span>
        </li>)}</ul></section>}
      {tab === 2 && <section className="qi-card"><div className="qi-section"><div><h2>{tabNames[2]}</h2>
        <p>{t('Analyse en lecture seule. Les effets métier demandent une validation humaine.', 'Read-only analysis. Changes require human approval.')}</p></div></div>
        <div className="qi-toolbar">{revisionPicker}<label>{t('Changement', 'Change')}<select value={scenario} onChange={event => setScenario(scenarioSchema.parse(event.target.value))}>
          {scenarioSchema.options.map(key => <option key={key} value={key}>{scenarios[key][lang]}</option>)}</select></label>
          <label>{t('Objet simulé', 'Simulated object')}<select value={scenarioObject} onChange={event => setScenarioObject(event.target.value)}>
            <option value="">{t('Révision sélectionnée', 'Selected revision')}</option>
            {graph?.nodes.filter(node => ['operation', 'station', 'instrument', 'line'].includes(node.kind)).map(node =>
              <option key={node.id} value={node.id}>{node.label}</option>)}</select></label></div>
        {results.length ? <ul className="qi-results">{results.map(row => <li key={row.node.id}><div><strong>{row.node.label}</strong>
          <p>{moduleNames[row.node.module]} · V{row.node.version ?? '—'} · {row.proposed === 'verify' ? t('Vérifier', 'Verify') : t('Évaluer une révision', 'Consider revision')}</p>{source(row.node)}</div>
          <span className="qi-state">{row.relation === 'direct' ? t('Direct', 'Direct') : t('Indirect', 'Indirect')}</span></li>)}</ul> : empty}
        <div className="qi-foot">{t('Hypothèse : la modification pourrait imposer une revalidation. Le résultat dépend de la décision métier.',
          'Hypothesis: the change may require revalidation. A business decision determines the outcome.')}</div></section>}
      {tab === 3 && <section className="qi-card"><div className="qi-section"><div><h2>{tabNames[3]}</h2>
        <p>{t('Indice interne par projet. Les blocages restent indépendants des scores.', 'Internal project index. Blockers remain independent of scores.')}</p></div></div>
        <div className="qi-index">{index.map(row => <article key={row.module}><h3>{moduleNames[row.module]}</h3>
          <strong>{row.score === null ? '—' : row.score + '%'}</strong><p>{row.numerator}/{row.denominator} {t('conformes', 'passed')} · {row.criteria} {t('applicables', 'applicable')}</p>
          <p>{t('Poids unitaire', 'Unit weight')} · {row.freshness.slice(0, 10)}</p>
          {row.blockers.map(item => <span key={item.code + item.object?.id}>{labels[item.code][lang]}</span>)}</article>)}</div></section>}
      {tab === 4 && <section className="qi-card"><div className="qi-section"><div><h2>{tabNames[4]}</h2></div></div>
        <div className="qi-toolbar">{moduleFilter}<select aria-label={t('Priorité', 'Priority')} value={priority} onChange={event => setPriority(event.target.value)}>
          <option value="">{t('Toutes les priorités', 'All priorities')}</option><option value="critical">{t('Critique', 'Critical')}</option>
          <option value="high">{t('Élevée', 'High')}</option></select>
          <select aria-label={t('Projet', 'Project')} value={project} onChange={event => setProject(event.target.value)}>
            <option value="">{t('Contexte actif', 'Active scope')}</option><option value={snapshot.scope.project}>{projectName}</option></select>
          <input type="date" aria-label={t('Échéance au plus tard', 'Due no later than')} value={due} onChange={event => setDue(event.target.value)} />
          <select aria-label={t('Responsable', 'Owner')} value={owner} onChange={event => setOwner(event.target.value)}>
            <option value="">{t('Tous les responsables', 'All owners')}</option>
            {[...new Set(actions.flatMap(row => row.owner ?? []))].map(value => <option key={value}>{value}</option>)}</select>
        </div>
        {!filteredActions.length && empty}
        <ul className="qi-results">{filteredActions.map((row, i) => <li key={row.code + row.source.id + i}>
          <div><small>{moduleNames[row.module]} · {row.priority}</small><strong>{labels[row.code][lang]}</strong>
            <p>{row.source.label} · {row.due?.slice(0, 10) ?? '—'} · {row.owner ?? '—'}</p>{source(row.source)}</div>
        </li>)}</ul>
      </section>}
    </div>
  </div>
}
