import { useEffect, useMemo, useState } from 'react'
import { Activity, Factory, Play, Pause, RotateCcw, ShieldCheck } from 'lucide-react'
import { CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts'
import { CauseGraph } from './cause-graph.tsx'
import { capability, establish, histogram, normality, type Chart, type Sample } from '../../../packages/spc-engine/index.ts'
import { allRules, evaluateSeries, ruleExplanation, ruleSeverity } from './evaluate.ts'
import { ControlChart } from './control-chart.tsx'
import './spc.css'

const charts: Chart[] = ['Xbar-R', 'Xbar-S', 'I-MR', 'p', 'np', 'c', 'u']
const incidents = [
  ['stable', 'Production stable', 'Stable production'],
  ['drift', 'Dérive progressive', 'Progressive drift'],
  ['shift', 'Décalage brutal', 'Sudden shift'],
  ['wear', 'Usure de l’outil', 'Tool wear'],
  ['variation', 'Variation excessive', 'Excess variation'],
  ['outlier', 'Valeur exceptionnelle', 'Outlier'],
  ['error', 'Erreur de mesure', 'Measurement error'],
  ['blocked', 'Instrument non qualifié', 'Unqualified instrument'],
  ['lot', 'Changement de lot', 'Batch change'],
] as const
type Incident = typeof incidents[number][0]
type Entry = { sample: Sample | null; incident: Incident }
const specifications = { lower: 19.94, upper: 20.06 }

function generate(chart: Chart, seed: number, index: number, incident: Incident, offset = 0, scale = 1): Sample | null {
  if (incident === 'blocked' || incident === 'error') return null
  let state = (seed ^ Math.imul(index + 1, 2654435761)) >>> 0
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const shift = { stable: 0, drift: index * .002, shift: .045, wear: index * .003, variation: 0, outlier: .13, lot: -.03 }[incident] + offset
  if (chart === 'Xbar-R' || chart === 'Xbar-S' || chart === 'I-MR') {
    const spread = (incident === 'variation' ? .055 : .013) * scale
    return Array.from({ length: chart === 'I-MR' ? 1 : 5 }, () => 20 + shift + spread * (random() + random() - 1))
  }
  const size = chart === 'p' || chart === 'u' ? 40 + index % 4 * 10 : 50
  const rate = Math.max(0, Math.min(1, .05 * scale + shift * 3 + (incident === 'variation' && index % 2 ? .2 : 0)))
  const count = Array.from({ length: size }, () => Number(random() < rate)).reduce((a, b) => a + b, 0)
  return { size, count }
}

const graphNodes = [
  { id: 'signal', position: { x: 0, y: 70 }, data: { label: 'SPC · OP20' } },
  { id: 'plan', position: { x: 200, y: 70 }, data: { label: 'PDS · Ø siège' } },
  { id: 'risk', position: { x: 400, y: 0 }, data: { label: 'PFMEA · Ø hors tol.' } },
  { id: 'cause', position: { x: 600, y: 0 }, data: { label: 'Usure plaquette' } },
  { id: 'action', position: { x: 400, y: 150 }, data: { label: 'Arrêt · vérifier outil' } },
]
const graphEdges = [['signal', 'plan'], ['plan', 'risk'], ['risk', 'cause'], ['plan', 'action']]
  .map(([source, target]) => ({ id: source + target, source, target }))

export function SpcDemo() {
  const [en, setEn] = useState(false)
  const t = (fr: string, english: string) => en ? english : fr
  const [chart, setChart] = useState<Chart>('Xbar-R')
  const [seed, setSeed] = useState(417)
  const [speed, setSpeed] = useState(700)
  const [offset, setOffset] = useState(0)
  const [scale, setScale] = useState(1)
  const [active, setActive] = useState(false)
  const [incident, setIncident] = useState<Incident>('stable')
  const [entries, setEntries] = useState<Entry[]>([])
  const [cursor, setCursor] = useState<number | null>(null)
  const [family, setFamily] = useState<'N' | 'WE'>('N')
  const [reaction, setReaction] = useState('')
  const [reactions, setReactions] = useState<Record<string, string>>({})
  const [manual, setManual] = useState('')
  const [inputError, setInputError] = useState(false)
  const size = chart === 'I-MR' ? 1 : chart.startsWith('Xbar') ? 5 : 50
  const reference = useMemo(() => establish(chart, Array.from({ length: 35 }, (_, index) => generate(chart, 913, index, 'stable')!), size), [chart, size])
  const history = useMemo(() => [...Array.from({ length: 12 }, (_, index): Entry => ({
    sample: generate(chart, seed, index, 'stable'), incident: 'stable',
  })), ...entries], [chart, seed, entries])
  const limit = cursor === null ? history.length : Math.min(cursor, history.length)
  const visible = history.slice(0, limit)
  const samples = visible.map(entry => entry.sample)
  const rules = allRules.filter(rule => rule.startsWith(family))
  const { points } = evaluateSeries(reference, samples, rules)
  const signals = visible.flatMap((_, index) => evaluateSeries(reference, samples.slice(Math.max(0, index - 15), index + 1), rules).signals
    .map(signal => ({ ...signal, id: [family, index, signal.series, signal.rule].join(':'), index: index + 1, pointIndices: signal.pointIndices.map(point => point + Math.max(0, index - 15) + 1) })))
  const last = visible.at(-1)
  const values = samples.flatMap(sample => Array.isArray(sample) ? sample : []) as number[]
  const indices = values.length >= 2 ? capability(values, reference.sigmaWithin, specifications) : null
  const distribution = histogram(values, 12).map(bin => ({ ...bin, label: bin.lower.toFixed(3) }))
  const normal = normality(values)
  const nonconforming = values.filter(value => value < specifications.lower || value > specifications.upper).length
  const displayData = points.map((point, index) => ({
    index: index + 1, primary: point?.value, upper: point?.limits.upper, lower: point?.limits.lower,
    center: point?.limits.center, dispersion: point?.spread, dUpper: point?.spreadLimits?.upper,
    dLower: point?.spreadLimits?.lower, dCenter: point?.spreadLimits?.center,
  }))
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => setEntries(current => {
      if (current.length >= 250) return current
      return [...current, { sample: generate(chart, seed, current.length + 12, incident, offset, scale), incident }]
    }), speed)
    return () => window.clearInterval(timer)
  }, [active, chart, seed, incident, offset, scale, speed])
  function reset() {
    setActive(false)
    setEntries([])
    setCursor(null)
    setReactions({})
    setReaction('')
    setInputError(false)
  }
  function addManual() {
    try {
      const tokens = manual.split(/[;\s]+/).filter(Boolean)
      const numbers = tokens.map(token => Number(token.replace(',', '.')))
      const sample = reference.dispersion ? numbers : { count: numbers[0], size: numbers[1] }
      if ((!reference.dispersion && numbers.length !== 2) || !numbers.length) throw new Error()
      evaluateSeries(reference, [sample], rules)
      if (incident === 'blocked' || incident === 'error') throw new Error()
      setEntries(current => [...current, { sample, incident: 'stable' }])
      setManual('')
      setInputError(false)
    } catch {
      setInputError(true)
    }
  }
  const [cost, setCost] = useState({ volume: 10000, observed: 1, estimate: 2, scrap: 12, rework: 4, share: 25, downtime: 0 })
  const costFor = (rate: number) => cost.volume * rate / 100 * (cost.scrap * cost.share / 100 + cost.rework * (1 - cost.share / 100)) + cost.downtime
  return <main className="spc-shell">
    <header className="spc-header">
      <div className="spc-brand"><Activity aria-hidden /> Q-NEXUS <span>SPC</span></div>
      <span>{t('Démonstration · données fictives', 'Demo · fictional data')}</span>
      <button onClick={() => setEn(!en)}>{en ? 'FR' : 'EN'}</button>
    </header>
    <div className="spc-content">
      <section className="spc-hero">
        <div><h1>Live Control Room</h1><p>{t('Usinage du siège de vanne', 'Valve seat machining')} · OP20 · Ø20 mm</p></div>
        <div className="spc-feed"><i />{t('Flux local', 'Local feed')} · {active ? t('en cours', 'running') : t('en pause', 'paused')}</div>
      </section>
      <nav className="spc-nav" aria-label="SPC">
        {['Virtual Factory', 'Smart Detection', 'Root Cause Explorer', 'Process Replay', 'Quality Cost Simulator'].map((label, index) =>
          <a key={label} href={'#spc-' + index}>{label}</a>)}
      </nav>
      <div className="spc-kpis">
        <article><span>{t('Sous-groupes visibles', 'Visible subgroups')}</span><strong>{points.filter(Boolean).length}</strong></article>
        <article><span>{t('Signaux statistiques', 'Statistical signals')}</span><strong>{signals.length}</strong></article>
        <article><span>{t('Mesures hors spécification', 'Out-of-spec measurements')}</span><strong>{values.length ? nonconforming : '—'}</strong></article>
        <article><span>Cpk / Ppk</span><strong>{indices?.cpk?.toFixed(2) ?? '—'} / {indices?.ppk?.toFixed(2) ?? '—'}</strong></article>
      </div>
      <div className="spc-grid">
        <section className="spc-panel">
          <div className="spc-row"><h2>{t('Carte de contrôle', 'Control chart')}</h2><select aria-label={t('Type de carte', 'Chart type')} value={chart} onChange={event => { reset(); setChart(event.target.value as Chart) }}>
            {charts.map(value => <option key={value}>{value}</option>)}
          </select></div>
          <p>{t('Référence fixe', 'Frozen baseline')} · 35 {t('sous-groupes fictifs', 'fictional subgroups')} · v{reference.version}</p>
          <ControlChart data={displayData} label={chart} />
          {reference.dispersion && <><h3>{t('Dispersion', 'Dispersion')}</h3><ControlChart data={displayData} secondary label={t('Carte de dispersion', 'Dispersion chart')} /></>}
        </section>
        <section className="spc-panel" id="spc-0">
          <h2><Factory aria-hidden /> Virtual Factory</h2>
          <div className="spc-controls">
            <label>{t('Scénario', 'Scenario')}<select aria-label={t('Scénario', 'Scenario')} value={incident} onChange={event => setIncident(event.target.value as Incident)}>
              {incidents.map(([key, fr, english]) => <option key={key} value={key}>{t(fr, english)}</option>)}
            </select></label>
            <label>{t('Graine', 'Seed')}<input type="number" value={seed} onChange={event => { reset(); setSeed(Number(event.target.value)) }} /></label>
            <label>{t('Intervalle', 'Interval')} ({speed} ms)<input type="range" min="100" max="1800" step="100" value={speed} onChange={event => setSpeed(Number(event.target.value))} /></label>
            <label>{t('Décalage', 'Offset')} ({offset})<input type="range" min="-.08" max=".08" step=".005" value={offset} onChange={event => setOffset(Number(event.target.value))} /></label>
            <label>{t('Dispersion', 'Spread')} (×{scale})<input type="range" min=".4" max="4" step=".1" value={scale} onChange={event => setScale(Number(event.target.value))} /></label>
          </div>
          <div className="spc-actions"><button onClick={() => { setActive(!active); setCursor(null) }}>{active ? <Pause /> : <Play />}{active ? t('Pause', 'Pause') : t('Démarrer', 'Start')}</button>
            <button onClick={reset}><RotateCcw />{t('Rejouer', 'Replay')}</button></div>
          <aside className="spc-gate"><h3><ShieldCheck aria-hidden /> Smart Gate</h3>
            <p>{last?.incident === 'blocked' || incident === 'blocked' ? t('Bloqué · qualification insuffisante', 'Blocked · insufficient qualification')
              : last?.incident === 'error' || incident === 'error' ? t('Mesure rejetée · erreur de lecture', 'Measurement rejected · read error')
                : t('Qualification fictive valide', 'Valid fictional qualification')}</p>
          </aside>
          <form onSubmit={event => { event.preventDefault(); addManual() }}>
            <label>{reference.dispersion ? t('Mesures séparées par ; (mm)', 'Measurements separated by ; (mm)') : t('Compteur ; effectif', 'Count ; sample size')}
              <input value={manual} onChange={event => setManual(event.target.value)} required /></label>
            <button>{t('Ajouter une mesure fictive', 'Add fictional measurement')}</button>
            {inputError && <p role="alert">{t('Vérifier les valeurs, l’effectif et le Smart Gate.', 'Check the values, sample size and Smart Gate.')}</p>}
          </form>
        </section>
        <section className="spc-panel" id="spc-1">
          <div className="spc-row"><h2>Smart Detection</h2><select aria-label={t('Famille de règles', 'Rule family')} value={family} onChange={e => setFamily(e.target.value as 'N' | 'WE')}><option value="N">Nelson</option><option value="WE">Western Electric</option></select></div>
          <p>{t('Un signal indique une anomalie statistique à investiguer.', 'A signal marks a statistical anomaly to investigate.')}</p>
          <ul className="spc-signals">{signals.slice(-8).reverse().map(signal =>
            <li key={signal.id}><strong>{signal.rule} · {chart} · {signal.series === 'primary' ? t('principale', 'primary') : t('dispersion', 'dispersion')}</strong>
              <span>{ruleExplanation[signal.rule][en ? 1 : 0]} · {ruleSeverity(signal.rule) === 'limit' ? t('Priorité haute','High priority') : t('À examiner','Review')}</span>
              <span>{t('Points', 'Points')} {signal.pointIndices.join(', ')} · v{reference.version}</span>
              <span>{t('Vérifier le lot, le réglage et le moyen de mesure.', 'Check the batch, setup and measuring instrument.')}</span>
              {reactions[signal.id] && <span>{t('Réaction', 'Reaction')} · {reactions[signal.id]}</span>}
            </li>)}</ul>
          {!signals.length && <p>{t('Aucun signal sur la période.', 'No signals in this period.')}</p>}
          {signals.length > 0 && <form onSubmit={event => {
            event.preventDefault()
            if (!reaction.trim()) return
            setReactions({ ...reactions, [signals.at(-1)!.id]: reaction.trim() })
            setReaction('')
          }}><label>{t('Réaction au dernier signal', 'Reaction to latest signal')}<input required value={reaction} onChange={event => setReaction(event.target.value)} /></label><button>{t('Enregistrer', 'Save')}</button></form>}
        </section>
        <section className="spc-panel">
          <h2>{t('Capabilité et distribution', 'Capability and distribution')}</h2>
          <p>{t('Spécification', 'Specification')} · 19.94–20.06 mm · Cp {indices?.cp?.toFixed(2) ?? '—'} · Pp {indices?.pp?.toFixed(2) ?? '—'}</p>
          <p>Jarque–Bera {normal ? 'p = ' + normal.pValue.toFixed(4) : '—'}</p>
          {distribution.length > 0 && <div className="spc-chart"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={distribution}><CartesianGrid vertical={false} stroke="#e3ebeb" /><XAxis dataKey="label" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#4F7EA1" isAnimationActive={false} /></BarChart>
          </ResponsiveContainer></div>}
        </section>
        <section className="spc-panel" id="spc-2">
          <h2>Root Cause Explorer</h2>
          <p>{t('Hypothèse issue de la PFMEA fictive · lien par opération OP20 et caractéristique Ø siège.', 'Hypothesis from the fictional PFMEA · linked by OP20 and seat diameter.')}</p>
          <CauseGraph nodes={graphNodes} edges={graphEdges} />
        </section>
        <section className="spc-panel" id="spc-3">
          <h2>Process Replay</h2>
          <label>{t('Sous-groupe affiché', 'Displayed subgroup')} · {limit}/{history.length}
            <input type="range" min="1" max={history.length} value={limit} onChange={event => { setActive(false); setCursor(Number(event.target.value)) }} /></label>
          <div className="spc-actions"><button onClick={() => setCursor(null)}>{t('Retour au direct', 'Return live')}</button>
            {signals[0] && <button onClick={() => { setActive(false); setCursor(signals[0].index) }}>{t('Premier signal', 'First signal')}</button>}</div>
          <ol className="spc-events" start={Math.max(1, limit - 7)}>{visible.slice(-8).map((entry, index) =>
            <li key={index}>{incidents.find(([key]) => key === entry.incident)?.[en ? 2 : 1]} · {entry.sample === null ? t('rejet', 'rejected') : t('mesure simulée', 'simulated measurement')}</li>)}</ol>
        </section>
        <section className="spc-panel" id="spc-4">
          <h2>Quality Cost Simulator</h2>
          <div className="spc-controls">{([
            ['volume', 'Volume', 'Volume'], ['observed', 'Taux observé saisi (%)', 'Entered observed rate (%)'],
            ['estimate', 'Taux estimé (%)', 'Estimated rate (%)'], ['scrap', 'Coût unitaire rebut', 'Scrap unit cost'],
            ['rework', 'Coût unitaire retouche', 'Rework unit cost'], ['share', 'Part rebut (%)', 'Scrap share (%)'],
            ['downtime', 'Coût d’arrêt', 'Downtime cost'],
          ] as const).map(([key, fr, english]) => <label key={key}>{t(fr, english)}<input type="number" min="0" step="any" value={cost[key]} onChange={event => {
            const max = key === 'observed' || key === 'estimate' || key === 'share' ? 100 : Infinity
            setCost({ ...cost, [key]: Math.max(0, Math.min(max, Number(event.target.value))) })
          }} /></label>)}</div>
          <p>{t('Coûts potentiels', 'Potential costs')} · {t('observé saisi', 'entered observed')} {costFor(cost.observed).toFixed(2)} · {t('estimé', 'estimated')} {costFor(cost.estimate).toFixed(2)}</p>
        </section>
      </div>
    </div>
  </main>
}
