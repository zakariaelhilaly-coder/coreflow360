import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { AccessContext } from '@/services/permissions/access'
import { can } from '@/services/permissions/access'
import { ConfigurationForm } from './configuration-form.tsx'
import { allRules, ruleExplanation } from './evaluate.ts'
import { CauseGraph } from './cause-graph.tsx'
import { capability, histogram, normality, mean } from '../../../packages/spc-engine/index.ts'
import { ControlChart } from './control-chart.tsx'
import './spc.css'

const band = z.object({ lower: z.number(), upper: z.number(), center: z.number() })
const point = z.object({ value: z.number(), limits: band, spread: z.number().optional(), spreadLimits: band.optional() })
const result = z.object({ status: z.string(), reason: z.string().optional(), point: point.optional(),
  sample: z.union([z.array(z.number()), z.object({ count: z.number(), size: z.number() })]).optional(),
  outOfSpec: z.array(z.number()).optional(), signals: z.array(z.object({ rule: z.string(), series: z.string() })).optional() })
const data = z.object({
  events: z.array(z.object({ id:z.number(), group:z.uuid(), date:z.string(), type:z.string(), note:z.string(),
    reading:z.number().nullable(), value:z.number().nullable() })),
  configurable: z.array(z.object({ id:z.uuid(), label:z.string(), station:z.uuid(), operation:z.uuid(), plan:z.uuid(), size:z.number(), type:z.string() })),
  alerts: z.array(z.object({ id: z.uuid(), group: z.uuid(), code: z.string(), state: z.string(), date: z.string(),
    plan: z.string(), reaction: z.string().nullable() })),
  causes: z.array(z.object({ id: z.uuid(), priority: z.string(), mode: z.string(), cause: z.string(),
    control: z.string(), type: z.string(), reaction: z.string(), actions: z.number() })),
  configs: z.array(z.object({ id: z.uuid(), revision: z.string(), chart: z.string(), date: z.string(),
    reference: z.string(), sigma: z.number().nullable(), lower: z.number().nullable(), upper: z.number().nullable(), unit: z.string().nullable(), active: z.boolean(), size: z.number() })),
  groups: z.array(z.object({ id: z.uuid(), date: z.string(), result: result.nullable() })),
  lines: z.array(z.object({ id: z.uuid(), method: z.string(), reaction: z.string(), instrument: z.uuid(),
    label: z.string(), frequency: z.string() })),
  orders: z.array(z.object({ id: z.uuid(), code: z.string(), lot: z.string() })),
})
type Data = z.infer<typeof data>
type Pending = { syncId: string; configurationId: string; lineId: string; orderId: string; instrumentId: string;
  measuredAt: string; unit: string | null; sample: number[] | { count: number; size: number } }

