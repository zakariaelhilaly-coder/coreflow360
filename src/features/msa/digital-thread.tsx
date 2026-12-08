import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'

type Relations = {controls:{id:string;methode:string}[]; groups:{id:string;date_mesure:string}[];
  evidence:{element_id:string;version_document_id:string}[]}

export function DigitalThread({project,instrument,studies}:{project:string;instrument:string;studies:{id:string;revision_caracteristique_id:string;version_id?:string}[]}) {
  const {i18n}=useTranslation()
  const [data,setData]=useState<Relations|null>()
  const en=i18n.language?.startsWith('en')
  const l=(fr:string,english:string)=>en ? english : fr
  useEffect(()=>{
    let active=true
    const client=supabase
    async function load(){
      if(!client) throw new Error('Unavailable')
      if(!studies.length) return {controls:[],groups:[],evidence:[]}
      const revisions=[...new Set(studies.map(study=>study.revision_caracteristique_id))]
      const versions=studies.flatMap(study=>study.version_id ? [study.version_id] : [])
      const [controls,qualifications,evidence]=await Promise.all([
        client.from('ligne_controle').select('id,methode').eq('projet_id',project).eq('instrument_id',instrument)
          .in('revision_caracteristique_id',revisions).limit(50),
        client.from('qualification_sous_groupe').select('groupe_id').eq('instrument_id',instrument)
          .in('msa_id',studies.map(study=>study.id)).limit(50),
        versions.length ? client.from('preuve_ppap').select('element_id,version_document_id').eq('projet_id',project)
          .in('version_document_id',versions).limit(50) : Promise.resolve({data:[],error:null}),
      ])
      if(controls.error || qualifications.error || evidence.error) throw new Error('Unavailable')
      const ids=controls.data.map(item=>item.id)
      const qualified=qualifications.data.map(item=>item.groupe_id)
      const groups=ids.length && qualified.length ? await client.from('sous_groupe').select('id,date_mesure')
        .eq('projet_id',project).in('ligne_id',ids).in('id',qualified).limit(50) : {data:[],error:null}
      if(groups.error) throw new Error('Unavailable')
      return {controls:controls.data,groups:groups.data,evidence:evidence.data ?? []}
    }
    void load().then(value=>{if(active)setData(value)},()=>{if(active)setData(null)})
    return ()=>{active=false}
  },[instrument,project,studies])

  if(data===undefined) return <p role="status">{l('Recherche des liens autorisés…','Loading authorized links…')}</p>
  if(data===null) return <p role="status">{l('Liens indisponibles.','Links unavailable.')}</p>
  const sections=[
    [l('Contrôles du plan','Control plan checks'),data.controls.map(item=>({id:item.id,label:item.methode}))],
    [l('Sous-groupes SPC qualifiés','Qualified SPC subgroups'),data.groups.map(item=>({id:item.id,label:item.date_mesure}))],
    [l('Preuves PPAP directes','Direct PPAP evidence'),data.evidence.map(item=>({id:item.element_id,label:item.version_document_id}))],
  ] as const
  return <div>{sections.map(([title,items])=><section key={title}><h3>{title}</h3>
    {items.length ? <ul>{items.map(item=><li key={item.id}>{item.label} · <code>{item.id}</code></li>)}</ul>
      : <p>{l('Aucun lien accessible.','No accessible link.')}</p>}
  </section>)}</div>
}
