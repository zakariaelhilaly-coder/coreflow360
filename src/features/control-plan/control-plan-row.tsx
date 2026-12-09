import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { checkQualification, controlPlanErrorKey } from './control-plan-service'
import type { PlanData, PlanRow, Qualification, Source } from './control-plan-model'

type Option = PlanData['stations'][number]

function Options({ values, placeholder }: { values: Option[]; placeholder: string }) {
  return <><option value="">{placeholder}</option>
    {values.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</>
}

export function ControlRow({ project, row, index, data, source, evidence, editable, canCheck, onChange }: {
  project: string; row: PlanRow; index: number; data: PlanData; source?: Source; evidence?: Qualification;
  editable: boolean; canCheck: boolean; onChange: (changes: Partial<PlanRow>) => void;
}) {
  const { t, i18n } = useTranslation()
  const tr = (key: string) => t('controlPlan.' + key)
  const revision = data.revisions.find(item => item.id === row.revision)
  const station = data.stations.find(item => item.id === row.station)
  const instrument = data.instruments.find(item => item.id === row.instrument)
  const operation = data.operations.find(item => item.id === row.operation)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<Qualification>()
  const [failure, setFailure] = useState('')
  const display = (value: string | number | null | undefined) => value ?? tr('placeholder')
  const decimal = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 12 })
  const measure = (value: number | null) => value === null ? tr('placeholder') : decimal.format(value)
  const update = (changes: Partial<PlanRow>) => {
    setResult(undefined)
    setFailure('')
    onChange(changes)
  }

  async function check() {
    setChecking(true)
    setFailure('')
    try {
      setResult(await checkQualification(project, row))
    } catch (error) {
      setResult(undefined)
      setFailure(controlPlanErrorKey(error))
    } finally {
      setChecking(false)
    }
  }

  return <fieldset className="control-plan-row" disabled={checking}>
    <legend>{index + 1}. {revision?.label ?? tr('characteristic')}</legend>
    <div className="control-plan-row-grid">
      <div>
        <strong>{tr('operation')}</strong><p>{display(operation?.label)}</p>
        {revision && <>
          <p>{revision.reference} · {tr('version')} {revision.number} {revision.classification && <strong>{revision.classification}</strong>} {revision.symbol}</p>
          <strong>{tr('specs')}</strong>
          <p>{revision.criterion ?? <>{measure(revision.nominal)} {revision.unit} · LSL {measure(revision.lower)} · USL {measure(revision.upper)}</>}</p>
        </>}
        {source && <p><strong>{tr('kinds.' + source.kind)}</strong> · {source.description}</p>}
      </div>
      {editable ? <>
        <label>{tr('station')}<select value={row.station ?? ''} onChange={event => update({ station: event.target.value || null })}>
          <Options values={data.stations} placeholder={tr('select')} />
        </select></label>
        <label>{tr('instrument')}<select value={row.instrument ?? ''} onChange={event => update({ instrument: event.target.value || null })}>
          <Options values={data.instruments} placeholder={tr('select')} />
        </select></label>
        <label>{tr('method')}<input value={row.method ?? ''} maxLength={4000} onChange={event => update({ method: event.target.value })} /></label>
        <label>{tr('msaDomain')}<input value={row.msaDomain ?? ''} maxLength={4000}
          onChange={event => update({ msaDomain: event.target.value })} /></label>
        <label>{tr('sampling')}<input type="number" min="1" max="999999999" value={row.sampling ?? ''}
          onChange={event => update({ sampling: event.target.value === '' ? null : event.target.valueAsNumber })} /></label>
        <label>{tr('frequency')}<input value={row.frequency ?? ''} maxLength={4000} onChange={event => update({ frequency: event.target.value })} /></label>
        <label>{tr('reminder')}<input type="number" min="1" max="999999" value={row.reminder ?? ''}
          onChange={event => update({ reminder: event.target.value === '' ? null : event.target.valueAsNumber })} /></label>
        <label>{tr('reaction')}<textarea value={row.reaction ?? ''} maxLength={4000} onChange={event => update({ reaction: event.target.value })} /></label>
        <label>{tr('justification')}<textarea value={row.justification ?? ''} maxLength={4000}
          onChange={event => update({ justification: event.target.value })} /></label>
      </> : <>
        <div><strong>{tr('station')}</strong><p>{display(station?.label ?? row.stationLabel)}</p></div>
        <div><strong>{tr('instrument')}</strong><p>{display(instrument?.label ?? row.instrumentLabel)}</p></div>
        <div><strong>{tr('method')}</strong><p>{display(row.method)}</p></div>
        <div><strong>{tr('msaDomain')}</strong><p>{display(row.msaDomain)}</p></div>
        <div><strong>{tr('sampling')}</strong><p>{display(row.sampling)}</p></div>
        <div><strong>{tr('frequency')}</strong><p>{display(row.frequency)}</p></div>
        <div><strong>{tr('reminder')}</strong><p>{display(row.reminder)}</p></div>
        <div><strong>{tr('reaction')}</strong><p>{display(row.reaction)}</p></div>
      </>}
    </div>
    {canCheck && row.instrument && <Button type="button" variant="outline"
      disabled={!row.method?.trim() || !row.msaDomain?.trim()} onClick={() => void check()}>{tr('check')}</Button>}
    {failure && <p role="alert">{tr(failure)}</p>}
    {evidence && <QualificationDetails result={evidence} historical />}
    {result && <QualificationDetails result={result} />}
  </fieldset>
}

function QualificationDetails({ result, historical }: { result: Qualification; historical?: boolean }) {
  const { t, i18n } = useTranslation()
  const tr = (key: string) => t('controlPlan.' + key)
  return <div className="control-plan-qualification" role="status">
      <strong>{historical && <>{tr('recordedQualification')} ? </>}{tr('states.' + result.state)}</strong>
      {result.checkedAt && <p>{new Date(result.checkedAt).toLocaleString(i18n.language)}</p>}
      {result.reason === 'resolver_pending' && <p>{tr('qualificationPending')}</p>}
      {(result.msaState || result.msaId) && <p>{tr('msa')}
        {result.msaState && <> · {tr('states.' + result.msaState)}</>} {result.msaId && <small>{result.msaId}</small>}</p>}
      {result.msaVersionId && <p>{tr('msa')} · {tr('version')} <small>{result.msaVersionId}</small></p>}
      {result.msaDue && <p>{tr('msa')} · {tr('due')} · {new Date(result.msaDue).toLocaleString(i18n.language)}</p>}
      {(result.calibrationState || result.calibrationId) && <p>{tr('calibration')}
        {result.calibrationState && <> · {tr('states.' + result.calibrationState)}</>} {result.calibrationId && <small>{result.calibrationId}</small>}</p>}
      {result.calibrationDue && <p>{tr('due')} · {new Date(result.calibrationDue).toLocaleString(i18n.language)}</p>}
      {result.restrictions && <p>{result.restrictions}</p>}
    </div>
}
