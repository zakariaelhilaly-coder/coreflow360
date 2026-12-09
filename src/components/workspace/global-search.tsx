import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, X } from 'lucide-react'

export type SearchEntry = { id: string; label: string; description: string; path: string; context?: string }

export function searchPage(entries: SearchEntry[], query: string, page: number, pageSize = 8) {
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const words = normalize(query).trim().split(/\s+/).filter(Boolean)
  const found = entries.filter(entry => words.every(word => normalize(entry.label + ' ' + entry.description).includes(word)))
  return { items: found.slice(page * pageSize, page * pageSize + pageSize), total: found.length }
}

export function GlobalSearch({ entries, onContext, en }: {
  entries: SearchEntry[]; onContext: (key: string) => void; en: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [ready, setReady] = useState('')
  const [page, setPage] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const title = useId()
  const label = en ? 'Global search' : 'Recherche globale'
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])
  useEffect(() => {
    const modal = dialog.current
    if (!open || !modal) return
    modal.showModal?.()
    input.current?.focus()
    return () => {
      modal.close?.()
      launcher.current?.focus()
    }
  }, [open])
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(query), 140)
    return () => window.clearTimeout(timer)
  }, [query])

  const result = searchPage(entries, ready, page)
  const close = () => { setOpen(false); setQuery(''); setReady(''); setPage(0) }
  return <><button ref={launcher} type="button" className="qn-button qn-search-launcher" onClick={() => setOpen(true)}>
    <Search size={17} aria-hidden="true" /><span>{label}</span><kbd>Ctrl K</kbd>
  </button>
    {open && <dialog ref={dialog} className="qn-search-dialog" aria-labelledby={title} onCancel={close}
      open={typeof HTMLDialogElement.prototype.showModal !== 'function' || undefined}>
      <div className="qn-dialog-header"><h2 id={title}>{label}</h2>
        <button type="button" className="qn-button" onClick={close} aria-label={en ? 'Close search' : 'Fermer la recherche'}><X size={17} /></button></div>
      <label className="qn-search-field"><Search size={17} aria-hidden="true" /><input ref={input} value={query}
        aria-label={en ? 'Search query' : 'Texte à rechercher'} maxLength={100}
        placeholder={en ? 'Project, document, route…' : 'Projet, document, route…'}
        onChange={event => { setQuery(event.target.value); setPage(0) }} /></label>
      {query !== ready ? <p role="status">{en ? 'Searching…' : 'Recherche…'}</p> : <>
        {result.total === 0 && <p className="qn-empty">{en ? 'No accessible results.' : 'Aucun résultat accessible.'}</p>}
        <ul className="qn-search-results">{result.items.map(item => <li key={item.id}><Link to={item.path} onClick={() => {
          if (item.context) onContext(item.context)
          close()
        }}><strong>{item.label}</strong><small>{item.description}</small></Link></li>)}</ul>
        {result.total > 8 && <div className="qn-pagination"><button type="button" className="qn-button" disabled={page === 0}
          onClick={() => setPage(value => value - 1)}>{en ? 'Previous' : 'Précédent'}</button>
          <span>{page + 1} / {Math.ceil(result.total / 8)}</span>
          <button type="button" className="qn-button" disabled={(page + 1) * 8 >= result.total}
            onClick={() => setPage(value => value + 1)}>{en ? 'Next' : 'Suivant'}</button></div>}
      </>}
    </dialog>}
  </>
}
