import { useEffect, useRef, useState } from 'react'
import { Bell, Clock3, WifiOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { StationCache, StationScope } from './control-plan-cache'
import { controlPlanErrorKey, isPlanTransportError, loadStationControls } from './control-plan-service'
import type { PlanData, StationControl } from './control-plan-model'
import { acknowledgeReminder, announceDue, reminderKey, updateStation, type StationEntry } from './control-plan-reminders'

export function StationWorkspace({ scope, stations, cache }: {
  scope: StationScope; stations?: PlanData['stations']; cache?: StationCache
}) {
  const { t } = useTranslation()
  const tr = (key: string) => t('controlPlan.' + key)
  const [selection, setSelection] = useState('')
  const [savedStations, setSavedStations] = useState<{ cache: StationCache; options: PlanData['stations'] }>()
  const { company, site, project } = scope

  useEffect(() => {
    if (!cache || stations) return
    let active = true
    void cache.stations({ company, site, project }).then(
      options => { if (active) setSavedStations({ cache, options }) },
      () => { if (active) setSavedStations({ cache, options: [] }) },
    )
    return () => { active = false }
  }, [cache, stations, company, site, project])

  const options = stations ?? (cache && savedStations?.cache === cache ? savedStations.options : [])
  const station = options.find(item => item.id === selection)
  return <section className="control-plan-box" aria-label={tr('stationView')}>
    <h2>{tr('stationView')}</h2>
    {options.length ? <label className="control-plan-project">{tr('station')}
      <select value={station?.id ?? ''} onChange={event => setSelection(event.target.value)}>
        <option value="">{tr('select')}</option>
        {options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
    </label> : <p>{tr('noDownloadedStations')}</p>}
    {station && <StationReading key={station.id} scope={scope} station={station} cache={cache} />}
  </section>
}

type Reading = {
  entry?: StationEntry; live: boolean; loading?: boolean; error?: ReturnType<typeof controlPlanErrorKey>;
  storageError?: boolean
}

function StationReading({ scope, station, cache }: {
  scope: StationScope; station: PlanData['stations'][number]; cache?: StationCache
}) {
  const { t, i18n } = useTranslation()
  const tr = (key: string) => t('controlPlan.' + key)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [refresh, setRefresh] = useState(0)
  const [reading, setReading] = useState<Reading>({ live: false, loading: true })
  const [now, setNow] = useState(Date.now)
  const [notification, setNotification] = useState<StationControl[]>([])
  const current = useRef<StationEntry>(undefined)
  const activeCache = useRef(cache)
  const { company, site, project } = scope
  const { id, label } = station

  useEffect(() => {
    const reconnect = () => { setOnline(true); setRefresh(value => value + 1) }
    const disconnect = () => {
      setOnline(false)
      setReading(value => ({ ...value, live: false, loading: false }))
    }
    const revalidate = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) setRefresh(value => value + 1)
    }
    window.addEventListener('online', reconnect)
    window.addEventListener('offline', disconnect)
    document.addEventListener('visibilitychange', revalidate)
    const interval = window.setInterval(revalidate, 60_000)
    return () => {
      window.removeEventListener('online', reconnect)
      window.removeEventListener('offline', disconnect)
      document.removeEventListener('visibilitychange', revalidate)
      window.clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    let active = true
    const target = { company, site, project }
    const requestedAt = Date.now()
    if (activeCache.current && activeCache.current !== cache) {
      current.current = undefined
      setNotification([])
    }
    activeCache.current = cache

    async function read() {
      setReading({ entry: current.current, live: false, loading: online })
      let saved = current.current
      let storageError = !cache
      if (cache) {
        try {
          const persisted = await cache.read(target, id)
          saved = persisted ?? saved
        } catch {
          storageError = true
        }
      }
      if (!active) return
      if (!online) {
        current.current = saved
        setReading({ entry: saved, live: false, storageError })
        return
      }
      try {
        const controls = await loadStationControls(project, id)
        if (!active) return
        const syncedAt = Date.now()
        let entry = updateStation(saved, label, controls, requestedAt, syncedAt)
        if (cache) {
          try {
            entry = await cache.store(target, id, label, controls, requestedAt, syncedAt)
          } catch {
            storageError = true
          }
        }
        if (!active) return
        const lines = new Set(entry.current.controls.map(reminderKey))
        setNotification(items => items.filter(item => lines.has(reminderKey(item))))
        current.current = entry
        setNow(Date.now())
        setReading({ entry, live: navigator.onLine, storageError })
      } catch (error) {
        if (!active) return
        const reason = controlPlanErrorKey(error)
        if (reason === 'permission') {
          current.current = undefined
          setNotification([])
          setReading({ live: false, error: reason })
          if (cache) await cache.invalidate(target, id).catch(() => undefined)
          return
        }
        const retained = isPlanTransportError(error) ? saved : undefined
        current.current = retained
        if (!retained) setNotification([])
        setReading({ entry: retained, live: false, error: reason, storageError })
      }
    }

    void read()
    return () => { active = false }
  }, [company, site, project, id, label, cache, online, refresh])

  useEffect(() => {
    let active = true
    let pending = false

    async function tick() {
      const time = Date.now()
      setNow(time)
      const entry = current.current
      if (entry && cache && !cache.usable()) {
        current.current = undefined
        setReading({ live: false, error: 'permission' })
        setNotification([])
        return
      }
      if (!entry || pending || document.visibilityState === 'hidden') return
      const result = announceDue(entry, time)
      if (!result.due.length) return
      pending = true
      try {
        const updated = cache ? await cache.due({ company, site, project }, id, time) : result
        if (!active || !updated || current.current !== entry) return
        current.current = updated.entry
        setReading(value => ({ ...value, entry: updated.entry }))
        if (updated.due.length) setNotification(updated.due)
      } catch {
        if (active) setReading(value => ({ ...value, storageError: true }))
      } finally {
        pending = false
      }
    }
    const interval = window.setInterval(() => void tick(), 1000)
    return () => { active = false; window.clearInterval(interval) }
  }, [cache, company, site, project, id])

  async function acknowledge(key: string) {
    const entry = current.current
    if (!entry) return
    const time = Date.now()
    try {
      const next = cache ? await cache.acknowledge(scope, id, key, time) : acknowledgeReminder(entry, key, time)
      if (!next || current.current !== entry) return
      current.current = next
      setReading(value => ({ ...value, entry: next }))
      setNotification(items => items.filter(item => reminderKey(item) !== key))
    } catch {
      setReading(value => ({ ...value, storageError: true }))
    }
  }

  const formatDate = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  const date = (value: string | number) => formatDate.format(typeof value === 'string' ? new Date(value) : value)
  const snapshot = reading.entry?.current
  const live = reading.live && online
  const controls = snapshot?.controls
  return <>
    <div className="control-plan-toolbar">
      {!online && <p role="status"><WifiOff size={17} aria-hidden="true" /> {tr('offline')}</p>}
      {online && <Button type="button" variant="outline" disabled={reading.loading}
        onClick={() => setRefresh(value => value + 1)}>{tr('retry')}</Button>}
    </div>
    {reading.loading && <p role="status">{tr('busy')}</p>}
    {reading.error && <p role="alert">{tr(reading.error)}</p>}
    {reading.storageError && <p role="status">{tr('stationStorageUnavailable')}</p>}
    {snapshot && <p>{tr('lastStationSync')} · <time dateTime={new Date(snapshot.syncedAt).toISOString()}>{date(snapshot.syncedAt)}</time></p>}
    {snapshot && !live && <p className="control-plan-qualification">{tr('cachedStation')}</p>}
    {!online && !snapshot && <p>{tr('noDownloadedPlan')}</p>}
    {controls?.length === 0 && <p>{tr(live ? 'noStationControls' : 'noCachedStationControls')}</p>}
    <div className="control-plan-reminder-live" role="status" aria-live="polite" aria-atomic="true">
      {notification.length > 0 && <><Bell size={18} aria-hidden="true" /> <strong>{tr('reminderTriggered')}</strong>
        <span>{notification.map(item => item.characteristic).join(' · ')}</span></>}
    </div>
    <div className="control-plan-stations">
      {controls?.map(control => {
        const key = reminderKey(control)
        const reminder = snapshot?.reminders[key]
        const overdue = reminder && reminder.due <= now
        const needsRecheck = ['qualified', 'not_applicable'].includes(control.qualification) &&
          (!live || !control.qualificationCheckedAt)
        const proof = tr(needsRecheck ? 'qualificationRecheck' : 'states.' + control.qualification)
        return <article key={control.line} className="control-plan-row control-plan-station-card">
          <p>{control.label} · {tr('version')} {control.number}</p>
          <h3>{control.characteristic}</h3>
          <p>{control.operation} · {control.instrument}</p>
          <p className="control-plan-qualification">{proof}
            {control.qualificationCheckedAt && <> · {date(control.qualificationCheckedAt)}</>}</p>
          <dl>
            <dt>{tr('effective')}</dt><dd>{date(control.effective)}</dd>
            {control.specification && <><dt>{tr('specs')}</dt><dd>
              {tr('version')} {control.specification.revisionNumber} ·{' '}
              <Specification control={control} />
            </dd></>}
            <dt>{tr('method')}</dt><dd>{control.method}</dd>
            <dt>{tr('sampling')}</dt><dd>{control.sampling}</dd>
            <dt>{tr('frequency')}</dt><dd>{control.frequency}</dd>
            <dt>{tr('reminder')}</dt><dd>{control.reminder ?? tr('noReminder')}</dd>
            <dt>{tr('reaction')}</dt><dd className="control-plan-station-reaction">{control.reaction}</dd>
          </dl>
          {reminder && <div className="control-plan-station-reminder" data-overdue={Boolean(overdue)}>
            <p><Clock3 size={16} aria-hidden="true" /> {tr(overdue ? 'overdueControl' : 'upcomingControl')} · <time dateTime={new Date(reminder.due).toISOString()}>{date(reminder.due)}</time></p>
            {overdue && <Button type="button" variant="outline" onClick={() => void acknowledge(key)}>{tr('acknowledgeReminder')}</Button>}
          </div>}
        </article>
      })}
    </div>
    {!!reading.entry?.history.length && <details>
      <summary>{tr('downloadedPlanHistory')}</summary>
      <ul>{reading.entry.history.map((item, index) => <li key={item.syncedAt + ':' + index}>
        {date(item.syncedAt)} · {[...new Set(item.controls.map(control => `${control.label} · ${tr('version')} ${control.number}`))].join(' / ')}
      </li>)}</ul>
    </details>}
  </>
}

function Specification({ control }: { control: StationControl }) {
  const { t, i18n } = useTranslation()
  const spec = control.specification
  if (!spec) return null
  if (spec.criterion) return <>{spec.criterion}</>
  const format = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 12 })
  if ([spec.nominal, spec.lower, spec.upper].every(value => value === null)) return <>{t('controlPlan.placeholder')}</>
  return <>{spec.nominal === null ? '' : format.format(spec.nominal)} {spec.unit}
    {spec.lower !== null && <> · LSL {format.format(spec.lower)}</>}
    {spec.upper !== null && <> · USL {format.format(spec.upper)}</>}</>
}
