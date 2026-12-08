import { useId, useState, type FormEvent } from 'react'
import { z } from 'zod'
import type { Instrument, Study } from './model'
import { drawPlan, readMeasurements } from './collection'
import { exportReport } from './report'
import { StudyCharts } from './study-charts'

const uuid = z.uuid()
export type StudyDraft = { title: string; instrument: string; characteristic: string; method: string; measurement: string; domain: string; tolerance: number | null }
export type Measurement = { part:string; operator:string; trial:number; value:number|null; result:string|null; reference:string|null; reason:string|null }
export type StudyOperations = {
  create: (draft:StudyDraft) => Promise<string>
  save: (id:string, revision:number, measurement:Measurement) => Promise<number>
  import: (id:string, revision:number, measurements:Measurement[]) => Promise<number>
  analyze: (id:string) => Promise<unknown>
  transition: (id:string, revision:number, action:string, fields?: { decision:string; restrictions:string; expiration:string|null; criteria:{ reference:string; version:string; rule:string } }) => Promise<void>
}
export type StudySelection = Study & { version_id?:string; revision_msa?:number; version_document?:{ statut:string }|null; analyse_msa?:unknown }
const methods = ['anova','moyenne_etendue','kappa','biais','linearite','stabilite']

export function StudyEditor({ en, instruments, studies, characteristics, operations, writable, reviewer }:
  { en?:boolean; instruments:Instrument[]; studies:StudySelection[]; characteristics:{id:string;designation:string;numero:number}[]; operations:StudyOperations; writable:boolean; reviewer:boolean }) {
  const l = (fr:string, eng:string) => en ? eng : fr
  const listId=useId()
  const [id,setId] = useState('')
  const [progress,setProgress] = useState('')
  const [busy,setBusy] = useState(false)
  const [analysis,setAnalysis] = useState<unknown>()
  const [plan,setPlan] = useState<ReturnType<typeof drawPlan>>([])
  const active = studies.find(study => study.id === id)
  const revision = active?.revision_msa ?? 0
  const state = active?.version_document?.statut
  const ready = active && state === 'brouillon' && writable
  const displayed = analysis ?? active?.analyse_msa
  const chartData=typeof displayed==='object' && displayed!==null && 'result' in displayed ? displayed.result : undefined
  const next = plan[0]

  function run(action: () => Promise<void>) {
    setProgress('')
    setBusy(true)
    void action().then(() => setProgress(l('Opération enregistrée.','Operation saved.')),
      () => setProgress(l('Opération refusée, conflit ou données invalides. Rechargez les données avant de réessayer.',
        'Operation refused, conflict or invalid data. Refresh the data before retrying.'))).finally(() => setBusy(false))
  }

  function handleCreate(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    const get = (key:string) => String(form.get(key) ?? '').trim()
    run(async () => {
      const next = await operations.create({ title:get('title'), instrument:uuid.parse(get('instrument')),
        characteristic:uuid.parse(get('characteristic')), method:get('method'), measurement:get('measurement'),
        domain:get('domain'), tolerance:get('tolerance') ? Number(get('tolerance')) : null })
      setId(next)
      setAnalysis(undefined)
    })
  }

  function handleMeasure(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!active) return
    const element = event.currentTarget
    const form = new FormData(element)
    const get = (key:string) => String(form.get(key) ?? '').trim()
    run(async () => {
      await operations.save(active.id, revision, { part:next?.part ?? get('part'), operator:next?.operator ?? uuid.parse(get('operator')),
        trial:next?.trial ?? Number(get('trial')), value:get('value') ? Number(get('value')) : null,
        result:get('result') || null, reference:get('reference') || null, reason:get('reason') || null })
      if (next) { setPlan(value => value.slice(1)); element.reset() }
      setAnalysis(undefined)
    })
  }

  function handleSubmit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!active) return
    const element = event.currentTarget
    const form = new FormData(element)
    const get = (key:string) => String(form.get(key) ?? '').trim()
    run(() => operations.transition(active.id,revision,'submit',{ decision:get('decision'),restrictions:get('restrictions'),
      expiration:get('expiration') ? new Date(get('expiration')).toISOString() : null,
      criteria:{ reference:get('reference'),version:get('version'),rule:get('rule') } }))
  }

  return <div>
    {writable && <details><summary>{l('Créer une étude','Create a study')}</summary>
      <form className="msa-form" onSubmit={handleCreate}>
        <label>{l('Titre','Title')}<input name="title" required maxLength={160} /></label>
        <label>{l('Instrument','Instrument')}<select name="instrument" required>{instruments.map(item => <option key={item.id} value={item.id}>{item.code}</option>)}</select></label>
        <label>{l('UUID de révision de caractéristique','Characteristic revision UUID')}<input name="characteristic" list={listId} required /><datalist id={listId}>{characteristics.map(item=><option key={item.id} value={item.id} label={item.designation + " · " + item.numero} />)}</datalist></label>
        <label>{l('Méthode statistique','Statistical method')}<select name="method">{methods.map(method => <option key={method}>{method}</option>)}</select></label>
        <label>{l('Méthode de mesure','Measurement method')}<input name="measurement" required /></label>
        <label>{l('Domaine de validité','Validity domain')}<input name="domain" required /></label>
        <label>{l('Largeur de tolérance','Tolerance width')}<input type="number" name="tolerance" step="any" min={0} /></label>
        <button className="msa-primary" disabled={busy}>{l('Créer','Create')}</button>
      </form></details>}
    <div className="msa-form"><label>{l('Ouvrir une étude','Open a study')}<select value={id} onChange={event => { setId(event.target.value); setAnalysis(undefined); setPlan([]) }}>
      <option value="">—</option>{studies.map(study => <option key={study.id} value={study.id}>{study.methode} · {instruments.find(item => item.id===study.instrument_id)?.code ?? ''} · {study.id.slice(0,8)}</option>)}
    </select></label></div>
    {progress && <p role="status">{progress}</p>}
    {ready && <>
      <details><summary>{l('Générer un plan de collecte aveugle','Generate a blind collection plan')}</summary>
        <form className="msa-form" onSubmit={event => {
          event.preventDefault()
          const fields=new FormData(event.currentTarget)
          run(async () => setPlan(drawPlan(String(fields.get('pieces')).split(','),String(fields.get('operators')).split(','),Number(fields.get('repeats')))))
        }}>
          <label>{l('Pièces séparées par une virgule','Comma-separated parts')}<input name="pieces" required /></label>
          <label>{l('UUID opérateurs séparés par une virgule','Comma-separated operator UUIDs')}<input name="operators" required /></label>
          <label>{l('Répétitions','Repeats')}<input name="repeats" type="number" min={2} max={10} defaultValue={2} required /></label>
          <button disabled={busy}>{l('Mélanger','Randomize')}</button>
        </form>
      </details>
      <details><summary>{l('Importer des mesures CSV ou XLSX','Import CSV or XLSX observations')}</summary>
        <p><code>part,operator,trial,value,result,reference,reason</code></p>
        <form className="msa-form" onSubmit={event => {
          event.preventDefault()
          const attachment=new FormData(event.currentTarget).get('measurements')
          if (!(attachment instanceof File)) return
          run(async () => {
            const rows=await readMeasurements(attachment,active.methode==='kappa')
            await operations.import(active.id,revision,rows)
            setAnalysis(undefined)
          })
        }}><label>{l('Fichier de mesures','Measurements file')}<input name="measurements" type="file" accept=".csv,.xlsx" required /></label>
          <button disabled={busy}>{l('Valider et importer','Validate and import')}</button></form>
      </details>
      {next && <p role="status">{l('Collecte guidée','Guided collection')} · {next.part} · {next.operator} · {l('Essai','Trial')} {next.trial} · {plan.length} {l('restants','remaining')}</p>}
      <h3>{l('Collecte manuelle','Manual data collection')}</h3>
      {['biais','stabilite'].includes(active.methode) && <p>{l('Utilisez une seule pièce et un seul opérateur. Numérotez les mesures sans saut dans leur ordre de collecte. Pour le biais, renseignez la même référence numérique à chaque mesure.', 'Use one part and one operator. Number the observations consecutively in collection order. For bias, provide the same numeric reference for each observation.')}</p>}
      {active.methode === 'linearite' && <p>{l('Utilisez un seul opérateur, au moins trois niveaux de référence et au moins six observations.', 'Use one operator, at least three reference levels and at least six observations.')}</p>}
      <form className="msa-form" onSubmit={handleMeasure} key={active.id}>
        <label hidden={Boolean(next)}>{l('Pièce','Part')}<input name="part" maxLength={120} required={!next} /></label>
        <label hidden={Boolean(next)}>{l('UUID opérateur','Operator UUID')}<input name="operator" required={!next} /></label>
        <label hidden={Boolean(next)}>{l('Répétition','Trial')}<input name="trial" type="number" min={1} max={50} required={!next} /></label>
        {active.methode === 'kappa' ? <label>{l('Catégorie','Category')}<input name="result" required /></label>
          : <label>{l('Mesure originale','Original measurement')}<input name="value" type="number" required step="any" /></label>}
        <label>{l('Référence (facultative)','Reference (optional)')}<input name="reference" /></label>
        <label>{l('Motif de correction','Correction reason')}<input name="reason" maxLength={400} /></label>
        <button className="msa-primary" disabled={busy}>{l('Enregistrer la mesure','Save observation')}</button>
      </form>
      <button disabled={busy} type="button" onClick={() => run(async () => { setAnalysis(await operations.analyze(active.id)) })}>{l('Lancer le calcul serveur','Run server analysis')}</button>
      {Boolean(displayed) && <form className="msa-form" onSubmit={handleSubmit}>
        <label>{l('Décision proposée','Proposed decision')}<select name="decision"><option value="accepte">{l('Accepté','Accepted')}</option>
          <option value="conditionnel">{l('Conditionnel','Conditional')}</option><option value="refuse">{l('Refusé','Rejected')}</option></select></label>
        <label>{l('Restrictions','Restrictions')}<input name="restrictions" /></label>
        <label>{l('Échéance UTC','UTC expiration')}<input name="expiration" type="date" /></label>
        <label>{l('Référence du critère','Criteria reference')}<input name="reference" required /></label>
        <label>{l('Version du critère','Criteria version')}<input name="version" required /></label>
        <label>{l('Règle de décision','Decision rule')}<input name="rule" required /></label>
        <button className="msa-primary" disabled={busy}>{l('Soumettre','Submit')}</button>
      </form>}
    </>}
    {typeof displayed === 'object' && displayed !== null && 'result' in displayed && <StudyCharts data={chartData} en={en} />}
    {Boolean(displayed) && <details><summary>{l('Résultat du moteur','Engine output')}</summary><pre className="msa-table">{JSON.stringify(displayed,null,2)}</pre></details>}
    {active && <div className="msa-toolbar">
      <button type="button" disabled={busy} onClick={() => run(() => exportReport('xlsx',active,en,chartData))}>XLSX</button>
      <button type="button" disabled={busy} onClick={() => run(() => exportReport('pdf',active,en,chartData))}>PDF</button>
      {reviewer && state === 'verification' && <><button disabled={busy} type="button" onClick={() => run(() => operations.transition(active.id,revision,'verify'))}>{l('Vérifier','Verify')}</button>
        <button disabled={busy} type="button" onClick={() => run(() => operations.transition(active.id,revision,'approve'))}>{l('Approuver','Approve')}</button></>}
      {reviewer && state === 'approuve' && <button disabled={busy} type="button" onClick={() => run(() => operations.transition(active.id,revision,'publish'))}>{l('Publier','Publish')}</button>}
    </div>}
  </div>
}
