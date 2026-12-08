import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

const kinds = ['mode', 'effet', 'cause', 'controle', 'action'] as const
export type Article = { id: string; genre: typeof kinds[number]; titre: string; revision: number; texte: string }
export type NewArticle = Pick<Article, 'genre' | 'titre' | 'texte'>

export function Articles({ rows, publish }: { rows: Article[]; publish?: (entry: NewArticle) => Promise<void> }) {
  const { i18n } = useTranslation()
  const en = i18n.language === 'en'
  const [query,setQuery]=useState('')
  const [source, setSource] = useState<Article>()
  const [kind, setKind] = useState<Article['genre']>('mode')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const labels = en ? ['Failure mode', 'Effect', 'Cause', 'Control', 'Action'] : ['Mode', 'Effet', 'Cause', 'Contrôle', 'Action']

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!publish || busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true); setFailed(false)
    try {
      await publish({ genre: kind, titre: String(data.get('title')), texte: String(data.get('text')) })
      setSource(undefined)
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }

  return <section className="am-rule">
    <h3>{en ? 'Independent FMEA library' : 'Articles de bibliothèque AMDEC'}</h3>
    <label>{en ? 'Article type' : 'Type d’article'}<select value={kind} onChange={event => {
      setKind(event.target.value as Article['genre']); setSource(undefined)
    }}>{kinds.map((value, index) => <option value={value} key={value}>{labels[index]}</option>)}</select></label>
    <label>{en?'Search in category':'Rechercher dans la catégorie'}
      <input type="search" value={query} onChange={event=>setQuery(event.target.value)} /></label>
    <ul className="am-library-list">{rows.filter(row => row.genre === kind && (row.titre+' '+row.texte).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map(row => <li key={row.id}>
      <details><summary><strong>{row.titre}</strong> <span className="am-chip">v{row.revision}</span></summary><p>{row.texte}</p></details>{publish && <> <button onClick={() => setSource(row)}>{en ? 'New revision' : 'Réviser'}</button></>}
    </li>)}</ul>
    {publish && <form key={kind + (source?.id ?? '')} onSubmit={submit} className="am-grid">
      <label>{en ? 'Title' : 'Intitulé'}<input name="title" maxLength={200} defaultValue={source?.titre} required /></label>
      <label>{en ? 'Text' : 'Texte'}<input name="text" maxLength={200} defaultValue={source?.texte} required /></label>
      <div className="am-actions"><button disabled={busy}>{en ? 'Publish entry' : 'Publier l’article'}</button></div>
    </form>}
    {failed && <p role="alert">{en ? 'Could not publish.' : 'Publication impossible.'}</p>}
  </section>
}
