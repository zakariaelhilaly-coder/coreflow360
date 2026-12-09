import { useState } from 'react'
import { allRules } from './evaluate.ts'
import type { Chart, Rule, Sample } from '../../../packages/spc-engine/index.ts'

type PlanLine = { id: string; label: string; size: number; type: string; station: string; operation: string; plan: string }
type Activation = {
  operation: 'activate'; lineId: string; chart: Chart; size: number; baseline: Sample[];
  rules: Rule[]; referenceName: string; domain: string; comparability: string
}
const variableCharts: Chart[] = ['Xbar-R', 'Xbar-S', 'I-MR']
const attributeCharts: Chart[] = ['p', 'np', 'c', 'u']

export function ConfigurationForm({ lines, submit, en }: {
  lines: PlanLine[]; submit: (activation: Activation) => Promise<void>; en: boolean
}) {
  const t = (fr: string, english: string) => en ? english : fr
  const [lineId, setLine] = useState('')
  const [chart, setChart] = useState<Chart>('Xbar-R')
  const [name, setName] = useState('')
  const [domain, setDomain] = useState('')
  const [decision, setDecision] = useState('')
  const [rows, setRows] = useState('')
  const [rules, setRules] = useState<Rule[]>(['N1'])
  const [busy, setBusy] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const line = lines.find(item => item.id === lineId)
  return <section className="spc-panel">
    <details><summary>{t('Établir une référence de contrôle','Establish a control baseline')}</summary>
      <form onSubmit={event => {
        event.preventDefault()
        if (!line || busy) return
        const baseline = rows.trim().split(/\r?\n/).filter(row => row.trim()).map(row => {
          const values = row.trim().split(/[;\s]+/).map(value => Number(value.replace(',', '.')))
          if (line.type === 'variable') return values
          if (values.length !== 2) return { count: NaN, size: NaN }
          return { count: values[0], size: values[1] }
        })
        if (baseline.length < 20 || baseline.some(sample => Array.isArray(sample)
          ? sample.length !== line.size || !sample.every(Number.isFinite)
          : !Number.isSafeInteger(sample.count) || !Number.isSafeInteger(sample.size))) {
          setInvalid(true)
          return
        }
        setInvalid(false)
        setBusy(true)
        void submit({ operation:'activate', lineId, chart, size:line.size, baseline, rules, referenceName:name, domain, comparability:decision })
          .then(() => setRows(''), () => setInvalid(true)).finally(() => setBusy(false))
      }}>
        <label>{t('Plan publié · caractéristique / poste','Published plan · characteristic / station')}
          <select required value={lineId} onChange={event => {
            setLine(event.target.value)
            const next = lines.find(item => item.id === event.target.value)
            setChart(next?.type === 'attribut' ? 'p' : next?.size === 1 ? 'I-MR' : 'Xbar-R')
            setRules(['N1'])
          }}>
            <option value="">—</option>{lines.map(item => <option key={item.id} value={item.id}>
              {item.label} · {item.station.slice(0,8)} · OP {item.operation.slice(0,8)} · {item.plan.slice(0,8)}
            </option>)}
          </select>
        </label>
        {line && <>
          <label>{t('Carte','Chart')} · n={line.size}<select value={chart} onChange={event => setChart(event.target.value as Chart)}>
            {(line.type === 'attribut' ? attributeCharts : line.size === 1 ? ['I-MR'] : variableCharts.filter(item => item !== 'I-MR' && (item !== 'Xbar-R' || line.size <= 10)))
              .map(value => <option key={value}>{value}</option>)}
          </select></label>
          <label>{t('Nom / provenance de la référence','Baseline name / source')}<input required maxLength={160} value={name} onChange={event => setName(event.target.value)} /></label>
          <label>{t('Domaine MSA approuvé','Approved MSA domain')}<input required maxLength={160} value={domain} onChange={event => setDomain(event.target.value)} /></label>
          <label>{t('Décision de comparabilité si révision','Comparability decision for a revision')}<input maxLength={4000} value={decision} onChange={event => setDecision(event.target.value)} /></label>
          <label>{t('Phase I · 20 sous-groupes minimum, un par ligne','Phase I · at least 20 subgroups, one per line')} · {line.type === 'variable' ? t('valeurs séparées par ;','semicolon-separated readings') : t('compteur ; effectif','count ; sample size')}
            <textarea required rows={6} value={rows} onChange={event => setRows(event.target.value)} />
          </label>
          <fieldset><legend>{t('Règles de surveillance','Monitoring rules')}</legend>
            <div className="spc-actions">{allRules.filter(rule => line.type === 'variable' || rule.endsWith('1')).map(rule =>
              <label className="spc-check" key={rule}><input type="checkbox" checked={rules.includes(rule)} onChange={event =>
                setRules(event.target.checked ? [...rules,rule] : rules.filter(value => value !== rule))} />{rule}</label>)}</div>
          </fieldset>
          <button disabled={busy}>{t('Activer une nouvelle configuration','Activate a new configuration')}</button>
        </>}
        {invalid && <p role="alert">{t('Référence refusée. Vérifier le contexte et les sous-groupes.','Baseline refused. Check its context and the subgroups.')}</p>}
      </form>
    </details>
  </section>
}
