import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { controlPlanErrorKey, loadStationControls } from './control-plan-service'
import type { PlanData, StationControl } from './control-plan-model'

export function StationWorkspace({ project, stations }: { project: string; stations: PlanData['stations'] }) {
  const { t, i18n } = useTranslation()
  const tr = (key: string) => t('controlPlan.' + key)
  const [station, setStation] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState<{ station: string; refresh: number; controls?: StationControl[]; error?: ReturnType<typeof controlPlanErrorKey> }>()
  useEffect(() => {
    if (!station) return
    let active = true
    void loadStationControls(project, station).then(
      controls => { if (active) setResult({ station, refresh, controls }) },
      error => { if (active) setResult({ station, refresh, error: controlPlanErrorKey(error) }) },
    )
    return () => { active = false }
  }, [project, station, refresh])
  const current = result?.station === station && result.refresh === refresh ? result : undefined
  const controls = current?.controls

  return <section className="control-plan-box" aria-label={tr('stationView')}>
    <h2>{tr('stationView')}</h2>
    <div className="control-plan-toolbar">
      <label>{tr('station')}<select value={station} onChange={event => setStation(event.target.value)}>
        <option value="">{tr('select')}</option>
        {stations.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      {station && <Button type="button" variant="outline" onClick={() => setRefresh(value => value + 1)}>{tr('retry')}</Button>}
    </div>
    {station && !current && <p role="status">{tr('busy')}</p>}
    {current?.error && <p role="alert">{tr(current.error)}</p>}
    {controls?.length === 0 && <p>{tr('noStationControls')}</p>}
    <div className="control-plan-stations">
      {controls?.map(control => <article key={control.line} className="control-plan-row">
        <p>{control.label} · {tr('version')} {control.number}</p>
        <h3>{control.characteristic}</h3>
        <p>{control.operation} · {control.instrument}</p>
        <p>{tr('states.' + control.qualification)}</p>
        <dl>
          <dt>{tr('effective')}</dt><dd>{new Date(control.effective).toLocaleString(i18n.language)}</dd>
          <dt>{tr('method')}</dt><dd>{control.method}</dd>
          <dt>{tr('sampling')}</dt><dd>{control.sampling}</dd>
          <dt>{tr('frequency')}</dt><dd>{control.frequency}</dd>
          <dt>{tr('reminder')}</dt><dd>{control.reminder ?? tr('noReminder')}</dd>
          <dt>{tr('reaction')}</dt><dd>{control.reaction}</dd>
        </dl>
      </article>)}
    </div>
  </section>
}
