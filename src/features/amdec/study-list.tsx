import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CloudEditor } from './cloud-editor'
import { CreateStudy } from './create-study'
import { can, type AccessContext } from '@/services/permissions/access'
import { loadStudies, type Study } from './studies'

const labels = {
  fr: {
    title: 'Études AMDEC', search: 'Rechercher une étude', type: 'Type',
    all: 'Tous les types', loading: 'Chargement des études…',
    error: 'Impossible de charger les études.', empty: 'Aucune étude à afficher.', selectProject: 'Sélectionnez un projet.',
    brouillon: 'Brouillon', verification: 'Vérification', approuve: 'Approuvée', publie: 'Publiée',
  },
  en: {
    title: 'FMEA studies', search: 'Search studies', type: 'Type',
    all: 'All types', loading: 'Loading studies…',
    error: 'Could not load studies.', empty: 'No studies to display.', selectProject: 'Select a project.',
    brouillon: 'Draft', verification: 'Under review', approuve: 'Approved', publie: 'Published',
  },
}

export function StudyList({ context }: { context: AccessContext }) {
  const { i18n } = useTranslation()
  const copy = i18n.language.startsWith('en') ? labels.en : labels.fr
  const [studies, setStudies] = useState<Study[] | null>()
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState('')
  const [type, setType] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void loadStudies(context, controller.signal).then(
      rows => { if (!controller.signal.aborted) setStudies(rows) },
      () => { if (!controller.signal.aborted) setStudies(null) },
    )
    return () => controller.abort()
  }, [context, revision])

  const filtered = studies?.filter(study => (!type || study.type === type) &&
    study.document.libelle.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))

  if (!context.projet_id) return <p>{copy.selectProject}</p>

  if (selected) return <CloudEditor key={selected} studyId={selected} context={context} close={() => { setSelected(''); setRevision(value => value + 1) }} />

  return <section className="space-y-4" aria-labelledby="amdec-title">
    <h1 className="text-2xl font-semibold text-[#1F3A5F]" id="amdec-title">{copy.title}</h1>
    <div className="flex flex-wrap gap-4">
      <label className="grid gap-1">{copy.search}
        <input className="rounded-md border bg-white px-3 py-2" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <label className="grid gap-1">{copy.type}
        <select className="rounded-md border bg-white px-3 py-2" value={type} onChange={event => setType(event.target.value)}>
          <option value="">{copy.all}</option><option>DFMEA</option><option>PFMEA</option>
        </select>
      </label>
    </div>
    {can(context, 'amdec', 'C') && <CreateStudy project={context.projet_id} onCreated={() => setRevision(previous => previous + 1)} />}
    {studies === undefined && <p role="status">{copy.loading}</p>}
    {studies === null && <p role="alert">{copy.error}</p>}
    {filtered?.length === 0 && <p>{copy.empty}</p>}
    {filtered?.map(study => <article className="rounded-md border bg-white p-4" key={study.id}>
      <h2 className="font-semibold"><button className="workspace-link" onClick={() => setSelected(study.id)}>{study.document.libelle}</button></h2>
      <p>{study.type}</p>
      <ul>{[...study.document.version_document].sort((a, b) => b.numero - a.numero).map(version =>
        <li key={version.numero}>v{version.numero} · {copy[version.statut]}</li>)}</ul>
    </article>)}
  </section>
}
