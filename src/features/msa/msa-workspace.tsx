import { useEffect, useState, type FormEvent } from 'react'
import { Activity, CalendarClock, CircleAlert, ClipboardList, Ruler, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { can, type AccessContext } from '@/services/permissions/access'
import { createStudy, downloadCertificate, loadMsa, recordCalibration, saveInstrument, type MsaData } from './msa-service'
import { MsaStudy } from './msa-study'
import { displayError, field, timestamp, type RunMsaAction } from './msa-forms'
import './msa.css'

function useDate() {
  const { i18n } = useTranslation()
  return (value: string | null) => value ? new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(value)) : '—'
}

function instrumentStates(data: MsaData, now: number, windowDays: number) {
  return data.instruments.map(instrument => {
    const history = data.calibrations.filter(row => row.instrument_id === instrument.id)
    const current = history.find(row => Date.parse(row.date_effet) <= now)
    const qualifications = data.qualifications.filter(row => row.instrumentId === instrument.id).map(row =>
      row.allowed && row.validUntil && Date.parse(row.validUntil) <= now
        ? { ...row, allowed: false, state: 'expired', reason: 'qualification_expired' } : row)
    const expiry = current ? Date.parse(current.echeance) : Infinity
    const expired = instrument.etalonnage_applicable && expiry <= now
    const upcoming = instrument.etalonnage_applicable && !expired && current?.decision === 'accepte'
      && expiry - now <= windowDays * 86400000
    const blocked = expired || current?.decision === 'refuse'
      || (qualifications.length > 0 && qualifications.every(row => ['rejected', 'expired'].includes(row.state)))
    const qualified = !blocked && qualifications.length > 0 && qualifications.every(row => row.allowed)
    return { instrument, history, qualifications, expired, upcoming, state: blocked ? 'msaBlocked' : qualified ? 'msaQualified' : 'msaCheck' }
  })
}

export type InstrumentState = ReturnType<typeof instrumentStates>[number]

function InstrumentDetails({ row, data, canUpdate, openStudy, run, site }: {
  row: InstrumentState; data: MsaData; canUpdate: boolean; openStudy: (study: string) => void; run: RunMsaAction; site: string
}) {
  const { t } = useTranslation()
  const date = useDate()
  const { instrument, history, qualifications } = row
  function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const file = form.get('certificate')
    if (file instanceof File) run(() => recordCalibration(site, instrument.id, file, timestamp(field(form, 'effect')),
      timestamp(field(form, 'expiry')), field(form, 'decision')))
  }
  return <article className="msa-card msa-detail">
    <h2>{instrument.designation || instrument.code}</h2>
    <dl className="msa-facts">
      <div><dt>{t('msaCode')}</dt><dd>{instrument.code}</dd></div>
      <div><dt>{t('msaType')}</dt><dd>{instrument.type}</dd></div>
      <div><dt>{t('msaResolution')}</dt><dd>{instrument.resolution ?? '—'} {instrument.unite}</dd></div>
      <div><dt>{t('msaRequired')}</dt><dd>{t(instrument.msa_applicable ? 'msaYes' : 'msaNo')}</dd></div>
      <div><dt>{t('msaCalibrationRequired')}</dt><dd>{t(instrument.etalonnage_applicable ? 'msaYes' : 'msaNo')}</dd></div>
    </dl>
    {canUpdate && <InstrumentForm key={instrument.jeton} site={site} run={run} instrument={instrument} />}
    <h3>{t('msaHistory')}</h3>
    {history.length === 0 ? <p>{t('msaEmpty')}</p> : <ul className="msa-history">
      {history.map(item => <li key={item.id}>
        <span>{date(item.date_effet)} → {date(item.echeance)} · {t(`msa_${item.decision}`)}</span>
        <Button type="button" variant="outline" onClick={() => run(() => downloadCertificate(item.id), false)}>{t('msaDownload')}</Button>
      </li>)}
    </ul>}
    {canUpdate && instrument.etalonnage_applicable && <details>
      <summary>{t('msaCalibrationAdd')}</summary>
      <form className="msa-form" onSubmit={record}>
        <label>{t('msaEffect')}<input name="effect" type="datetime-local" required /></label>
        <label>{t('msaExpiry')}<input name="expiry" type="datetime-local" required /></label>
        <label>{t('msaDecision')}<select name="decision"><option value="accepte">{t('msa_accepte')}</option><option value="refuse">{t('msa_refuse')}</option></select></label>
        <label>{t('msaCert')}<input name="certificate" type="file" accept="application/pdf,.pdf" required /></label>
        <Button type="submit">{t('msaCalibrationAdd')}</Button>
      </form>
    </details>}
    <h3>{t('msaScope')}</h3>
    {qualifications.length ? <ul className="msa-history">
      {qualifications.map(item => <li key={`${item.revisionId}:${item.method}:${item.context}`}>
        <span>{data.revisions.find(revision => revision.id === item.revisionId)?.designation ?? item.revisionId}
          {' · '}{t(`msa_${item.method}`)}{' · '}{item.context}</span>
        <span className="msa-tag" data-state={item.allowed ? 'msaQualified' : 'msaBlocked'}>
          {item.reason ? t(`msa_${item.reason}`, { defaultValue: t('msaCheck') })
            : t(item.state === 'conditional' ? 'msa_conditionnel' : item.state === 'not_applicable' ? 'msaNotApplicable' : 'msaQualified')}
        </span>
        {item.restrictions && <small>{t('msaRestrictions')} · {item.restrictions}</small>}
        {item.validUntil && <small>{t('msaExpiry')} · {date(item.validUntil)}</small>}
      </li>)}
    </ul> : <p>{t('msaQualificationMissing')}</p>}
    <h3>{t('msaStudyHistory')}</h3>
    <ul className="msa-history">{data.studies.filter(study => study.instrument_id === instrument.id).map(study =>
      <li key={study.id}><button type="button" className="msa-link" onClick={() => openStudy(study.id)}>{study.title} · v{study.number}</button></li>)}</ul>
  </article>
}

