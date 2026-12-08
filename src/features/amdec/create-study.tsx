import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { createStudy, loadProcesses } from './studies'

const fr = {
  heading: 'Nouvelle étude', name: 'Intitulé', scope: 'Périmètre', type: 'Type',
  process: 'Processus du projet', choose: 'Sélectionnez un processus',
  save: 'Créer le brouillon', saving: 'Création…', error: 'La création a échoué.',
  processError: 'Impossible de charger les processus.',
}

const en: typeof fr = {
  heading: 'New study', name: 'Title', scope: 'Scope', type: 'Type',
  process: 'Project process', choose: 'Select a process',
  save: 'Create draft', saving: 'Creating…', error: 'Could not create the study.',
  processError: 'Could not load project processes.',
}

export function CreateStudy({ project, onCreated }: { project: string; onCreated: () => void }) {
  const { i18n } = useTranslation()
  const copy = i18n.language.startsWith('en') ? en : fr
  const [type, setType] = useState('DFMEA')
  const [processes, setProcesses] = useState<Awaited<ReturnType<typeof loadProcesses>> | null>()
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (type !== 'PFMEA') return
    const controller = new AbortController()
    void loadProcesses(project, controller.signal).then(
      options => { if (!controller.signal.aborted) setProcesses(options) },
      () => { if (!controller.signal.aborted) setProcesses(null) },
    )
    return () => controller.abort()
  }, [project, type])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const data = new FormData(form)
    setSaving(true)
    setFailed(false)
    try {
      await createStudy(project, {
        type, title: data.get('title'), scope: data.get('scope'),
        process: data.get('process') || undefined,
      })
      form.reset()
      onCreated()
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return <form onSubmit={submit} className="rounded-md border bg-white p-4">
    <h2 className="font-semibold">{copy.heading}</h2>
    <fieldset disabled={saving} className="grid gap-3">
      <label className="grid gap-1">{copy.name}<input name="title" className="rounded border p-2" required maxLength={200} /></label>
      <label className="grid gap-1">{copy.scope}<textarea name="scope" className="rounded border p-2" required maxLength={4000} /></label>
      <label className="grid gap-1">{copy.type}
        <select value={type} onChange={event => setType(event.target.value)} className="rounded border p-2">
          <option>DFMEA</option><option>PFMEA</option>
        </select>
      </label>
      {type === 'PFMEA' && <label className="grid gap-1">{copy.process}
        <select name="process" required defaultValue="" className="rounded border p-2">
          <option value="">{copy.choose}</option>
          {processes?.map(process => <option key={process.id} value={process.id}>{process.libelle}</option>)}
        </select>
      </label>}
      {type === 'PFMEA' && processes === null && <p role="alert">{copy.processError}</p>}
      {failed && <p role="alert">{copy.error}</p>}
      <Button type="submit" className="justify-self-start" disabled={saving || (type === 'PFMEA' && !processes?.length)}>
        {saving ? copy.saving : copy.save}
      </Button>
    </fieldset>
  </form>
}
