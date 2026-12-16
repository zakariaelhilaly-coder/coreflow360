import { lazy, Suspense, useState, type FormEvent, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, ClipboardCheck, GitBranch, ListChecks, Network, ScanLine, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { ZodError } from 'zod'
import { useTranslation } from 'react-i18next'
import {
  actionSchema, contentSchema, functionSchema, gridSchema, labels, ratingFor, riskSchema, structureSchema,
  type Content, type Decision, type Grid, type Library, type References, type Risk, type StudyDetails,
} from './model'
import { RiskGrid } from './risk-grid'
import { useEditorDrafts } from './use-editor-drafts'
import { Articles, type Article, type NewArticle } from './articles'
import { ActionEvidence, type ActionFiles } from './action-evidence'
import { downloadReport } from './report-files'
import { reportRows } from './exports'
import './amdec.css'

const RiskInsights=lazy(()=>import('./risk-insights'))
const stepIcons=[ClipboardCheck, Network, GitBranch, ScanLine, SlidersHorizontal, ListChecks, ShieldCheck]
const OperationFlow = lazy(() => import('./operation-flow').then(module => ({ default: module.OperationFlow })))

const french = ['Préparation', 'Structure et 4M', 'Fonctions', 'Défaillances', 'Cotation', 'Optimisation', 'Résultats']
const english = ['Preparation', 'Structure and 4M', 'Functions', 'Failures', 'Risk analysis', 'Optimization', 'Results']
const statuses = { brouillon: ['Brouillon', 'Draft'], verification: ['Vérification', 'Under review'],
  approuve: ['Approuvée', 'Approved'], publie: ['Publiée', 'Published'] }

type Props = {
  study: StudyDetails
  references: References
  owners?: References['characteristics']
  renderFinding?: (version: string) => ReactNode
  findings?: References['characteristics']
  grids: Grid[]
  library: Library[]
  articles?: Article[]
  onArticle?: (entry: NewArticle) => Promise<void>
  actor: string
  canEdit: boolean
  canValidate: boolean
  canManage: boolean
  preview?: boolean
  files?: ActionFiles
  archives?: Record<string, Record<string, unknown[]>>
  onSave: (version: string, content: Content) => Promise<void>
  onWorkflow: (version: string, action: Decision) => Promise<void>
  onGrid?: (grid: Grid) => Promise<void>
  onLibrary?: (entry: Library) => Promise<void>
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label><span>{label}</span>{children}</label>
}

const ratings = (data: FormData, prefix = '') => ({
  s: Number(data.get(prefix + 's')), o: Number(data.get(prefix + 'o')), d: Number(data.get(prefix + 'd')),
})

function ScoreFields({ value, prefix = '' }: { value?: Risk['ratings']; prefix?: string }) {
  return <div className="am-grid">{(['s', 'o', 'd'] as const).map(key =>
    <Field label={key.toUpperCase()} key={key}><input aria-label={prefix + key.toUpperCase()} type="number"
      name={prefix + key} min={1} max={10} required defaultValue={value?.[key] ?? 1} /></Field>)}</div>
}

function upsert<T extends { id: string }>(rows: T[], value: T): T[] {
  return rows.some(row => row.id === value.id)
    ? rows.map(row => row.id === value.id ? value : row)
    : [...rows, value]
}

function categoryLabel(value: string, en: boolean) {
  if (value === 'Produit') return en ? 'Product' : value
  if (value === 'Methode') return en ? 'Method' : 'Méthode'
  return en ? ['Equipment','Method','Material','People'][labels.indexOf(value as typeof labels[number])] : value
}

export function AmdecEditor(props: Props) {
  const { study, references, grids, library, actor } = props
  const { i18n } = useTranslation()
  const en = i18n.language.startsWith('en')
  const t = (fr: string, eng: string) => en ? eng : fr
  const [step, setStep] = useState(0)
  const [kanban, setKanban] = useState(false)
  const [versionId, setVersionId] = useState('')
  const [rowId, setRowId] = useState('')
  const [search, setSearch] = useState('')
  const [priority, setPriority] = useState('')
  const [gridFile, setGridFile] = useState<File>()
  const [sourceId, setSourceId] = useState('')
  const [operationId, setOperationId] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const version = study.versions.find(item => item.id === versionId) ?? study.versions.at(-1)!
  const c = version.content
  const drafts=useEditorDrafts([version.id,step===4?3:step,rowId,sourceId,operationId].join('/'))
  const archive = props.archives?.[version.id]
  const isLatest = version.id === study.versions.at(-1)?.id
  const edit = !archive && props.canEdit && version.status === 'brouillon' && isLatest && !busy
  const gridOf = (id: string | null) => grids.find(grid => grid.id === id)
  const pending = t('AP non déterminée', 'AP pending')
  const riskLabel = (risk: Risk) => risk.mode + ' · ' + risk.cause
  const selectRow = (id: string) => { setRowId(id); setSourceId('') }

  async function run(operation: () => Promise<void>) {
    if (busy) return false
    setBusy(true); setFailed(false); setNotice('')
    try { await operation(); setNotice(t('Enregistré', 'Saved')); return true }
    catch (error) {
      setFailed(true)
      const code=typeof error==='object' && error!==null && 'code' in error?error.code:undefined
      const details=error instanceof ZodError?error.issues[0]?.path.join('.'):''
      setNotice(code==='40001'?t('Une autre personne a enregistré cette version. Rechargez l’étude avant de réessayer.','Someone else saved this version. Reload the study before trying again.')
        :code==='42501'?t('Cette opération nécessite une autorisation sur le projet.','This operation requires permission for the project.')
        :details?t('Vérifiez le champ « '+details+' ».','Check the field “'+details+'”.')
        :t('Opération refusée ou données invalides.','Operation denied or invalid data.'))
      return false
    }
    finally { setBusy(false) }
  }

  function save(event: FormEvent<HTMLFormElement>, change: (data: FormData) => Content) {
    event.preventDefault()
    if (!edit) return
    const data = new FormData(event.currentTarget)
    void run(async () => {
      await props.onSave(version.id, contentSchema.parse(change(data)))
      drafts.forget()
      selectRow('')
    })
  }

  function tree(parent: string | null): ReactNode {
    return <ul>{c.structure.filter(row => row.parent === parent).map(row => <li key={row.id}>
      <button type="button" disabled={!edit} onClick={() => selectRow(row.id)}>{row.title}</button>
      {row.category && <span> · {categoryLabel(row.category, en)}</span>}
      {tree(row.id)}
    </li>)}</ul>
  }

  const selectedStructure = c.structure.find(row => row.id === rowId)
  const selectedFunction = c.functions.find(row => row.id === rowId)
  const selectedRisk = c.risks.find(row => row.id === rowId)
  const source = library.find(row => row.kind === 'risk' && row.id === sourceId)
  const riskInput = selectedRisk ?? (source?.kind === 'risk' ? source.content as Risk : undefined)
  const selectedAction = c.actions.find(row => row.id === rowId)
  const filteredRisks = c.risks.filter(risk => {
    const score = ratingFor(risk.ratings, gridOf(risk.grid))
    return [risk.mode, risk.effect, risk.cause].join(' ').toLowerCase().includes(search.toLowerCase())
      && (!priority || (score.ap ?? 'pending') === priority)
  })
  const riskRows=filteredRisks.map(risk=>{
    const structure=c.structure.find(row=>row.id===c.functions.find(fn=>fn.id===risk.fn)?.structure)
    const recotation=c.actions.filter(action=>action.risk===risk.id&&action.residual).at(-1)?.residual
    return {risk,...ratingFor(risk.ratings,gridOf(risk.grid)),after:recotation?ratingFor(recotation,gridOf(risk.grid)).rpn:null,group:references.operations.find(op=>op.id===structure?.operation)?.label
      ?? structure?.title ?? t('Sans opération','No operation')}
  })
  const complete=[!!c.scope.trim(),c.structure.length>0,c.functions.length>0,c.risks.length>0,
    c.risks.length>0&&c.risks.every(row=>gridOf(row.grid)?.status==='validated'),c.actions.length>0&&c.actions.every(row=>row.state==='closed'),
    version.status==='publie']
  const go=(index:number)=>{setStep(index);selectRow('');setOperationId('');setNotice('')}
  const workflowActions: [Decision, string][] = []
  if (!archive && isLatest && props.canEdit && version.status === 'brouillon' && c.scope.trim() && c.risks.length
    && (props.preview || c.risks.every(row => gridOf(row.grid)?.status === 'validated')))
    workflowActions.push(['submit', t('Soumettre', 'Submit')])
  if (!archive && isLatest && props.canValidate && version.status === 'verification' && actor !== version.author) {
    if (!version.verifier) workflowActions.push(['verify', t('Vérifier', 'Verify')])
    else if (actor !== version.verifier) workflowActions.push(['approve', t('Approuver', 'Approve')])
  }
  if (!archive && isLatest && props.canValidate && version.status === 'approuve') workflowActions.push(['publish', t('Publier', 'Publish')])
  if (!archive && isLatest && props.canEdit && ['approuve','publie'].includes(version.status)) workflowActions.push(['revise', t('Nouvelle révision', 'New revision')])
  const report = step === 6 ? reportRows(study, version, grids, en, props.owners) : []

  return <div className="am-workspace">
    <header className="am-header am-hero"><div><small className="am-eyebrow"><img className="am-brand-mark" src={import.meta.env.BASE_URL + 'favicon.svg'} alt=""/> Q-NEXUS / {t('INGÉNIERIE QUALITÉ', 'QUALITY ENGINEERING')}</small>
      <h1>{study.title}</h1><p>{study.type} · {t('Analyse des modes de défaillance', 'Failure mode and effects analysis')}</p></div>
      <Field label={t('Version', 'Version')}><select value={version.id} onChange={event => { setVersionId(event.target.value); selectRow('') }}>
        {[...study.versions].reverse().map(item => <option value={item.id} key={item.id}>
          v{item.number} · {statuses[item.status][Number(en)]}</option>)}
      </select></Field>
    </header>
    {archive && <section className="am-panel am-rule">
      <h2>{t('Version historique normalisée', 'Historical normalized version')}</h2>
      <p>{t('Données conservées en lecture seule.', 'Preserved read-only data.')}</p>
      {Object.entries(archive).map(([name, rows]) => <details key={name}>
        <summary>{name} ({rows.length})</summary><pre className="overflow-auto">{JSON.stringify(rows, null, 2)}</pre>
      </details>)}
    </section>}
    <nav className="am-tabs" aria-label={t('Étapes AMDEC', 'FMEA steps')}>
      {(en ? english : french).map((label, index) => {
        const Icon=stepIcons[index]
        return <button key={label} aria-current={index===step?'step':undefined} onClick={()=>go(index)}>
          <span className="am-step-icon">{complete[index]?<Check size={16}/>:<Icon size={16}/>}</span>
          <span><small>{index+1} / 7</small><strong>{label}</strong></span>
        </button>
      })}
    </nav>
    <section ref={drafts.root} onChangeCapture={event=>drafts.capture(event.target)} className="am-panel am-editor-panel" aria-labelledby="am-step">
      <div className="am-section-heading"><div><h2 id="am-step">{(en?english:french)[step]}</h2>
        <p className="am-muted">{complete[step]?t('Informations renseignées','Information recorded'):t('À compléter','Needs attention')}</p></div>
        <span className={'am-status '+version.status}>{statuses[version.status][Number(en)]}</span>
      </div>
      {drafts.count>0&&<p className="am-draft-notice" role="status">{t('Saisie conservée dans cet onglet jusqu’à l’enregistrement.','Input remains in this tab until saved.')}</p>}
      {busy&&<p className="am-toast" role="status">{t('Enregistrement en cours…','Saving…')}</p>}
      {notice && <p className={'am-toast '+(failed?'am-error':'')} role={failed ? 'alert' : 'status'}>{notice}</p>}
      {step === 0 && <form data-am-draft key={version.id} onSubmit={event => save(event, data => ({
        ...c, scope: String(data.get('scope')), objective: String(data.get('objective')), team: String(data.get('team')),
      }))}>
        <fieldset disabled={!edit} className="am-grid">
          <Field label={t('Périmètre', 'Scope')}><textarea name="scope" defaultValue={c.scope} maxLength={4000} required /></Field>
          <Field label={t('Objectifs', 'Objectives')}><textarea name="objective" defaultValue={c.objective} maxLength={4000} /></Field>
          <Field label={t('Équipe', 'Team')}><textarea name="team" defaultValue={c.team} maxLength={4000} /></Field>
        </fieldset>
        {edit && <div className="am-actions"><button className="am-primary">{t('Enregistrer', 'Save')}</button></div>}
      </form>}
      {step === 1 && <>
        <div className="am-grid"><div><h3>{t('Arborescence', 'Structure tree')}</h3><div className="am-tree">{tree(null)}</div></div>
          {references.operations.length > 0 && <div><h3>{t('Logigramme des opérations', 'Operation flowchart')}</h3>
            <Suspense fallback={<p role="status">{t('Chargement du logigramme…', 'Loading flowchart…')}</p>}><OperationFlow references={references} onSelect={setOperationId}
              categories={Object.fromEntries(references.operations.map(operation=>[operation.id,[...new Set(c.structure
                .filter(row=>row.operation===operation.id&&row.category).map(row=>categoryLabel(row.category, en)))]]))} /></Suspense></div>}</div>
        {operationId&&<aside className="am-selection"><strong>{references.operations.find(operation=>operation.id===operationId)?.label}</strong>
          <p>{c.structure.filter(row=>row.operation===operationId).length} {t('élément(s) de structure lié(s)','linked structure item(s)')}</p></aside>}
        {edit && <form data-am-draft className="am-rule" key={rowId || operationId} onSubmit={event => save(event, data => ({
          ...c, structure: upsert(c.structure, structureSchema.parse({ id: rowId || crypto.randomUUID(),
            title: data.get('title'), parent: data.get('parent') || null, operation: data.get('operation') || null,
            category: data.get('category') })),
        }))}><div className="am-grid">
          <Field label={t('Élément de structure', 'Structure item')}><input name="title" defaultValue={selectedStructure?.title} required /></Field>
          <Field label={t('Parent', 'Parent')}><select name="parent" defaultValue={selectedStructure?.parent ?? ''}>
            <option value="">—</option>{c.structure.filter(row => row.id !== rowId).map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select></Field>
          <Field label="4M"><select name="category" defaultValue={selectedStructure?.category ?? ''}>
            <option value="">—</option>
            {selectedStructure?.category === 'Produit' && <option value="Produit">{categoryLabel('Produit', en)}</option>}
            {labels.map(label => <option key={label} value={label === 'Méthode' && selectedStructure?.category === 'Methode' ? 'Methode' : label}>{categoryLabel(label, en)}</option>)}</select></Field>
          <Field label={t('Opération', 'Operation')}><select name="operation" defaultValue={operationId || selectedStructure?.operation || ''}>
            <option value="">—</option>{references.operations.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}</select></Field>
        </div><div className="am-actions"><button className="am-primary">{rowId ? t('Enregistrer', 'Save') : t('Ajouter l’élément', 'Add item')}</button>
          {rowId && <button type="button" onClick={() => selectRow('')}>{t('Nouvel élément', 'New item')}</button>}</div></form>}
      </>}
      {step === 2 && <>
        <div className="am-table"><table><thead><tr>{[t('Fonction','Function'),t('Structure','Structure'),t('Exigence','Requirement'),t('Caractéristique','Characteristic')].map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{c.functions.map(row => <tr key={row.id}><td><button disabled={!edit} onClick={() => selectRow(row.id)}>{row.title}</button></td>
            <td>{c.structure.find(node => node.id === row.structure)?.title}</td><td>{row.requirement}</td>
            <td>{references.characteristics.find(item => item.id === row.characteristic)?.label}</td></tr>)}</tbody></table></div>
        {edit && c.structure.length > 0 && <form data-am-draft className="am-rule" key={rowId} onSubmit={event => save(event, data => ({
          ...c, functions: upsert(c.functions, functionSchema.parse({ id: rowId || crypto.randomUUID(), title: data.get('title'),
            structure: data.get('structure'), requirement: data.get('requirement'), characteristic: data.get('characteristic') || null })),
        }))}><div className="am-grid">
          <Field label={t('Fonction', 'Function')}><input required name="title" defaultValue={selectedFunction?.title} /></Field>
          <Field label={t('Structure', 'Structure')}><select name="structure" defaultValue={selectedFunction?.structure}>
            {c.structure.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select></Field>
          <Field label={t('Exigence', 'Requirement')}><input name="requirement" defaultValue={selectedFunction?.requirement} /></Field>
          <Field label={t('Caractéristique', 'Characteristic')}><select name="characteristic" defaultValue={selectedFunction?.characteristic ?? ''}>
            <option value="">—</option>{references.characteristics.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}</select></Field>
        </div><div className="am-actions"><button className="am-primary">{t('Enregistrer la fonction', 'Save function')}</button>
          {rowId && <button type="button" onClick={() => selectRow('')}>{t('Nouvelle fonction', 'New function')}</button>}</div></form>}
      </>}
      {(step === 3 || step === 4) && <>
        <div className="am-grid"><Field label={t('Filtrer les risques', 'Filter risks')}>
          <input value={search} onChange={event => setSearch(event.target.value)} /></Field>
          <Field label={t('Priorité d’action', 'Action priority')}><select value={priority} onChange={event => setPriority(event.target.value)}>
            <option value="">{t('Toutes', 'All')}</option><option value="pending">{pending}</option>
            {['H','M','L'].map(value => <option key={value}>{value}</option>)}</select></Field></div>
        {props.preview&&<p className="am-muted">{t('Aperçu fictif · priorités non normatives.', 'Fictional preview · non-normative priorities.')}</p>}
        <RiskGrid rows={riskRows} en={en} selected={rowId} onSelect={selectRow}
          onEdit={edit&&!drafts.count?(id,key,value)=>run(()=>props.onSave(version.id,contentSchema.parse({...c,
            risks:c.risks.map(row=>row.id===id?{...row,[key]:value}:row)}))):undefined}/>
        {step===4&&<Suspense fallback={<div className="am-skeleton" role="status"/>}><RiskInsights rows={riskRows} en={en} onSelect={selectRow}/></Suspense>}
        {edit && c.functions.length > 0 && <form data-am-draft className="am-rule" key={rowId + sourceId} onSubmit={event => save(event, data => ({
          ...c, risks: upsert(c.risks, riskSchema.parse({
            id: rowId || crypto.randomUUID(), fn: data.get('fn'), mode: data.get('mode'), effect: data.get('effect'),
            cause: data.get('cause'), prevention: data.get('prevention'), detection: data.get('detection'),
            ratings: ratings(data), grid: data.get('grid') || null, source: sourceId || selectedRisk?.source || null,
            articles: Object.fromEntries(['mode','effect','cause','prevention','detection'].flatMap(field => {
              const value = data.get('article-' + field)
              return value ? [[field, value]] : []
            })),
          })),
        }))}>
          <div className="am-grid">
            <Field label={t('Fonction liée', 'Linked function')}><select name="fn" defaultValue={selectedRisk?.fn}>
              {c.functions.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select></Field>
            {(['mode','effect','cause','prevention','detection'] as const).map((key, index) =>
              <Field key={key} label={(en ? ['Mode','Effect','Cause','Prevention','Detection'] : ['Mode','Effet','Cause','Prévention','Détection'])[index]}>
                <input name={key} defaultValue={riskInput?.[key]} required={index < 3} />
                {!!props.articles?.length && <select aria-label={t('Réutiliser un article', 'Reuse an article') + ' · ' + key}
                  name={'article-' + key} defaultValue={riskInput?.articles?.[key] ?? ''} onChange={event => {
                    const entry = props.articles?.find(item => item.id === event.target.value)
                    const field = event.currentTarget.form?.elements.namedItem(key)
                    if (entry && field instanceof HTMLInputElement) field.value = entry.texte
                  }}><option value="">—</option>
                  {props.articles.filter(item => item.genre === (['mode','effet','cause','controle','controle'] as const)[index])
                    .map(item => <option key={item.id} value={item.id}>{item.titre} · v{item.revision}</option>)}</select>}
              </Field>)}
          </div><ScoreFields value={riskInput?.ratings} />
          <Field label={t('Grille AP', 'AP grid')}><select name="grid" defaultValue={selectedRisk?.grid ?? ''}>
            <option value="">{pending}</option>{grids.filter(grid => grid.status === 'validated').map(grid =>
              <option key={grid.id} value={grid.id}>{grid.data.source} · v{grid.version}</option>)}</select></Field>
          <div className="am-actions"><button className="am-primary">{t('Enregistrer le risque','Save risk')}</button>
            {rowId && <button type="button" onClick={() => selectRow('')}>{t('Nouveau risque','New risk')}</button>}</div>
        </form>}
        {step === 3 && props.articles && <Articles rows={props.articles} publish={props.canManage ? props.onArticle : undefined} />}
        {step === 3 && library.some(entry => entry.kind === 'risk') && <div className="am-rule"><h3>{t('Bibliothèque', 'Library')}</h3>
          {library.filter(entry => entry.kind === 'risk').map(entry => <button key={entry.id} disabled={!edit}
            onClick={() => { setRowId(''); setSourceId(entry.id) }}>{t('Copier', 'Copy')} · {entry.title} v{entry.revision}</button>)}</div>}
        {step === 3 && selectedRisk && props.canManage && props.onLibrary && <div className="am-actions"><button disabled={busy}
          onClick={() => void run(() => props.onLibrary!({ id: crypto.randomUUID(), kind: 'risk', title: selectedRisk.mode,
            revision: 1, content: selectedRisk }))}>{t('Conserver dans la bibliothèque', 'Save to library')}</button></div>}
        {step === 4 && <div className="am-rule"><h3>{t('Grilles de cotation', 'Rating grids')}</h3>
          <p>{t('Sans grille validée, le NPR reste indicatif et aucune AP définitive n’est calculée.',
            'Without a validated grid, RPN is indicative and no definitive AP is calculated.')}</p>
          {grids.map(grid => <p key={grid.id}>{grid.data.source} · v{grid.version} · {grid.status === 'validated'
            ? (props.preview ? t('Validation simulée', 'Simulated validation') : t('Validée', 'Validated')) : t('En attente', 'Pending')}
            {grid.status === 'pending' && props.canManage && props.onGrid && <button disabled={busy}
              onClick={() => void run(() => props.onGrid!({ ...grid, status: 'validated' }))}>{props.preview ? t('Simuler la validation', 'Simulate validation') : t('Valider la grille', 'Validate grid')}</button>}</p>)}
          {props.canManage && props.onGrid && <div className="am-actions"><Field label={t('Grille JSON', 'JSON grid')}>
            <input type="file" accept=".json,application/json" onChange={event => setGridFile(event.target.files?.[0])} /></Field>
            <button disabled={!gridFile || busy} onClick={() => void run(async () => {
              const data = JSON.parse(await gridFile!.text()) as Grid['data']
              const version = Math.max(0, ...grids.filter(grid => grid.data.source === data.source).map(grid => grid.version)) + 1
              await props.onGrid!(gridSchema.parse({ id: crypto.randomUUID(), version, status: 'pending', data }))
            })}>{t('Importer une version', 'Import a version')}</button></div>}
        </div>}
      </>}
      {step === 5 && <>
        <div className="am-actions am-risk-controls">
          <button aria-pressed={!kanban} onClick={()=>setKanban(false)}>{t('Tableau','Table')}</button>
          <button aria-pressed={kanban} onClick={()=>setKanban(true)}>Kanban</button>
          <span className="am-chip">{c.actions.filter(action=>action.state==='closed').length} / {c.actions.length} {t('clôturées','closed')}</span>
        </div>
        {kanban&&<div className="am-kanban">{(['open','progress','closed'] as const).map((state,index)=><section key={state}>
          <h3>{(en?['Open','In progress','Closed']:['Ouvertes','En cours','Clôturées'])[index]}</h3>
          {c.actions.filter(row=>row.state===state).map(row=><button key={row.id} onClick={()=>selectRow(row.id)}>
            <strong>{row.description}</strong><small>{props.owners?.find(owner=>owner.id===row.owner)?.label??row.owner} · {row.due}</small>
          </button>)}
        </section>)}</div>}
        <div className="am-table" hidden={kanban}><table><thead><tr>{[t('Action','Action'), t('Responsable','Owner'), t('Échéance','Due'), t('État','Status'), t('Preuve','Evidence'),
          t('NPR avant → après','RPN before → after'), t('AP avant → après','AP before → after')].map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{c.actions.map(row => {
            const risk = c.risks.find(item => item.id === row.risk)!
            const before = ratingFor(risk.ratings, gridOf(risk.grid))
            const after = row.residual && ratingFor(row.residual, gridOf(risk.grid))
            return <tr key={row.id}><td><button disabled={!edit && !props.files} onClick={() => selectRow(row.id)}>{row.description}</button></td>
              <td>{props.owners?.find(owner => owner.id === row.owner)?.label ?? row.owner}</td><td>{row.due}</td><td>{row.state}</td><td>{row.evidence || '—'}</td>
              <td>{before.rpn} → {after?.rpn ?? '—'}</td><td>{before.ap ?? '—'} → {after?.ap ?? '—'}</td></tr>
          })}</tbody></table></div>
        {edit && c.risks.length > 0 && <form data-am-draft className="am-rule" key={rowId} onSubmit={event => save(event, data => ({
          ...c, actions: upsert(c.actions, actionSchema.parse({ id: rowId || crypto.randomUUID(), risk: data.get('risk'),
            description: data.get('description'), kind: data.get('kind'), owner: data.get('owner'), due: data.get('due'),
            state: data.get('state'), evidence: data.get('evidence'), source: data.get('action-source') || undefined, residual: data.get('rescore') ? ratings(data, 'new-') : null })),
        }))}><div className="am-grid">
          <Field label={t('Risque', 'Risk')}><select name="risk" defaultValue={selectedAction?.risk}>
            {c.risks.map(item => <option key={item.id} value={item.id}>{riskLabel(item)}</option>)}</select></Field>
          <Field label={t('Action', 'Action')}><input name="description" required defaultValue={selectedAction?.description} /></Field>
                    {!!props.articles?.some(row => row.genre === 'action') && <Field label={t('Action de bibliothèque', 'Library action')}>
            <select name="action-source" defaultValue={selectedAction?.source ?? ''} onChange={event => {
              const item = props.articles?.find(row => row.id === event.target.value)
              const input = event.currentTarget.form?.elements.namedItem('description')
              if (item && input instanceof HTMLInputElement) input.value = item.texte
            }}><option value="">—</option>{props.articles.filter(row => row.genre === 'action').map(row =>
              <option key={row.id} value={row.id}>{row.titre} · v{row.revision}</option>)}</select></Field>}
<Field label={t('Responsable', 'Owner')}>{props.owners ? <select name="owner" defaultValue={selectedAction?.owner ?? ''} required>
            <option value="">—</option>{props.owners.map(owner => <option key={owner.id} value={owner.id}>{owner.label}</option>)}
          </select> : <input name="owner" required defaultValue={selectedAction?.owner} />}</Field>
          <Field label={t('Échéance', 'Due date')}><input name="due" type="date" required defaultValue={selectedAction?.due} /></Field>
          <Field label={t('Type', 'Type')}><select name="kind" defaultValue={selectedAction?.kind}>
            <option value="prevention">{t('Prévention', 'Prevention')}</option><option value="detection">{t('Détection', 'Detection')}</option>
          </select></Field>
          <Field label={t('État', 'Status')}><select name="state" defaultValue={selectedAction?.state}>
            <option value="open">{t('Ouverte', 'Open')}</option><option value="progress">{t('En cours', 'In progress')}</option>
            <option value="closed">{t('Clôturée', 'Closed')}</option></select></Field>
          <Field label={t('Preuve', 'Evidence')}><input name="evidence" defaultValue={selectedAction?.evidence} /></Field>
        </div><div className="am-rule"><label><span>{t('Enregistrer la recotation', 'Record residual ratings')}</span>
          <input name="rescore" type="checkbox" defaultChecked={!!selectedAction?.residual} /></label>
          <ScoreFields value={selectedAction?.residual ?? undefined} prefix="new-" /></div>
          <div className="am-actions"><button className="am-primary">{t('Enregistrer l’action', 'Save action')}</button>
            {rowId && <button type="button" onClick={() => selectRow('')}>{t('Nouvelle action', 'New action')}</button>}</div>
        </form>}
      </>}
      {step === 5 && selectedAction && props.files && <ActionEvidence key={version.id + selectedAction.id}
        editable={edit} version={version.id} action={selectedAction.id} adapter={props.files} />}
      {step === 6 && <>
        <ol className="am-workflow" aria-label={t('Circuit de décision','Approval workflow')}>
          {[t('Brouillon','Draft'),t('Soumission','Submission'),t('Vérification','Verification'),t('Approbation','Approval'),t('Publication','Publication')].map((label,index)=>{
            const current=version.status==='publie'?4:version.status==='approuve'?3:version.verifier?2:version.status==='verification'?1:0
            return <li key={label} data-done={index<=current}><span>{index<=current?<Check size={15}/>:index+1}</span>{label}</li>
          })}
        </ol>
        <p>{c.risks.length} {t('risque(s)', 'risk(s)')} · {c.actions.filter(row => row.state !== 'closed').length} {t('action(s) à traiter', 'remaining action(s)')}</p>
        <p>{t('Auteur', 'Author')} · {version.author} {version.verifier && ' / ' + version.verifier} {version.approver && ' / ' + version.approver}</p>
        <div className="am-actions">
          {workflowActions.map(([action, text]) => <button key={action} className="am-primary" disabled={busy||drafts.count>0} onClick={() => window.confirm(t('Confirmer cette transition de version ?', 'Confirm this version transition?')) && void run(async () => {
            await props.onWorkflow(version.id, action)
            if (action === 'revise') setVersionId('')
          })}>{text}</button>)}
          <button disabled={busy} onClick={() => void run(() => downloadReport('xlsx', report, props.preview?{title:t('AMDEC PROVISOIRE · DONNÉES FICTIVES','PROVISIONAL FMEA · FICTIONAL DATA')}:undefined))}>Excel XLSX</button>
          <button disabled={busy} onClick={() => void run(() => downloadReport('pdf', report, props.preview?{title:t('AMDEC PROVISOIRE · DONNÉES FICTIVES','PROVISIONAL FMEA · FICTIONAL DATA')}:undefined))}>PDF</button>
          {props.canManage && props.onLibrary && <button disabled={busy} onClick={() => void run(() =>
            props.onLibrary!({ id: crypto.randomUUID(), kind: 'template', title: study.title, revision: 1, content: c }))}>
            {t('Sauver comme modèle', 'Save as template')}</button>}
        </div>
        {edit && library.filter(entry => entry.kind === 'template').map(entry => <button key={entry.id} onClick={() => {
          if (c.structure.length || c.functions.length || c.risks.length || c.actions.length) return
          void run(() => {
            const template = contentSchema.parse(entry.content)
            return props.onSave(version.id, { ...template, template: entry.id,
              structure: template.structure.map(row => ({ ...row, operation: null })),
              functions: template.functions.map(row => ({ ...row, characteristic: null })),
              risks: template.risks.map(row => ({ ...row, grid: null })),
              actions: template.actions.filter(row => !props.owners || props.owners.some(owner => owner.id === row.owner))
                .map(row => ({ ...row, state: 'open', evidence: '', residual: null })),
            })
          })
        }} disabled={!!(c.structure.length || c.functions.length || c.risks.length || c.actions.length)}>{t('Appliquer le modèle', 'Apply template')} · {entry.title}</button>)}
        {!props.preview && version.status === 'brouillon' && c.risks.some(row => !row.grid) &&
          <p>{t('Associez une grille AP validée à chaque risque avant la soumission.', 'Assign a validated AP grid to every risk before submission.')}</p>}
        {['approuve','publie'].includes(version.status) && props.renderFinding?.(version.id)}
        {!!props.findings?.length && <section className="am-rule">
          <h3>{t('Révisions proposées à partir des écarts', 'Suggested revisions from nonconformities')}</h3>
          <ul>{props.findings.map(finding => <li key={finding.id}>{finding.label}</li>)}</ul>
        </section>}
        <p>{t('Modèles d’export provisoires', 'Provisional export layouts')}</p>
        <ol className="am-history">{version.history.map((event,index)=><li key={index}>
          <time dateTime={event.date}>{new Date(event.date).toLocaleString(en?'en':'fr')}</time>
          <strong>{event.actor}</strong><span>{{submit:t('Soumission','Submission'),verify:t('Vérification','Verification'),
            approve:t('Approbation','Approval'),publish:t('Publication','Publication'),revise:t('Révision','Revision')}[event.action]}
            {event.decision&&' · '+(event.decision==='accepte'?t('Acceptée','Accepted'):t('Refusée','Rejected'))}</span>
        </li>)}</ol>
        <article className="am-print"><table><tbody>{report.map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody></table></article>
      </>}
      <footer className="am-step-footer">
        <button type="button" disabled={step===0} onClick={()=>go(step-1)}><ChevronLeft size={16}/>{t('Précédente','Previous')}</button>
        <button type="button" disabled={step===6} onClick={()=>go(step+1)}>{t('Suivante','Next')}<ChevronRight size={16}/></button>
      </footer>
    </section>
  </div>
}
