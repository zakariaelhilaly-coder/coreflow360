import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useTranslation } from 'react-i18next'
import '@/i18n'
import '@/index.css'
import type { Article } from '@/features/amdec/articles'
import type { ActionChange, ActionFiles } from '@/features/amdec/action-evidence'
import { AmdecEditor } from '@/features/amdec/editor'
import { demoActors, demoGrids, demoLibrary, demoReferences, demoStudies } from '@/features/amdec/demo'
import { emptyContent, workflow } from '@/features/amdec/model'

export function Preview() {
  const { i18n } = useTranslation()
  const en = i18n.language === 'en'
  const [studies, setStudies] = useState(() => structuredClone(demoStudies))
  const [articles, setArticles] = useState<Article[]>([])
  const [library, setLibrary] = useState(() => structuredClone(demoLibrary))
  const [validated, setValidated] = useState<string[]>([])
  const [grids, setGrids] = useState(() => structuredClone(demoGrids))
  const [studyId, setStudyId] = useState(studies[0].id)
  const [actor, setActor] = useState(demoActors[0])
  const fileStore = useRef(new Map<string, { key: string; file: File }>())
  const journal = useRef(new Map<string, ActionChange[]>())
  const files: ActionFiles = {
    async list(version, action) {
      const key = version + '/' + action
      return {
        files: Array.from(fileStore.current).filter(([, value]) => value.key === key)
          .map(([id, value]) => ({ id, name: value.file.name, size: value.file.size })),
        history: journal.current.get(key) ?? [],
      }
    },
    async upload(version, action, file) {
      const key = version + '/' + action
      const id = crypto.randomUUID()
      fileStore.current.set(id, { key, file })
      journal.current.set(key, [{ id, date: new Date().toISOString(), actor,
        reason: en ? 'Evidence' : 'Preuve', before: null, after: { name: file.name, size: file.size } }, ...(journal.current.get(key) ?? [])])
    },
    async download(file) {
      const result = fileStore.current.get(file.id)?.file
      if (!result) throw new Error('Unknown file')
      return result
    },
  }
  const current = studies.find(item => item.id === studyId)!
  const references = current.type === 'PFMEA' ? demoReferences : { ...demoReferences, operations: [], edges: [] }

  return <main className="am-preview">
    <div className="am-workspace !pb-0"><div className="am-actions">
      <span className="am-chip">{en ? 'Fictional data · local preview' : 'Données fictives · aperçu local'}</span>
      <label>{en ? 'Study' : 'Étude'}<select value={studyId} onChange={event => setStudyId(event.target.value)}>
        {studies.map(study => <option key={study.id} value={study.id}>{study.type} · {study.title}</option>)}
      </select></label>
      <label>{en ? 'Simulated actor' : 'Acteur simulé'}<select value={actor} onChange={event => setActor(event.target.value)}>
        {demoActors.map(person => <option key={person}>{person}</option>)}</select></label>
      <button onClick={() => void i18n.changeLanguage(en ? 'fr' : 'en')}>{en ? 'Français' : 'English'}</button>
      <button onClick={() => {
        const id = crypto.randomUUID()
        setStudies(rows => [...rows, { id, title: en ? 'New valve study' : 'Nouvelle étude vanne', type: current.type,
          versions: [{ id: crypto.randomUUID(), number: 1, author: actor, status: 'brouillon', content: emptyContent(), history: [] }] }])
        setStudyId(id)
      }}>{en ? 'New draft' : 'Nouveau brouillon'}</button>
    </div></div>
    <AmdecEditor key={current.id} study={current} references={references} library={library} grids={grids} actor={actor}
      canEdit canValidate canManage preview files={files} articles={articles}
      onArticle={async entry => {
        setArticles(rows => [...rows, { ...entry, id: crypto.randomUUID(), revision: 1 + Math.max(0,
          ...rows.filter(row => row.titre === entry.titre && row.genre === entry.genre).map(row => row.revision)) }])
      }}
      findings={current.type === 'PFMEA' ? [{ id: 'demo-ecart', label: en ? 'NC-014 · Diameter drift on lot V-024' : 'NC-014 · Dérive du diamètre sur le lot V-024' }] : []}
      onSave={async (id, content) => {
        if (current.versions.at(-1)?.id !== id || current.versions.at(-1)?.status !== 'brouillon') throw new Error('Locked')
        const originals = current.versions.at(-1)!.content.actions
        for (const after of content.actions) {
          const before = originals.find(action => action.id === after.id)
          if (JSON.stringify(before) === JSON.stringify(after)) continue
          const key = id + '/' + after.id
          journal.current.set(key, [{ id: crypto.randomUUID(), date: new Date().toISOString(), actor,
            reason: before ? (en ? 'Modification' : 'Modification') : (en ? 'Creation' : 'Création'),
            before: before ?? null, after }, ...(journal.current.get(key) ?? [])])
        }
        setStudies(rows => rows.map(study => study.id !== current.id ? study : {
          ...study, versions: study.versions.map(version => version.id === id ? { ...version, content } : version),
        }))
      }}
      onWorkflow={async (id, action) => {
        const active = current.versions.at(-1)!
        if (active.id !== id) throw new Error('Locked')
        const next = workflow(active, action, actor)
        setStudies(rows => rows.map(study => study.id !== current.id ? study : {
          ...study, versions: action === 'revise' ? [...study.versions, next] :
            study.versions.map(version => version.id === id ? next : version),
        }))
      }}
      onGrid={async grid => {
        if (grid.status === 'pending') { setGrids(rows => [...rows, grid]); return }
        if (validated.includes(grid.id)) throw new Error('Already validated')
        setValidated(rows => [...rows, grid.id])
        setGrids(rows => [...rows, { ...grid, id: crypto.randomUUID(),
          version: Math.max(...rows.filter(row => row.data.source === grid.data.source).map(row => row.version)) + 1 }])
      }}
      onLibrary={async entry => { setLibrary(rows => [...rows, entry]) }} />
  </main>
}

createRoot(document.getElementById('root')!).render(<Preview />)