function InstrumentForm({ site, run, instrument }: { site: string; run: RunMsaAction; instrument?: MsaData['instruments'][number] }) {
  const { t } = useTranslation()
  const action = t(instrument ? 'msaEditInstrument' : 'msaNewInstrument')
  return <details className={instrument ? undefined : 'msa-card'}><summary>{action}</summary>
    <form className="msa-form" onSubmit={event => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      const resolution = field(form, 'resolution')
      run(() => saveInstrument(site, {
        code: field(form, 'code'), designation: field(form, 'designation'), type: field(form, 'type'),
        unite: field(form, 'unit') || null, resolution: resolution ? Number(resolution) : null,
        msa: form.has('msa'), calibration: form.has('calibration'),
        ...(instrument ? { etag: instrument.jeton, reason: field(form, 'reason') } : {}),
      }, instrument?.id))
    }}>
      <label>{t('msaCode')}<input name="code" defaultValue={instrument?.code} required maxLength={128} /></label>
      <label>{t('msaDesignation')}<input name="designation" defaultValue={instrument?.designation ?? ''} required maxLength={128} /></label>
      <label>{t('msaType')}<input name="type" defaultValue={instrument?.type} required maxLength={128} /></label>
      <label>{t('msaResolution')}<input name="resolution" defaultValue={instrument?.resolution ?? ''} type="number" step="any" min="0" /></label>
      <label>{t('msaUnit')}<input name="unit" defaultValue={instrument?.unite ?? ''} maxLength={32} /></label>
      <label className="msa-check"><input name="msa" type="checkbox" defaultChecked={instrument?.msa_applicable ?? true} />{t('msaRequired')}</label>
      <label className="msa-check"><input name="calibration" type="checkbox" defaultChecked={instrument?.etalonnage_applicable ?? true} />{t('msaCalibrationRequired')}</label>
      {instrument && <label>{t('msaReason')}<input name="reason" required /></label>}
      <Button type="submit">{action}</Button>
    </form>
  </details>
}

