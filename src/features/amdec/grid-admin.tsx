import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { gridSchema, type Grid } from './model'
import { priorityGridSchema } from './risk-rating'
import { LibraryAdmin } from './library-admin'
import './amdec.css'

async function fetchGrids(project: string, signal: AbortSignal) {
  const { data, error } = await supabase!.rpc('amdec_catalogue_lire', { p_projet: project, p_type: 'PFMEA' }).abortSignal(signal)
  if (error) throw error
  return z.object({ grids: z.array(z.object({ id: z.guid(), version: z.number(), contenu: z.record(z.string(), z.unknown()) })) })
    .parse(data).grids.map(row => gridSchema.parse({ ...row.contenu, id: row.id, version: row.version }))
}

export function GridAdmin({ project }: { project: string }) {
  const { i18n } = useTranslation()
  const en = i18n.language === 'en'
  const [grids, setGrids] = useState<Grid[]>([])
  const [file, setFile] = useState<File>()
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void fetchGrids(project, controller.signal).then(
      value => { if (!controller.signal.aborted) setGrids(value) },
      () => { if (!controller.signal.aborted) setError(true) },
    )
    return () => controller.abort()
  }, [project, revision])

  async function mutate(id?: string) {
    setBusy(true); setError(false)
    try {
      const payload = id ? {} : priorityGridSchema.parse(JSON.parse(await file!.text()))
      const result = await supabase!.rpc('amdec_grille', {
        p_projet: project, p_donnees: payload, ...(id && { p_valider: id }),
      })
      if (result.error) throw result.error
      setRevision(value => value + 1)
    } catch { setError(true) }
    finally { setBusy(false) }
  }

  return <><div className="am-workspace"><section className="am-panel">
    <h2>{en ? 'AP grid administration' : 'Administration des grilles AP'}</h2>
    {error && <p role="alert">{en ? 'Grid operation failed.' : 'L’opération sur la grille a échoué.'}</p>}
    <div className="am-actions"><label>{en ? 'Grid file' : 'Fichier JSON'}
      <input type="file" accept=".json,application/json" onChange={event => setFile(event.target.files?.[0])} />
    </label><button disabled={!file || busy} onClick={() => void mutate()}>{en ? 'Import grid' : 'Importer la grille'}</button></div>
    <ul>{grids.map(grid => <li key={grid.id}>{grid.data.source} · v{grid.version} · {grid.status === 'validated'
      ? (en ? 'Validated' : 'Validée') : (en ? 'Pending' : 'En attente')}
      {grid.status === 'pending' && <button disabled={busy} onClick={() => void mutate(grid.id)}>
        {en ? 'Validate a new version' : 'Valider une nouvelle version'}</button>}</li>)}</ul>
  </section></div><LibraryAdmin project={project} /></>
}
