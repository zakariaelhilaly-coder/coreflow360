import { useMemo, useState, type ReactNode, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Activity, CalendarDays, ChartNoAxesCombined, FlaskConical, Gauge, GitBranch, Plus, Search, ShieldCheck } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { latestCalibration, simulate, type Gate, type GateInput, type Instrument, type NewInstrument, type Study } from './model'
import { PassportLabel, PassportScan } from './smart-scan'
import { exportReport } from './report'
import { StudyCharts } from './study-charts'
import './msa.css'

const tabs = { register: Gauge, studies: ChartNoAxesCombined, calendar: CalendarDays, gate: ShieldCheck, lab: FlaskConical, thread: GitBranch }
type Tab = keyof typeof tabs
type Demo = { revision: string; raw:unknown; components: { name: string; value: number }[]; ndc: number | null; study: number; tolerance: number }
export type CalibrationUpload = { instrument: string; file: File; from: string; until: string; decision: 'accepte' | 'refuse' }
type Props = {
  uploadCalibration?: (input: CalibrationUpload) => Promise<void>;
  instruments: Instrument[]; studies: Study[]; site: string; project?: string; demo?: Demo;
  now?: number; editor?: ReactNode; thread?: (instrument: Instrument) => ReactNode; qualify?: (input: GateInput) => Promise<Gate>;
  updateStatus?: (instrument: string, status: Instrument['statut_operationnel'], reason: string) => Promise<void>;
  create?: (input: NewInstrument) => Promise<void>; certificate?: (id: string) => Promise<void>;
}
const placeholders: Record<string, [string, string]> = {
  register: ['Registre', 'Register'], studies: ['Études MSA', 'MSA studies'],
  calendar: ['Échéances', 'Due dates'], gate: ['Smart Gate', 'Smart Gate'],
  lab: ['Simulation Lab', 'Simulation Lab'], thread: ['Digital Thread', 'Digital Thread'],
  disponible: ['Disponible', 'Available'], maintenance: ['Maintenance', 'Maintenance'],
  hors_service: ['Hors service', 'Out of service'], inconnu: ['Inconnu', 'Unknown'],
  accepte: ['Accepté', 'Accepted'], refuse: ['Refusé', 'Rejected'], expire: ['Expiré', 'Expired'],
  conditionnel: ['Conditionnel', 'Conditional'], non_applicable: ['Non applicable', 'Not applicable'],
  preuve_insuffisante: ['Preuve insuffisante', 'Insufficient evidence'], en_attente: ['En attente', 'Pending'],
  preuve_manquante: ['Étalonnage ou étude applicable manquante', 'Applicable calibration or study missing'],
  configuration_manquante: ['Configuration de qualification incomplète', 'Qualification configuration is incomplete'],
  justification_manquante: ['Justification manquante', 'Exemption evidence is missing'],
  instrument_indisponible: ['Instrument indisponible', 'Instrument unavailable'],
  date_echeance_atteinte: ['Une échéance est dépassée', 'A due date has passed'],
  preuves_valides: ['Les preuves applicables sont valides', 'Applicable evidence is valid'],
  decision_negative: ['Une décision est défavorable', 'A decision was unfavorable'],
  decision_manquante: ['Décision requise', 'Decision required'],
  verification_humaine_requise: ['Vérification humaine requise', 'Human verification required'],
  derogation_documentee: ['Dérogation documentée', 'Documented exemption'],
}