function NewStudy({ data, context, openStudy, run }: { data: MsaData; context: AccessContext; openStudy: (id: string) => void; run: RunMsaAction }) {
  const { t } = useTranslation()
  const [method, setMethod] = useState('anova')
  return <details className="msa-card"><summary>{t('msaNewStudy')}</summary>
    <form className="msa-form" onSubmit={event => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      run(async () => openStudy(await createStudy(context, {
        title: field(form, 'title'), instrument: field(form, 'instrument'), revision: field(form, 'revision'),
        method, effect: timestamp(field(form, 'effect')), expiry: field(form, 'expiry') ? timestamp(field(form, 'expiry')) : null,
      })))
    }}>
      <label>{t('msaTitleField')}<input name="title" required maxLength={128} /></label>
      <label>{t('msaInstrument')}<select name="instrument" required defaultValue=""><option value="">{t('msaSelect')}</option>
        {data.instruments.filter(item => item.msa_applicable).map(item => <option key={item.id} value={item.id}>{item.code} · {item.designation}</option>)}</select></label>
      <label>{t('msaMethod')}<select value={method} onChange={event => setMethod(event.target.value)}>
        {['anova', 'moyenne_etendue', 'kappa'].map(value => <option value={value} key={value}>{t(`msa_${value}`)}</option>)}
      </select></label>
      <label>{t('msaCharacteristic')}<select key={method === 'kappa' ? 'attribute' : 'variable'} name="revision" required defaultValue="">
        <option value="">{t('msaSelect')}</option>{data.revisions.filter(item => (item.type === 'attribut') === (method === 'kappa'))
          .map(item => <option key={item.id} value={item.id}>{item.designation} · r{item.numero}</option>)}
      </select></label>
      <label>{t('msaEffect')}<input name="effect" type="datetime-local" required /></label>
      <label>{t('msaExpiry')}<input name="expiry" type="datetime-local" /></label>
      <Button type="submit">{t('msaNewStudy')}</Button>
    </form>
  </details>
}

