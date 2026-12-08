import { lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CreateStudy } from './create-study'
import { can, type AccessContext } from '@/services/permissions/access'
import { loadStudies, type Study } from './studies'
import { Overview } from './overview'

const CloudEditor=lazy(()=>import('./cloud-editor').then(module=>({default:module.CloudEditor})))

export function StudyList({ context }: { context: AccessContext }) {
  const { i18n } = useTranslation()
  const en=i18n.language.startsWith('en')
  const [studies, setStudies] = useState<Study[] | null>()
  const [selected, setSelected] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void loadStudies(context, controller.signal).then(
      rows => { if (!controller.signal.aborted) setStudies(rows) },
      () => { if (!controller.signal.aborted) setStudies(null) },
    )
    return () => controller.abort()
  }, [context, revision])

  if (!context.projet_id) return <p>{en?'Select a project.':'Sélectionnez un projet.'}</p>
  if (selected) return <Suspense fallback={<div className="am-skeleton" role="status" aria-label={en?'Loading study':'Chargement de l’étude'}/>}>
    <CloudEditor key={selected} studyId={selected} context={context} close={() => { setSelected(''); setRevision(value => value + 1) }} />
  </Suspense>
  const rows=studies?.map(row=>{
    const versions=[...row.document.version_document].sort((a,b)=>a.numero-b.numero)
    const latest=versions.at(-1)
    const snapshot=latest?.instantane?.amdec
    const risks=latest?.risque??[]
    return {
      id:row.id,title:row.document.libelle,type:row.type,
      versions:versions.map(version=>({number:version.numero,status:version.statut})),
      priorities:risks.length?risks.map(risk=>risk.ap):(snapshot?.risks.map(risk=>risk.ap)??[]),
      actions:snapshot?.actions??risks.flatMap(risk=>risk.action_amdec.map(action=>({state:action.etat,due:action.echeance}))),
      activity:versions.flatMap(version=>version.approbation.map(item=>item.date_decision)).sort().at(-1),
    }
  })
  return <Overview rows={studies===null?null:rows} project={context.projet??undefined} onOpen={setSelected}
    onRetry={()=>{setStudies(undefined);setRevision(value=>value+1)}}
    create={can(context,'amdec','C')?close=><CreateStudy project={context.projet_id!} onCreated={()=>{close();setRevision(value=>value+1)}}/>:undefined}
  />
}
