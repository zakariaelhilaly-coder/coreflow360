import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock3, Factory, LockKeyhole, QrCode, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { LocalStore } from '@/offline/local-store/contract'
import { unlockVault, type Vault } from '@/offline/local-store/vault'
import { openLocalStore } from '@/offline/local-store/open'
import { enqueue, retryTemporary, synchronize, type Transport } from '@/offline/sync/queue'
import type { Permit, QueueEntry, Scope } from '@/offline/sync/contracts'
import { PassportLabel, PassportScan } from '@/features/msa/smart-scan'
import { identifiesInstrument } from '@/features/msa/passport-format'
import { mayCapture, sameScope } from './provisional'
import type { Selections } from './service'
import './workshop.css'

const labels: Record<QueueEntry['state'], [string, string]> = {
  pending: ['En attente','Pending'], syncing: ['Synchronisation','Syncing'], confirmed: ['Confirmé','Confirmed'],
  conflict: ['Conflit','Conflict'], refused: ['Refusé','Refused'], temporary: ['Erreur temporaire','Temporary error'],
}

export function Workshop({ scope, online, transport, load, prepare, openStore = openLocalStore, demo = false }: {
  scope: Scope; online: boolean; transport: Transport; demo?: boolean;
  load: (scope: Scope, config: string | null, signal: AbortSignal) => Promise<Selections>;
  prepare: (scope: Scope, config: string, line: string, order: string, signal: AbortSignal) => Promise<Permit>;
  openStore?: () => Promise<LocalStore>;
}) {
  const { i18n } = useTranslation()
  const en = i18n.language?.startsWith('en') ?? false
  const t = (fr: string, english: string) => en ? english : fr
  const [catalogue, setCatalogue] = useState<Selections>()
  const [config, setConfig] = useState('')
  const [line, setLine] = useState('')
  const [order, setOrder] = useState('')
  const [issued, setIssued] = useState<{ permit: Permit; monotonic: number }>()
  const [identity, setIdentity] = useState('')
  const [identified, setIdentified] = useState(false)
  const [input, setInput] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [vault, setVault] = useState<Vault>()
  const [items, setItems] = useState<QueueEntry[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [clock, setClock] = useState(() => ({ wall: Date.now(), monotonic: performance.now() }))
  const [run, setRun] = useState(0)
  const preparation = useRef<AbortController | undefined>(undefined)
  const permit = issued?.permit
  const measuredNow = () => Math.max(Date.now(), issued
    ? Date.parse(issued.permit.evaluatedAt) + Math.floor(performance.now() - issued.monotonic) : 0)

  useEffect(() => {
    if (!online) return
    const controller = new AbortController()
    void load(scope, config || null, controller.signal).then(data => {
      if (!controller.signal.aborted) setCatalogue(data)
    }, () => {
      if (!controller.signal.aborted) setCatalogue(undefined)
    })
    return () => controller.abort()
  }, [scope, config, load, online])

  useEffect(() => {
    const timer = window.setInterval(() => setClock({ wall: Date.now(), monotonic: performance.now() }), 1000)
    return () => { window.clearInterval(timer); preparation.current?.abort() }
  }, [])

  useEffect(() => {
    if (!vault) return
    const controller = new AbortController()
    let processing = false
    async function refresh() {
      if (!vault || processing || controller.signal.aborted) return
      processing = true
      try {
        if (online) await synchronize(vault, transport, controller.signal)
        const list = await vault.list()
        if (!controller.signal.aborted) setItems(list.map(row => row.entry).sort((a,b) => b.payload.measuredAt.localeCompare(a.payload.measuredAt)))
      } catch {
        if (!controller.signal.aborted) setMessage('vault')
      } finally { processing = false }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 5000)
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [vault, online, transport, run])

  function clearContext() {
    preparation.current?.abort()
    setIssued(undefined)
    setIdentity('')
    setIdentified(false)
    setMessage('')
  }
  async function verify() {
    clearContext()
    if (!online || !config || !line || !order) return
    const controller = new AbortController()
    preparation.current = controller
    setBusy(true)
    try {
      const proof = await prepare(scope, config, line, order, controller.signal)
      if (controller.signal.aborted) return
      if (!sameScope(scope, proof.scope) || proof.configuration !== config || proof.line !== line || proof.order !== order) {
        throw new Error('scope-mismatch')
      }
      setIssued({ permit: proof, monotonic: performance.now() })
    } catch {
      if (!controller.signal.aborted) setMessage('proof')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  async function unlock() {
    setMessage('')
    setBusy(true)
    try {
      const opened = await unlockVault(await openStore(), scope, passphrase)
      const entries = await opened.list()
      setItems(entries.map(row => row.entry))
      setVault(opened)
    } catch { setMessage('vault') }
    finally { setPassphrase(''); setBusy(false) }
  }
  async function capture() {
    if (!vault || !permit || !identified) return
    const values = input.trim().split(/[;\s]+/).filter(Boolean).map(value => Number(value.replace(',', '.')))
    const sample = ['Xbar-R','Xbar-S','I-MR'].includes(permit.chart) ? values
      : values.length === 2 ? { count: values[0], size: values[1] } : null
    setMessage('')
    setBusy(true)
    try {
      const entry = await enqueue(vault, permit, sample, measuredNow())
      setItems(previous => [entry, ...previous])
      setInput('')
      setRun(value => value + 1)
    } catch { setMessage('measurement') }
    finally { setBusy(false) }
  }
  const valid = permit && mayCapture(permit, scope, Math.max(clock.wall, Date.parse(permit.evaluatedAt)
    + Math.floor(Math.max(0, clock.monotonic - issued.monotonic))))
  const notices: Record<string, string> = {
    proof: t('Sélection ou preuve indisponible pour ce périmètre.','Selection or proof unavailable in this scope.'),
    vault: t('Coffre inaccessible. Vérifiez la phrase secrète ou le stockage local.','Vault unavailable. Check the passphrase or local storage.'),
    measurement: t('Saisie non enregistrée. Vérifiez les valeurs, le coffre et la validité de la qualification.','Reading was not saved. Check values, vault and qualification.'),
    qr: t('Instrument différent ou indisponible dans ce périmètre.','Different gauge or unavailable in this scope.'),
  }
  return <div className="mobile-workshop">
    <div className="mobile-status"><span className="qn-badge">{online ? t('Réseau disponible','Online') : t('Hors ligne','Offline')}</span>
      {demo && <span className="qn-badge">{t('Démonstration · confirmations fictives','Demo · simulated confirmations')}</span>}</div>
    {message && <p role="alert" className="qn-alert">{notices[message]}</p>}
    <div className="mobile-grid">
      <section className="qn-card"><h2><Factory size={18} />{t('Poste et consignes','Station and work instructions')}</h2>
        <div className="mobile-fields">
          <label>{t('Poste / caractéristique','Station / characteristic')}
            <select value={config} disabled={!online || busy} onChange={event => {
              clearContext(); setConfig(event.target.value); setLine(''); setCatalogue(undefined)
            }}><option value="">{t('Choisir une configuration','Choose a configuration')}</option>
              {catalogue?.configs.filter(item => item.active).map(item =>
                <option key={item.id} value={item.id}>{item.revision} · {item.chart} · {item.station.slice(0, 8)}</option>)}</select>
          </label>
          <label>{t('Ligne applicable','Applicable control line')}<select value={line} disabled={!online || busy}
            onChange={event => { clearContext(); setLine(event.target.value) }}>
            <option value="">{t('Choisir une ligne','Choose a line')}</option>
            {catalogue?.lines.map(item => <option key={item.id} value={item.id}>{item.label} · {item.method}</option>)}</select></label>
          <label>{t('Ordre de fabrication','Production order')}<select value={order} disabled={!online || busy}
            onChange={event => { clearContext(); setOrder(event.target.value) }}>
            <option value="">{t('Choisir un ordre','Choose an order')}</option>
            {catalogue?.orders.map(item => <option key={item.id} value={item.id}>{item.code}</option>)}</select></label>
        </div>
        <button type="button" className="qn-button" disabled={!online || !config || !line || !order || busy}
          onClick={() => void verify()}>{t('Vérifier la qualification','Check qualification')}</button>
        {!catalogue && online && <p className="qn-muted">{t('Sélections serveur indisponibles ou en cours de chargement.',
          'Server selections unavailable or loading.')}</p>}
        {permit && <dl><dt>{t('Caractéristique et révision','Characteristic and revision')}</dt><dd>{permit.characteristic} · {permit.revision}</dd>
          {permit.frequency && <><dt>{t('Fréquence','Frequency')}</dt><dd>{permit.frequency}</dd></>}
          <dt>{t('Réaction prévue','Reaction instruction')}</dt><dd>{permit.reaction}</dd>
          <dt>{t('Méthode et domaine','Method and domain')}</dt><dd>{permit.method} · {permit.domain}</dd></dl>}
        {!demo && <Link to="/espace/spc">{t('Ouvrir les alertes et réactions SPC','Open SPC alerts and reactions')}</Link>}
      </section>
      <section className="qn-card"><h2><QrCode size={18} />{t('Passeport instrument','Gauge passport')}</h2>
        {permit ? <>
          <strong>{permit.instrumentCode}</strong>
          <p role="status" className="qn-badge" data-tone={valid ? undefined : 'critical'}>{valid ? t('Preuve autorisée pour cette saisie',
            'Evidence valid for this capture') : t('Qualification inutilisable','Qualification unavailable for capture')}</p>
          <dl><dt>{t('Verdict serveur','Server verdict')}</dt><dd>{permit.qualification.status} · {permit.qualification.reason}</dd>
            <dt>{t('Étalonnage jusqu’au','Calibration expires')}</dt><dd>{permit.qualification.calibrationExpiresAt ?? '—'}</dd>
            <dt>{t('Étude jusqu’au','Study expires')}</dt><dd>{permit.qualification.studyExpiresAt ?? '—'}</dd>
            {permit.qualification.restrictions && <><dt>{t('Restrictions','Restrictions')}</dt><dd>{permit.qualification.restrictions}</dd></>}
          </dl>
          {demo && <PassportLabel id={permit.instrument} code={permit.instrumentCode} en={en} />}
          <PassportScan en={en} found={id => {
            const match = id === permit.instrument
            setIdentified(match)
            if (match) setIdentity(permit.instrumentCode)
            return match
          }} />
          <form className="mobile-fields" onSubmit={event => {
            event.preventDefault()
            const match = identifiesInstrument(identity, { id: permit.instrument, code: permit.instrumentCode })
            setIdentified(match); setMessage(match ? '' : 'qr')
          }}>
            <label>{t('Code instrument ou texte QR','Instrument code or QR text')}
              <input value={identity} maxLength={100} onChange={event => { setIdentity(event.target.value); setIdentified(false) }} /></label>
            <button type="submit" className="qn-button">{t('Identifier','Identify')}</button>
          </form>
          {identified && <p role="status">{t('Instrument identifié','Instrument identified')}</p>}
        </> : <p className="qn-muted">{t('Chargez les consignes et la qualification pour identifier un instrument.',
          'Load instructions and qualification to identify a gauge.')}</p>}
      </section>
      <section className="qn-card"><h2><LockKeyhole size={18} />{t('Saisie protégée','Protected capture')}</h2>
        {vault ? <>
          <p className="qn-muted">{t('Coffre déverrouillé pour ce compte et ce projet.','Vault unlocked for this account and project.')}</p>
          <label>{t('Mesures séparées par espaces ou points-virgules','Readings separated by spaces or semicolons')}
            <input value={input} maxLength={12000} inputMode="text" onChange={event => setInput(event.target.value)} /></label>
          {permit && <p className="qn-muted">{['Xbar-R','Xbar-S','I-MR'].includes(permit.chart)
            ? t('Effectif attendu : ','Expected sample size: ') + permit.size : t('Saisir le compteur puis l’effectif.','Enter count, then sample size.')}</p>}
          <button type="button" className="qn-primary" disabled={!valid || !identified || !input.trim() || busy}
            onClick={() => void capture()}>{t('Enregistrer le résultat provisoire','Save provisional result')}</button>
        </> : <form className="mobile-fields" onSubmit={event => { event.preventDefault(); void unlock() }}>
          <label>{t('Phrase secrète du coffre','Vault passphrase')}<input type="password" minLength={12} maxLength={128}
            required autoComplete="off" value={passphrase} onChange={event => setPassphrase(event.target.value)} /></label>
          <small>{t('Utilisez une phrase unique d’au moins 12 caractères. Elle est requise pour récupérer les mesures.',
            'Use a unique passphrase of at least 12 characters. It is required to recover readings.')}</small>
          <button type="submit" className="qn-button" disabled={busy}>{t('Ouvrir le coffre','Unlock vault')}</button>
        </form>}
      </section>
    </div>
    <section className="qn-card"><h2><Clock3 size={18} />{t('File de synchronisation','Sync queue')}</h2>
      {vault && <button className="qn-button" type="button" disabled={!online || busy}
        onClick={() => { void retryTemporary(vault).then(() => setRun(value => value + 1), () => setMessage('vault')) }}>
        <RefreshCw size={15} />{t('Relancer la synchronisation','Retry synchronization')}</button>}
      {items.length ? <ul className="mobile-queue">{items.map(entry => <li key={entry.payload.syncId}>
        <div><strong>{entry.permit.characteristic} · {entry.provisional.toPrecision(6)}</strong>
          <small>{entry.payload.measuredAt} · {entry.payload.syncId}</small>{entry.detail && <small>{entry.detail}</small>}
          {!!entry.provisionalSignals?.length && <small>{t('Signal local provisoire','Provisional local signal')} · {entry.provisionalSignals.join(', ')}</small>}</div>
        <span className="qn-badge" data-tone={['conflict','refused'].includes(entry.state) ? 'critical' : undefined}>
          {demo && entry.state === 'confirmed' ? t('Confirmé fictivement','Simulated confirmation') : labels[entry.state][en ? 1 : 0]}</span>
      </li>)}</ul> : <p className="qn-empty">{vault ? t('Aucune mesure dans ce périmètre.','No readings in this scope.')
        : t('Déverrouillez le coffre pour retrouver les mesures.','Unlock the vault to recover readings.')}</p>}
    </section>
  </div>
}
