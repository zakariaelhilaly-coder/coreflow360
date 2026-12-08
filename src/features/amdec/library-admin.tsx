import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { articlesSchema } from './article-contract'
import { Articles, type Article } from './articles'

export function LibraryAdmin({ project }: { project: string }) {
  const { i18n } = useTranslation()
  const [type, setType] = useState('PFMEA')
  const [revision, setRevision] = useState(0)
  const [entries, setEntries] = useState<{ type: string; rows: Article[] }>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void supabase!.rpc('amdec_entrees', { p_projet: project, p_type: type }).abortSignal(controller.signal).then(result => {
      if (controller.signal.aborted) return
      const parsed=articlesSchema.safeParse(result.data)
      if (result.error || !parsed.success) setFailed(true)
      else setEntries({ type, rows: parsed.data })
    })
    return () => controller.abort()
  }, [project, type, revision])

  return <div className="am-workspace"><section className="am-panel">
    <label>{i18n.language === 'en' ? 'Study type' : 'Type d’étude'}<select value={type} onChange={event => { setFailed(false); setType(event.target.value) }}>
      <option>PFMEA</option><option>DFMEA</option>
    </select></label>
    {failed && <p role="alert">{i18n.language === 'en' ? 'Library unavailable.' : 'Bibliothèque indisponible.'}</p>}
    {entries?.type === type && <Articles key={type} rows={entries.rows} publish={async article => {
      const result = await supabase!.rpc('amdec_entree_publier', { p_projet: project, p_type: type,
        p_genre: article.genre, p_titre: article.titre, p_texte: article.texte })
      if (result.error) throw result.error
      setRevision(previous => previous + 1)
    }} />}
  </section></div>
}