export function MetrologyCenter({ instruments, studies, site, project, demo, now: suppliedNow, editor, qualify, create, certificate, updateStatus, uploadCalibration, thread }: Props) {
  const [mountedAt] = useState(Date.now)
  const now = suppliedNow ?? mountedAt
  const { i18n } = useTranslation()
  const [en, setEn] = useState(false)
  const english = demo ? en : i18n.language?.startsWith('en')
  const l = (fr: string, other: string) => english ? other : fr
  const label = (key: string) => placeholders[key]?.[english ? 1 : 0] ?? key
  const date = (input?: string | null) => input ? new Intl.DateTimeFormat(english ? 'en' : 'fr', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(input)) : '—'
  const fmt = (input: number | null | undefined, digits = 2) => input == null ? '—' : new Intl.NumberFormat(english ? 'en' : 'fr', { maximumFractionDigits: digits }).format(input)
  const [tab, setTab] = useState<Tab>('register')
  const [selected, setSelected] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [adding, setAdding] = useState(false)
  const [failure, setFailure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [gate, setGate] = useState<Gate>()
  const base = [0.008, 0.012, 0.06, 0.2]
  const [factors, setFactors] = useState(base)
  const origin = simulate(0.008, 0.012, 0.06, 0.2)
  const simulated = simulate(factors[0], factors[1], factors[2], factors[3])
  const equipment = instruments.find(item => item.id === selected) ?? instruments[0]
  const matches = instruments.filter(item => (!status || status === item.statut_operationnel)
    && [item.code, item.type, item.fabricant].some(term => term?.toLowerCase().includes(query.trim().toLowerCase())))
  const deadlines = useMemo(() => instruments.flatMap(item => {
    const calibration = latestCalibration(item, now)
    return calibration ? [{ item, calibration, left: Math.ceil((Date.parse(calibration.echeance) - now) / 86400000) }] : []
  }).sort((a,b) => a.left - b.left), [instruments, now])
  const calibration = equipment && latestCalibration(equipment, now)
  const associated = studies.filter(study => study.instrument_id === equipment?.id)
  const alertCount = deadlines.filter(entry => entry.left <= 30 || entry.calibration.decision === 'refuse').length

  async function operation(run: () => Promise<void>) {
    setBusy(true)
    setFailure(false)
    try { await run() } catch { setFailure(true) } finally { setBusy(false) }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!create) return
    const form = new FormData(event.currentTarget)
    const read = (key: string) => String(form.get(key) ?? '').trim()
    const number = (key: string) => read(key) ? Number(read(key)) : null
    void operation(async () => {
      await create({ code: read('code'), type: read('type'), maker: read('maker'), unit: read('unit'),
        resolution: number('resolution'), min: number('min'), max: number('max') })
      setAdding(false)
    })
  }

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!qualify || !equipment) return
    const form = new FormData(event.currentTarget)
    setGate(undefined)
    void operation(async () => {
      const day = String(form.get('date') ?? '')
      setGate(await qualify({ instrument: equipment.id, revision: String(form.get('revision')),
        method: String(form.get('method')).trim(), domain: String(form.get('domain')).trim(),
        date: day ? new Date(day).toISOString() : new Date(now).toISOString() }))
    })
  }

  const stats = [
    [l('Instruments', 'Instruments'), instruments.length],
    [l('Disponibles', 'Available'), instruments.filter(item => item.statut_operationnel === 'disponible').length],
    [l('Alertes étalonnage', 'Calibration alerts'), alertCount],
    [l('Études du projet', 'Project studies'), studies.length],
  ] as const

  return <section className="msa">
    <header className="msa-hero">
      <div><div className="msa-context"><Activity size={16} /> Q-NEXUS / MSA <span>{site}{project ? ' · ' + project : ''}</span></div>
        <h1>{l('Centre de métrologie', 'Metrology Center')}</h1>
        <p>{l('Instruments, études et preuves de qualification.', 'Instruments, studies and qualification evidence.')}</p></div>
      {demo && <button type="button" onClick={() => setEn(!en)}>{english ? 'Français' : 'English'}</button>}
    </header>
    {demo && <p className="msa-demo">{l('Démonstration locale · Cas fictif · Résultats Python précalculés', 'Local demo · Fictitious case · Precomputed Python results')}</p>}
    <div className="msa-kpis">{stats.map(([title,value]) => <div key={title}><span>{title}</span><strong>{value}</strong></div>)}</div>
    <nav aria-label="MSA" className="msa-tabs">{Object.entries(tabs).map(([id, Icon]) => <button type="button"
      key={id} aria-pressed={id === tab} onClick={() => { setTab(id as Tab); setFailure(false) }}><Icon size={16} />{label(id)}</button>)}</nav>
    {failure && <p role="alert" className="msa-demo">{l('Opération indisponible ou données invalides.', 'Operation unavailable or invalid data.')}</p>}
    {tab === 'register' && <div className="msa-split">
      <article className="msa-panel"><div className="msa-heading"><h2>{l('Registre des instruments', 'Instrument register')}</h2>
        {create && <button className="msa-primary" type="button" onClick={() => setAdding(!adding)}><Plus size={16} />{l('Instrument', 'Instrument')}</button>}</div>
        {adding && <form className="msa-form" onSubmit={add}>
          <label>{l('Code', 'Code')}<input name="code" required maxLength={80} /></label>
          <label>{l('Type', 'Type')}<input name="type" required maxLength={100} /></label>
          <label>{l('Fabricant', 'Manufacturer')}<input name="maker" maxLength={120} /></label>
          <label>{l('Unité', 'Unit')}<input name="unit" maxLength={30} /></label>
          <label>{l('Résolution', 'Resolution')}<input name="resolution" type="number" step="any" /></label>
          <label>{l('Plage basse', 'Range minimum')}<input name="min" type="number" step="any" /></label>
          <label>{l('Plage haute', 'Range maximum')}<input name="max" type="number" step="any" /></label>
          <button className="msa-primary" disabled={busy}>{l('Enregistrer', 'Save')}</button>
        </form>}
        <div className="msa-toolbar">
          <label className="msa-search"><Search size={17} /><input aria-label={l('Rechercher un instrument', 'Search instruments')} placeholder={l('Code, type, fabricant…', 'Code, type, maker…')} value={query} onChange={e => setQuery(e.target.value)} /></label>
          <PassportScan en={english} found={id => {
            if (!instruments.some(item => item.id === id)) return false
            setSelected(id); setQuery(''); setStatus(''); setGate(undefined); return true
          }} />
          <select aria-label={l('Filtrer par statut', 'Filter by status')} value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">{l('Tous les statuts', 'All statuses')}</option>
            {['disponible','maintenance','hors_service','inconnu'].map(key => <option key={key} value={key}>{label(key)}</option>)}
          </select>
        </div>
        <div className="msa-list">{matches.map(item => <button key={item.id} type="button" aria-pressed={equipment?.id === item.id}
          onClick={() => { setSelected(item.id); setGate(undefined) }}><span><strong>{item.code}</strong><small>{item.type} {item.fabricant && '· ' + item.fabricant}</small></span>
          <span className={`msa-status msa-status-${item.statut_operationnel}`}>{label(item.statut_operationnel)}</span></button>)}
          {!matches.length && <p>{l('Aucun instrument correspondant.', 'No matching instruments.')}</p>}</div>
      </article>
      <article className="msa-panel"><h2>{l('Passeport instrument', 'Instrument passport')}</h2>
        {equipment && <><h3>{equipment.code}</h3><p>{equipment.type} {equipment.fabricant && '· ' + equipment.fabricant}</p>
          <dl><dt>{l('Résolution', 'Resolution')}</dt><dd>{fmt(equipment.resolution, 12)} {equipment.unite}</dd>
            <dt>{l('Plage', 'Range')}</dt><dd>{fmt(equipment.plage_min, 12)} → {fmt(equipment.plage_max, 12)} {equipment.unite}</dd>
            <dt>{l('Étalonnage actuel', 'Current calibration')}</dt><dd>{calibration ? label(calibration.decision) : '—'}</dd>
            <dt>{l('Prochaine échéance', 'Next due date')}</dt><dd>{date(calibration?.echeance)}</dd></dl>
          {updateStatus && <details key={equipment.id}><summary>{l('Modifier la disponibilité','Change availability')}</summary>
            <form className="msa-form" onSubmit={event => {
              event.preventDefault()
              const fields=new FormData(event.currentTarget)
              void operation(() => updateStatus(equipment.id, String(fields.get('status')) as Instrument['statut_operationnel'], String(fields.get('reason'))))
            }}>
              <label>{l('Statut physique','Physical status')}<select name="status" defaultValue={equipment.statut_operationnel}>
                {['inconnu','disponible','maintenance','hors_service'].map(key => <option key={key} value={key}>{label(key)}</option>)}
              </select></label>
              <label>{l('Motif','Reason')}<input name="reason" required maxLength={400}/></label>
              <button className="msa-primary" disabled={busy}>{l('Appliquer','Apply')}</button>
            </form>
          </details>}
          {associated.length>0 && <details><summary>{l('Études et restrictions','Studies and restrictions')}</summary>
            <ul>{associated.map(study=><li key={study.id}>
              {study.methode} · {label(study.decision)} · {date(study.echeance)}
              <small> · {l('Révision','Revision')} {study.revision_caracteristique_id}</small>
              {study.restrictions && <p>{study.restrictions}</p>}
            </li>)}</ul>
          </details>}
          <PassportLabel id={equipment.id} code={equipment.code} en={english} />
          {uploadCalibration && <details key={equipment.id + ':certificate'}>
            <summary>{l('Enregistrer un étalonnage', 'Record calibration')}</summary>
            <form className="msa-form" onSubmit={event => {
              event.preventDefault()
              const form = event.currentTarget
              const fields = new FormData(form)
              const file = fields.get('certificate')
              if (!(file instanceof File)) return
              void operation(async () => {
                await uploadCalibration({ instrument:equipment.id,file,
                  from:String(fields.get('from')),until:String(fields.get('until')),
                  decision:fields.get('decision') === 'refuse' ? 'refuse' : 'accepte' })
                form.reset()
              })
            }}>
              <label>{l('Date d’effet', 'Effective date')}<input name="from" required type="datetime-local" /></label>
              <label>{l('Échéance', 'Expiry date')}<input name="until" required type="datetime-local" /></label>
              <label>{l('Décision', 'Decision')}<select name="decision"><option value="accepte">{label('accepte')}</option><option value="refuse">{label('refuse')}</option></select></label>
              <label>{l('Certificat PDF privé (10 Mo maximum)', 'Private PDF certificate (10 MB maximum)')}
                <input name="certificate" required type="file" accept="application/pdf,.pdf" /></label>
              <button type="submit" className="msa-primary" disabled={busy}>{l('Enregistrer', 'Save')}</button>
            </form>
          </details>}
          <h3>{l('Historique', 'History')}</h3>
          {!equipment.etalonnage.length && <p>{l('Aucun étalonnage enregistré.', 'No recorded calibration.')}</p>}
          {equipment.etalonnage.map(item => <p key={item.id}>{date(item.date_effet)} → {date(item.echeance)} · {label(item.decision)}
            {certificate && <button type="button" onClick={() => void operation(() => certificate(item.id))}>{l('Certificat privé', 'Private certificate')}</button>}</p>)}
          <button className="msa-primary" type="button" onClick={() => setTab('gate')}>{l('Vérifier l’aptitude', 'Check qualification')}</button>
        </>}
      </article>
    </div>}
    {tab === 'calendar' && <article className="msa-panel"><h2>{l('Calendrier métrologique', 'Calibration calendar')}</h2>
      <div className="msa-list">{deadlines.map(entry => <button type="button" key={entry.item.id} onClick={() => {
        setSelected(entry.item.id); setGate(undefined); setTab('register')
      }}><strong>{entry.item.code}</strong><span>{date(entry.calibration.echeance)} <span className={entry.left <= 30 ? 'msa-alert' : ''}>{l('J', 'D')}{entry.left > 0 ? '+' : ''}{entry.left}</span></span></button>)}</div>
      {!deadlines.length && <p>{l('Aucune échéance connue.', 'No known due dates.')}</p>}
    </article>}
    {tab === 'studies' && <article className="msa-panel"><h2>{l('Études MSA', 'MSA studies')}</h2>
      <div className="msa-table"><table><thead><tr>{[l('Instrument','Instrument'),l('Méthode','Method'),l('Décision','Decision'),'% R&R','ndc',l('Échéance','Due date')].map(title => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{studies.map(study => <tr key={study.id}><td>{instruments.find(item => item.id === study.instrument_id)?.code ?? '—'}</td><td>{study.methode}</td><td>{label(study.decision)}</td>
          <td>{fmt(study.pourcentage_rr)}</td><td>{fmt(study.ndc)}</td><td>{date(study.echeance)}</td></tr>)}</tbody></table></div>
      {editor}
      {!studies.length && <p>{l('Aucune étude visible dans le périmètre courant.', 'No visible studies in the current scope.')}</p>}
      {demo && <><div className="msa-toolbar">{studies[0] && (['xlsx','pdf'] as const).map(format => <button key={format} disabled={busy} type="button" onClick={() => void operation(() => exportReport(format,studies[0],english,demo.raw))}>{format.toUpperCase()}</button>)}</div><h3>{l('ANOVA · Composantes de variation', 'ANOVA · Variance components')}</h3>
        <div className="msa-chart"><ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 230 }}>
          <BarChart data={demo.components}><CartesianGrid vertical={false} stroke="#e4ecea" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="value" fill="#4F7EA1" /></BarChart>
        </ResponsiveContainer></div>
        <p>{l('Variation d’étude', 'Study variation')} {fmt(demo.study)} % · {l('Tolérance', 'Tolerance')} {fmt(demo.tolerance)} % · ndc {fmt(demo.ndc)}</p>
        <StudyCharts data={demo.raw} en={english} /></>}
    </article>}
    {tab === 'gate' && <article className="msa-panel"><h2>Smart Gate</h2>
      {qualify && equipment ? <form className="msa-form" onSubmit={check} onChange={() => setGate(undefined)}>
        <label>{l('Instrument', 'Instrument')}<select value={equipment.id} onChange={e => { setSelected(e.target.value); setGate(undefined) }}>
          {instruments.map(item => <option key={item.id} value={item.id}>{item.code}</option>)}</select></label>
        <label>{l('Révision exacte', 'Exact revision')}<input name="revision" defaultValue={demo?.revision} required list="msa-revisions" />
          <datalist id="msa-revisions">{[...new Set(studies.map(item => item.revision_caracteristique_id))].map(id => <option key={id} value={id} />)}</datalist></label>
        <label>{l('Méthode de mesure', 'Measurement method')}<input name="method" defaultValue={demo ? 'contact' : ''} required /></label>
        <label>{l('Domaine de validité', 'Validity domain')}<input name="domain" defaultValue={demo ? 'diamètre-alésage' : ''} required /></label>
        <label>{l('Date UTC (facultative)', 'UTC date (optional)')}<input name="date" type="date" /></label>
        <button className="msa-primary" disabled={busy}>{l('Évaluer', 'Evaluate')}</button>
      </form> : <p>{l('Sélectionnez un projet et un instrument.', 'Select a project and instrument.')}</p>}
      {gate && <div className="msa-gate" role="status"><strong>{label(gate.status)}</strong><p>{label(gate.reason)}</p>
        <p>{l('Étalonnage', 'Calibration')} {gate.calibration ?? '—'} · {l('Étude', 'Study')} {gate.study ?? '—'}</p>
        {gate.restrictions && <p>{gate.restrictions}</p>}</div>}
    </article>}
    {tab === 'lab' && <article className="msa-panel"><h2>Simulation Lab</h2>
      <p className="msa-demo">{l('Simulation isolée · aucune décision ni modification officielle', 'Isolated simulation · no official decision or change')}</p>
      <div className="msa-form">{[[l('Répétabilité','Repeatability'),0.08],[l('Reproductibilité','Reproducibility'),0.08],[l('Variation pièce','Part variation'),0.2],[l('Tolérance','Tolerance'),0.4]].map(([name,max], index) =>
        <label key={name}>{name} · {factors[index]}<input type="range" min={0} max={max} step={0.001} value={factors[index]} onChange={e => setFactors(factors.map((value,i) => i === index ? Number(e.target.value) : value))} /></label>)}
        <button type="button" onClick={() => setFactors(base)}>{l('Réinitialiser les paramètres','Reset parameters')}</button></div>
      <div className="msa-table"><table><thead><tr><th>{l('Indicateur','Metric')}</th><th>{l('Initial','Baseline')}</th><th>{l('Simulé','Simulated')}</th></tr></thead>
        <tbody>{[['Gage R&R','gage'],[l('% variation d’étude','% study variation'),'study'],[l('% tolérance','% tolerance'),'tolerance'],['ndc','ndc']].map(([name,key]) =>
          <tr key={key}><th scope="row">{name}</th><td>{fmt(origin[key as keyof typeof origin], key === 'gage' ? 6 : 2)}</td><td>{fmt(simulated[key as keyof typeof simulated], key === 'gage' ? 6 : 2)}</td></tr>)}</tbody></table></div>
      <h3>{l('Sensibilité à une réduction de 10 %','Sensitivity to a 10% reduction')}</h3>
      <p>{l('Chaque scénario réduit une composante à la fois, à partir des paramètres simulés.', 'Each scenario reduces one component at a time using the simulated settings.')}</p>
      <div className="msa-chart"><ResponsiveContainer initialDimension={{ width:550,height:240 }}>
        <BarChart data={[
          {name:l('Simulé','Simulated'),value:simulated.study},
          {name:l('Répétabilité −10 %','Repeatability −10%'),value:simulate(factors[0]*.9,factors[1],factors[2],factors[3]).study},
          {name:l('Reproductibilité −10 %','Reproducibility −10%'),value:simulate(factors[0],factors[1]*.9,factors[2],factors[3]).study},
        ]}><CartesianGrid vertical={false}/><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" name="% R&R" fill="#4F7EA1"/></BarChart>
      </ResponsiveContainer></div>
    </article>}
    {tab === 'thread' && <article className="msa-panel"><h2>Digital Thread</h2>
      {equipment && <ol className="msa-thread"><li>{equipment.code}</li><li>{l('Étalonnage','Calibration')} · {date(calibration?.date_effet)}</li>
        {associated.map(study => <li key={study.id}>{study.methode} → {l('Révision','Revision')} {study.revision_caracteristique_id}</li>)}
      </ol>}
      {equipment && thread?.(equipment)}
    </article>}
  </section>
}
