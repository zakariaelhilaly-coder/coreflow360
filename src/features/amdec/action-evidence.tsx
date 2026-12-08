import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

export type Evidence = { id: string; name: string; size: number }
export type ActionChange = { id: string; date: string; actor: string; reason: string; before: unknown; after: unknown }
export type ActionFiles = {
  list: (version: string, action: string, signal: AbortSignal) => Promise<{ files: Evidence[]; history: ActionChange[] }>
  upload: (version: string, action: string, file: File) => Promise<void>
  download: (file: Evidence) => Promise<Blob>
}

export function ActionEvidence({ version, action, adapter, editable }: {
  version: string; action: string; adapter: ActionFiles; editable: boolean
}) {
  const { i18n } = useTranslation()
  const en = i18n.language === 'en'
  const [listing, setListing] = useState<{ files: Evidence[]; history: ActionChange[] }>()
  const [file, setFile] = useState<File>()
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void adapter.list(version, action, controller.signal).then(
      result => { if (!controller.signal.aborted) setListing(result) },
      () => { if (!controller.signal.aborted) setFailed(true) },
    )
    return () => controller.abort()
  }, [version, action, adapter, revision])

  async function run(task: () => Promise<void>) {
    setBusy(true); setFailed(false)
    try { await task() }
    catch { setFailed(true) }
    finally { setBusy(false) }
  }

  return <div className="am-rule">
    <h3>{en ? 'Evidence and action history' : 'Preuves et journal de l’action'}</h3>
    {failed && <p role="alert">{en ? 'Document or history unavailable.' : 'Document ou journal indisponible.'}</p>}
    {editable && <div className="am-actions"><label>{en ? 'Evidence file (10 MB max)' : 'Fichier de preuve (10 Mo max)'}
      <input type="file" onChange={event => setFile(event.target.files?.[0])} /></label>
      <button disabled={!file || busy} onClick={() => void run(async () => {
        if (!file || !file.size || file.size > 10_485_760) throw new Error('File size')
        await adapter.upload(version, action, file)
        setFile(undefined); setRevision(value => value + 1)
      })}>{en ? 'Attach evidence' : 'Joindre la preuve'}</button></div>}
    <ul>{listing?.files.map(item => <li key={item.id}><button disabled={busy} onClick={() => void run(async () => {
      const url = URL.createObjectURL(await adapter.download(item))
      const link = document.createElement('a')
      link.href = url; link.download = item.name; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    })}>{item.name} ({Math.ceil(item.size / 1024)} KB)</button></li>)}</ul>
    <ul>{listing?.history.map(change => <li key={change.id}><details>
      <summary>{new Date(change.date).toLocaleString(en ? 'en' : 'fr')} · {change.actor} · {change.reason}</summary>
      <label>{en ? 'Before' : 'Avant'}<pre className="overflow-auto">{JSON.stringify(change.before, null, 2)}</pre></label>
      <label>{en ? 'After' : 'Après'}<pre className="overflow-auto">{JSON.stringify(change.after, null, 2)}</pre></label>
    </details></li>)}</ul>
  </div>
}