export function MsaWorkspace({ context, userId, siteWrite }: { context: AccessContext; userId: string; siteWrite: { create: boolean; update: boolean } }) {
  const { t } = useTranslation()
  const [data, setData] = useState<MsaData>()
  const [view, setView] = useState<'instruments' | 'studies'>('instruments')
  const [instrument, setInstrument] = useState('')
  const [study, setStudy] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('msaAll')
  const [windowDays, setWindowDays] = useState(30)
  const [clock, setClock] = useState(Date.now)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ error?: unknown; saved?: boolean }>({})
  const [loadError, setLoadError] = useState(false)
  const { site_id: siteId, projet_id: projectId } = context
  useEffect(() => {
    let live = true
    void loadMsa(context).then(
      result => { if (live) { setData(result); setLoadError(false); setClock(Date.now()) } },
      () => { if (live) { setLoadError(true); setData(undefined) } },
    )
    return () => { live = false }
  }, [siteId, projectId, revision, context])
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])
  const run: RunMsaAction = (action, refresh = true) => {
    if (busy) return
    setBusy(true)
    setFeedback({})
    void Promise.resolve().then(action).then(() => {
      if (refresh) { setRevision(value => value + 1); setFeedback({ saved: true }) }
    }).catch((error: unknown) => setFeedback({ error })).finally(() => setBusy(false))
  }
  const openStudy = (id: string) => { setStudy(id); setView('studies') }
  const rows = data ? instrumentStates(data, clock, windowDays) : []
  const states = [
    { name: 'msaQualified', icon: ShieldCheck, count: rows.filter(row => row.state === 'msaQualified').length },
    { name: 'msaBlocked', icon: CircleAlert, count: rows.filter(row => row.state === 'msaBlocked').length },
    { name: 'msaCheck', icon: Activity, count: rows.filter(row => row.state === 'msaCheck').length },
    { name: 'msaUpcoming', icon: CalendarClock, count: rows.filter(row => row.upcoming).length },
    { name: 'msaExpired', icon: CalendarClock, count: rows.filter(row => row.expired).length },
  ]
  const visible = rows.filter(row => (filter === 'msaAll' || row.state === filter || (filter === 'msaUpcoming' && row.upcoming)
    || (filter === 'msaExpired' && row.expired))
    && [row.instrument.code, row.instrument.designation, row.instrument.type].some(value => value?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
  const selected = visible.find(row => row.instrument.id === instrument) ?? visible[0]
  const currentStudy = data?.studies.find(item => item.id === study) ?? data?.studies[0]
  return <section className="msa" aria-labelledby="msa-heading">
    <header className="msa-header"><div><p>{context.site}{context.projet && ` / ${context.projet}`}</p>
      <h1 id="msa-heading">{t('msaTitle')}</h1></div></header>
    {loadError ? <div className="msa-card" role="alert">{t('msaUnavailable')} <Button onClick={() => setRevision(value => value + 1)}>{t('retry')}</Button></div>
      : !data ? <p role="status">{t('loading')}</p> : <>
        <div className="msa-stats">{states.map(({ name, icon: Icon, count }) => <button type="button" key={name} className="msa-stat"
          aria-pressed={view === 'instruments' && filter === name} onClick={() => { setView('instruments'); setFilter(name) }}>
          <Icon size={19} aria-hidden="true" /><strong>{count}</strong><span>{t(name)}</span>
        </button>)}</div>
        <nav className="msa-nav" aria-label={t('msaTitle')}>
          <Button variant={view === 'instruments' ? 'default' : 'outline'} aria-pressed={view === 'instruments'} onClick={() => setView('instruments')}><Ruler />{t('msaInstruments')}</Button>
          <Button variant={view === 'studies' ? 'default' : 'outline'} aria-pressed={view === 'studies'} onClick={() => setView('studies')}><ClipboardList />{t('msaStudies')}</Button>
        </nav>
        {busy && <p role="status">{t('msaBusy')}</p>}
        {feedback.saved && <p role="status">{t('msaSaved')}</p>}
        {feedback.error !== undefined && <p role="alert">{displayError(feedback.error, t)} <Button variant="outline" onClick={() => setRevision(value => value + 1)}>{t('retry')}</Button></p>}
        <fieldset disabled={busy} className="msa-content">
          {view === 'instruments' ? <>
            {siteWrite.create && <InstrumentForm site={context.site_id} run={run} />}
            {!siteWrite.update && <p>{t('msaSitePermission')}</p>}
            <div className="msa-columns">
              <section className="msa-card">
                <h2>{t('msaInstruments')}</h2>
                <div className="msa-filter">
                  <label>{t('msaSearch')}<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
                  <label>{t('msaQualification')}<select value={filter} onChange={event => setFilter(event.target.value)}>
                    {['msaAll', ...states.map(item => item.name)].map(name => <option key={name} value={name}>{t(name)}</option>)}</select></label>
                  <label>{t('msaWindow')}<input type="number" min={0} max={365} value={windowDays}
                    onChange={event => setWindowDays(Math.min(365, Math.max(0, Number(event.target.value))))} /></label>
                </div>
                <ul className="msa-list">{visible.map(row => <li key={row.instrument.id}>
                  <button type="button" aria-pressed={row.instrument.id === selected?.instrument.id} onClick={() => setInstrument(row.instrument.id)}>
                    <span><strong>{row.instrument.code}</strong><small>{row.instrument.designation || row.instrument.type}</small></span>
                    <span className="msa-tag" data-state={row.state}>{t(row.state)}</span>
                  </button>
                </li>)}</ul>
                {!visible.length && <p>{t('msaEmpty')}</p>}
              </section>
              {selected && <InstrumentDetails key={selected.instrument.id} row={selected} data={data} canUpdate={siteWrite.update}
                openStudy={openStudy} run={run} site={context.site_id} />}
            </div>
          </> : !context.projet_id ? <p className="msa-card">{t('msaPickProject')}</p> : <>
            {can(context, 'msa', 'C') && <NewStudy data={data} context={context} openStudy={openStudy} run={run} />}
            <div className="msa-columns">
              <section className="msa-card"><h2>{t('msaStudies')}</h2>
                <ul className="msa-list">{data.studies.map(item => <li key={item.id}>
                  <button type="button" aria-pressed={item.id === currentStudy?.id} onClick={() => setStudy(item.id)}>
                    <span><strong>{item.title}</strong><small>{t(`msa_${item.methode}`, { defaultValue: item.methode })} · v{item.number}</small></span>
                    <span className="msa-tag">{t(`msa_${item.status}`)}</span>
                  </button>
                </li>)}</ul>
                {!data.studies.length && <p>{t('msaEmpty')}</p>}
              </section>
              {currentStudy && <MsaStudy key={`${currentStudy.id}:${currentStudy.etag}`} study={currentStudy} data={data}
                write={can(context, 'msa', 'U') && userId === currentStudy.author}
                validate={can(context, 'msa', 'V') && userId !== currentStudy.author}
                create={can(context, 'msa', 'C')} run={run} openStudy={openStudy} />}
            </div>
          </>}
        </fieldset>
      </>}
  </section>
}