export function SpcWorkspace({ context }: { context: AccessContext }) {
  const { i18n } = useTranslation()
  const t = (fr: string, en: string) => i18n.resolvedLanguage === 'en' ? en : fr
  const [configurationId, setConfiguration] = useState('')
  const [lineId, setLine] = useState('')
  const [orderId, setOrder] = useState('')
  const [input, setInput] = useState('')
  const [state, setState] = useState<Data>()
  const [resultState, setResult] = useState<z.infer<typeof result>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [eventType, setEventType] = useState('lot')
  const [note, setNote] = useState('')
  const [reading, setReading] = useState('1')
  const [corrected, setCorrected] = useState('')
  const [identified, setIdentified] = useState(false)
  const [cursor, setCursor] = useState<number | null>(null)
  const [reaction, setReaction] = useState('')
  const [hypothesis, setHypothesis] = useState(0)
  const [live, setLive] = useState(false)
  const [pending, setPending] = useState<Pending>()
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    if (!supabase || !context.projet_id) return
    const client: SupabaseClient = supabase as unknown as SupabaseClient
    let active = true
    const reload = async () => {
      const response = await client.rpc('spc_atelier', { p_projet: context.projet_id, p_configuration: configurationId || null })
      if (!active) return
      const loaded = data.safeParse(response.data)
      if (response.error || !loaded.success) {
        setState(undefined)
        setError('unavailable')
      } else {
        setState(loaded.data)
        setError(current => current === 'unavailable' ? '' : current)
        if (!configurationId) setConfiguration(loaded.data.configs.find(item => item.active)?.id ?? '')
      }
    }
    void reload()
    const timer = window.setInterval(() => void reload(), 15000)
    const channel = configurationId ? client.channel('spc:' + configurationId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sous_groupe', filter: 'configuration_id=eq.' + configurationId }, () => void reload())
      .subscribe(status => {
        if (!active) return
        setLive(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') void reload()
      }) : null
    return () => {
      active = false
      window.clearInterval(timer)
      if (channel) void client.removeChannel(channel)
    }
  }, [configurationId, context.projet_id, refresh])
  const config = state?.configs.find(row => row.id === configurationId)
  const line = state?.lines.find(row => row.id === lineId)
  const variable = !!config && (config.chart.startsWith('Xbar-') || config.chart === 'I-MR')
  const groups = state?.groups ?? []
  const displayed = groups.slice(0, cursor ?? groups.length)
  const values = displayed.flatMap(group => Array.isArray(group.result?.sample) ? group.result.sample : [])
  const indices = config && values.length > 1 ? capability(values, config.sigma ?? undefined,
    { lower: config.lower ?? undefined, upper: config.upper ?? undefined }) : null
  const distribution = histogram(values, 8)
  const gaussian = normality(values)
  const firstAlert = groups.findIndex(group => state?.alerts.some(alert => alert.group === group.id))
  const hypothesisRow = state?.causes[hypothesis]
  const plotted = displayed.map((group, i) => ({
    index: i + 1, primary: group.result?.point?.value, lower: group.result?.point?.limits.lower,
    upper: group.result?.point?.limits.upper, center: group.result?.point?.limits.center,
    dispersion: group.result?.point?.spread, dLower: group.result?.point?.spreadLimits?.lower,
    dUpper: group.result?.point?.spreadLimits?.upper, dCenter: group.result?.point?.spreadLimits?.center,
  }))
  const pendingFields = input.trim().split(/[;\s]+/).filter(Boolean).map(item => Number(item.replace(',', '.')))
  const validFields = !!config && pendingFields.every(Number.isFinite) &&
    (variable ? pendingFields.length === config.size : pendingFields.length === 2 && pendingFields.every(Number.isSafeInteger)
      && pendingFields[0] >= 0 && pendingFields[1] > 0
      && (!['p','np'].includes(config.chart) || pendingFields[0] <= pendingFields[1])
      && (!['np','c'].includes(config.chart) || pendingFields[1] === config.size))
  const provisional = validFields ? (variable ? mean(pendingFields)
    : config.chart === 'np' || config.chart === 'c' ? pendingFields[0] : pendingFields[0]/pendingFields[1]) : null
  async function submit() {
    if (!supabase || !config || !line || !orderId || busy || (!pending && !identified)) return
    setError('')
    if (!pending && !validFields) {
      setError('invalid')
      return
    }
    const payload: Pending = pending ?? {
      syncId: crypto.randomUUID(), configurationId, lineId, orderId, instrumentId: line.instrument,
      measuredAt: new Date().toISOString(), unit: config.unit,
      sample: variable ? pendingFields : { count: pendingFields[0], size: pendingFields[1] },
    }
    setPending(payload)
    setBusy(true)
    try {
      const response = await supabase.functions.invoke('confirmer-spc', { body: payload })
      const confirmed = result.safeParse(response.data)
      if (response.error || !confirmed.success) {
        if (response.error?.context instanceof Response && [400, 403, 409, 422].includes(response.error.context.status)) {
          setPending(undefined)
          setError('invalid')
        } else {
          setError('retry')
        }
        return
      }
      setPending(undefined)
      setResult(confirmed.data)
      if (confirmed.data.status === 'confirmed') {
        setInput('')
        setRefresh(value => value + 1)
      }
    } finally {
      setBusy(false)
    }
  }
  async function updateAlert(id: string, action: string) {
    if (!supabase) return
    const client = supabase as unknown as SupabaseClient
    const response = await client.rpc('spc_reaction', { p_alerte: id, p_etape: action, p_texte: reaction || null })
    if (response.error) setError('invalid')
    else {
      setReaction('')
      setRefresh(value => value + 1)
    }
  }
  async function addEvent() {
    const group = displayed.at(-1)
    if (!supabase || !group || !note.trim()) return
    const client = supabase as unknown as SupabaseClient
    const response = await client.rpc('spc_evenement', {
      p_groupe:group.id, p_type:eventType, p_note:note,
      p_numero:eventType === 'correction' ? Number(reading) : null,
      p_valeur:eventType === 'correction' ? Number(corrected.replace(',', '.')) : null,
    })
    if (response.error) setError('invalid')
    else {
      setNote('')
      setCorrected('')
      setRefresh(value => value + 1)
    }
  }
  async function loadFile(file?: File) {
    if (!file || pending) return
    setError('')
    try {
      if (file.size > 1024 * 1024) throw new Error()
      if (file.name.toLowerCase().endsWith('.xlsx')) {
        const { Workbook } = await import('exceljs')
        const workbook = new Workbook()
        await workbook.xlsx.load(await file.arrayBuffer())
        const rows: number[] = []
        workbook.worksheets[0]?.eachRow(row => row.eachCell(cell => {
          if (typeof cell.value !== 'number') throw new Error()
          rows.push(cell.value)
        }))
        setInput(rows.join('; '))
      } else {
        const rows = (await file.text()).trim()
        if (!/^[\d.,;\s+eE-]+$/.test(rows)) throw new Error()
        setInput(rows)
      }
    } catch {
      setError('invalid')
    }
  }
  if (!context.projet_id) return <p>{t('Sélectionnez un projet.', 'Select a project.')}</p>
  return <section className="spc-shell">
    <div className="spc-hero"><div><h1>Live Control Room</h1><p>{context.projet}</p></div>
      <span className="spc-feed">{live ? t('Flux temps réel connecté', 'Realtime connected') : t('Actualisation périodique', 'Periodic refresh')}</span></div>
    {error && <p role="alert">{error === 'retry' ? t('Confirmation indisponible. Réessayez avec le même identifiant.', 'Confirmation unavailable. Retry with the same identifier.')
      : error === 'invalid' ? t('Saisie ou contexte refusé.', 'Input or context refused.') : t('Données SPC indisponibles.', 'SPC data unavailable.')}</p>}
    {state && !state.configs.length && <p>{t('Aucune configuration SPC dans ce projet.', 'No SPC configuration in this project.')}</p>}
    <div className="spc-grid">
      <section className="spc-panel"><h2>{t('Suivi SPC', 'SPC monitoring')}</h2>
        <label>{t('Configuration historique', 'Historical configuration')}<select value={configurationId} disabled={!!pending} onChange={e => {
          setLive(false); setConfiguration(e.target.value); setLine(''); setResult(undefined); setCursor(null); setHypothesis(0)
          setState(current => current && ({ ...current, groups: [], lines: [] }))
        }}><option value="">—</option>{state?.configs.map(item =>
          <option key={item.id} value={item.id}>{item.revision} · {item.chart} · {new Date(item.date).toLocaleDateString()}</option>)}</select></label>
        {config && <p>{config.reference} · {t('Effectif nominal', 'Nominal size')} {config.size}</p>}
        <ControlChart data={plotted} label={t('Carte principale', 'Primary chart')} />
        {variable && <ControlChart data={plotted} secondary label={t('Carte de dispersion', 'Dispersion chart')} />}
      </section>
      <section className="spc-panel"><h2>Smart Detection</h2>
        <p>{t('Les signaux statistiques et les mesures hors spécification sont comptés séparément.',
          'Statistical signals and out-of-spec readings are counted separately.')}</p>
        <p>{t('Hors spécification', 'Out of spec')} · {displayed.reduce((sum, group) => sum + (group.result?.outOfSpec?.length ?? 0), 0)}</p>
        <ul className="spc-signals">{state?.alerts.filter(alert => displayed.some(group => group.id === alert.group)).slice(0, 8).map(alert => {
          const rule = allRules.find(item => alert.code.endsWith(':' + item))
          return <li key={alert.id}><strong>{alert.code} · {alert.state}</strong><span>{new Date(alert.date).toLocaleString()}</span>
            {rule && <span>{ruleExplanation[rule][i18n.resolvedLanguage === 'en' ? 1 : 0]} · {config?.reference}</span>}
            <span>{alert.plan}</span>{alert.reaction && <span>{alert.reaction}</span>}
            {can(context,'reaction','C') && alert.state === 'ouverte' && <button onClick={() => void updateAlert(alert.id,'accuser')}>{t('Accuser réception','Acknowledge')}</button>}
            {can(context,'reaction','C') && alert.state === 'accusee' && <form onSubmit={event => { event.preventDefault(); void updateAlert(alert.id,'reagir') }}>
              <label>{t('Réaction','Reaction')}<input required value={reaction} onChange={event => setReaction(event.target.value)} /></label>
              <button>{t('Tracer la réaction','Record reaction')}</button></form>}
            {can(context,'reaction','V') && alert.state === 'reaction_saisie' && <button onClick={() => void updateAlert(alert.id,'valider')}>{t('Valider et clôturer','Validate and close')}</button>}
          </li>
        })}</ul>
      </section>
      {state && can(context,'spc','U') && <ConfigurationForm lines={state.configurable} en={i18n.resolvedLanguage === 'en'} submit={async activation => {
        const response = await supabase?.functions.invoke('confirmer-spc',{ body: activation })
        const activated = z.object({ configurationId:z.uuid() }).safeParse(response?.data)
        if (response?.error || !activated.success) throw new Error('activation_refused')
        setCursor(null)
        setConfiguration(activated.data.configurationId)
        setRefresh(value => value+1)
      }} />}
      {config?.active && can(context, 'spc', 'C') && <section className="spc-panel">
        <h2>{t('Saisie atelier', 'Shop floor entry')}</h2>
        <form onSubmit={event => { event.preventDefault(); void submit() }}>
          <fieldset disabled={!!pending || busy}>
            <label>{t('Contrôle du plan', 'Control plan entry')}<select required value={lineId} onChange={e => { setLine(e.target.value); setIdentified(false) }}>
              <option value="">—</option>{state?.lines.map(item => <option value={item.id} key={item.id}>{item.method} · {item.label}</option>)}</select></label>
            <label>{t('Ordre de fabrication', 'Work order')}<select required value={orderId} onChange={e => setOrder(e.target.value)}>
              <option value="">—</option>{state?.orders.map(item => <option key={item.id} value={item.id}>{item.code} · {item.lot}</option>)}</select></label>
            {line && <><p>{line.frequency} · {line.reaction}</p>
              <label className="spc-check"><input type="checkbox" required checked={identified} onChange={e => setIdentified(e.target.checked)} />
                {t('Instrument utilisé','Instrument used')} · {line.label}</label></>}
            <label>{variable ? t('Valeurs séparées par ;', 'Semicolon-separated values') + ' (' + (config.unit ?? '—') + ')' : t('Compteur ; effectif', 'Count ; size')}
              <input value={input} required onChange={e => setInput(e.target.value)} /></label>
            <label>{t('Importer un sous-groupe CSV ou Excel', 'Import one CSV or Excel subgroup')}<input type="file" accept=".csv,.xlsx" onChange={e => void loadFile(e.target.files?.[0])} /></label>
          </fieldset>
          {provisional !== null && <p role="status">{t('Point provisoire, qualification à confirmer','Provisional point, qualification pending')} · {provisional.toFixed(5)}</p>}
          <button disabled={busy}>{pending ? t('Réessayer', 'Retry') : t('Confirmer avec Smart Gate', 'Confirm via Smart Gate')}</button>
        </form>
        {resultState && <p role="status">{resultState.status === 'confirmed'
          ? t('Confirmé', 'Confirmed') + ' · ' + (resultState.signals?.length ?? 0) + ' SPC · ' + (resultState.outOfSpec?.length ?? 0) + ' ' + t('hors spécification', 'out of spec')
          : t('Refusé', 'Refused') + ' · ' + resultState.reason}</p>}
      </section>}
      {config && <section className="spc-panel"><h2>Process Replay</h2>
        <p>{t('Configuration', 'Configuration')} · {new Date(config.date).toLocaleString()}</p>
        {groups.length > 0 && <label>{t('Sous-groupe affiché','Displayed subgroup')} · {displayed.length}/{groups.length}
          <input type="range" min={1} max={groups.length} value={displayed.length} onChange={event => setCursor(Number(event.target.value))} /></label>}
        <div className="spc-actions"><button onClick={() => setCursor(null)}>{t('Retour au direct','Return live')}</button>
          {firstAlert >= 0 && <button onClick={() => setCursor(firstAlert + 1)}>{t('Premier signal visible','First visible signal')}</button>}</div>
        <ol className="spc-events" start={Math.max(1,displayed.length - 4)}>{displayed.slice(-5).map(group =>
          <li key={group.id}>{new Date(group.date).toLocaleString()} · {group.result?.point?.value ?? '—'}
            {state?.events.filter(event => event.group === group.id).map(event => <div key={event.id}>
              {new Date(event.date).toLocaleString()} · {event.type} · {event.note}
              {event.reading !== null && <span> · #{event.reading} → {event.value}</span>}
            </div>)}</li>)}</ol>
        {displayed.length > 0 && can(context,'spc','C') && <details><summary>{t('Annoter ou corriger le sous-groupe affiché','Annotate or correct the displayed subgroup')}</summary>
          <form onSubmit={event => { event.preventDefault(); void addEvent() }}>
            <label>{t('Événement','Event')}<select value={eventType} onChange={event => setEventType(event.target.value)}>
              <option value="lot">{t('Lot','Batch')}</option><option value="outil">{t('Outil','Tool')}</option><option value="reglage">{t('Réglage','Setup')}</option>
              {variable && can(context,'spc','U') && <option value="correction">{t('Correction motivée','Correction with reason')}</option>}
            </select></label>
            {eventType === 'correction' && <>
              <label>{t('Numéro de mesure','Measurement number')}<input type="number" min={1} max={config.size} required value={reading} onChange={e => setReading(e.target.value)} /></label>
              <label>{t('Valeur corrigée','Corrected reading')}<input required inputMode="decimal" value={corrected} onChange={e => setCorrected(e.target.value)} /></label>
            </>}
            <label>{t('Note ou motif','Note or reason')}<input required maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /></label>
            <button>{t('Consigner','Record')}</button>
          </form>
        </details>}
      </section>}
      {hypothesisRow && <section className="spc-panel"><h2>Root Cause Explorer</h2>
        <p>{t('Hypothèses issues des contrôles PFMEA reliés au plan, classées par priorité AP.', 'Hypotheses from PFMEA controls linked to the plan, ordered by AP priority.')}</p>
        <label>{t('Hypothèse','Hypothesis')}<select value={hypothesis} onChange={event => setHypothesis(Number(event.target.value))}>
          {state?.causes.map((cause,index) => <option value={index} key={cause.id}>AP {cause.priority} · {cause.mode}</option>)}</select></label>
        <CauseGraph nodes={[hypothesisRow.control,hypothesisRow.mode,hypothesisRow.cause,hypothesisRow.reaction]
          .map((label,index) => ({ id: String(index), position: { x: index * 190,y: 0 }, data: { label } }))}
          edges={[1,2,3].map(index => ({ id: String(index), source: String(index === 3 ? 0 : index-1), target: String(index) }))} />
        <p>{hypothesisRow.type} · {hypothesisRow.actions} {t('action(s) PFMEA','PFMEA action(s)')}</p>
      </section>}
      {indices && <section className="spc-panel"><h2>{t('Capabilité et distribution','Capability and distribution')}</h2>
        <p>{Object.entries(indices).map(([name,value]) => name + ' ' + (value?.toFixed(2) ?? '—')).join(' · ')}</p>
        <p>Jarque–Bera · {gaussian ? 'p = ' + gaussian.pValue.toFixed(4) : '—'}</p>
        <ul>{distribution.map(bin => <li key={bin.lower}>{bin.lower.toFixed(3)}–{bin.upper.toFixed(3)} <meter min={0} max={values.length} value={bin.count} /> {bin.count}</li>)}</ul>
      </section>}
    </div>
  </section>
}
