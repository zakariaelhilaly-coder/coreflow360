import {apqpErrorMessage} from './apqp-template'
import { planTimings } from './apqp-planning'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { can, type AccessContext } from '@/services/permissions/access'
import { apqpCall, loadImpact, type APQPData, type APQPProject, type APQPRevision } from '@/features/apqp/apqp-service'

type Values = Record<string, unknown>
type Save = (action: string, id: string | null, data: Values) => Promise<unknown>
type Option = { id: string; label: string }
const closed = new Set(['termine','approuve','publie'])
const statuses = (values: string[]) => values.map(id => ({id,label:id}))
const nullable = (value: FormDataEntryValue | undefined) => value ? String(value) : null
function locale(language:string) {
  return (fr:string,en:string)=>language.startsWith('en')?en:fr
}
function Pick({name,label,options,value,required=false}:{name:string;label:string;options:Option[];value?:string|null;required?:boolean}) {
  return <label>{label}<select name={name} defaultValue={value??''} required={required}>
    <option value="">—</option>{options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
  </select></label>
}
function Field({name,label,value,type='text',required=false}:{name:string;label:string;value?:string|number|null;type?:string;required?:boolean}) {
  return <label>{label}<input name={name} type={type} defaultValue={value??''} required={required} maxLength={160} step={type==='number'?'any':undefined}/></label>
}
function Editor({title,children,submit}:{title:string;children:ReactNode;submit:(fields:Record<string,FormDataEntryValue>)=>Promise<unknown>}) {
  const {i18n}=useTranslation()
  const t=locale(i18n.language)
  const [busy,setBusy]=useState(false)
  const [feedback,setFeedback]=useState('')
  async function run(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields=Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true);setFeedback('')
    try {await submit(fields);setFeedback(t('Enregistré','Saved'))}
    catch(error) {setFeedback(apqpErrorMessage(error,i18n.language.startsWith('en')))}
    finally{setBusy(false)}
  }
  return <details className="apqp-operation"><summary>{title}</summary><form onSubmit={run}>
    <fieldset disabled={busy} className="apqp-form-grid">{children}</fieldset>
    <Button className="apqp-primary-action" type="submit" disabled={busy}>{t('Enregistrer','Save')}</Button>
    {feedback && <small role="status">{feedback}</small>}
  </form></details>
}
const proposal = (fields:Record<string,FormDataEntryValue>) => ({
  ...fields, owner:nullable(fields.owner), start:nullable(fields.start), due:nullable(fields.due), end:nullable(fields.end),
})
const toOptions=(owners:Record<string,string>)=>Object.entries(owners).map(([id,label])=>({id,label}))
const checks = (value:unknown):{label:string;done:boolean}[] => Array.isArray(value) ? value.flatMap(x =>
  typeof x?.label==='string' ? [{label:x.label,done:x.done===true||x.completed===true}] : []) : []

function RevisionFields({row}:{row?:APQPRevision}) {
  const {i18n}=useTranslation();const t=locale(i18n.language)
  return <>
    <Field name="label" label={t('Désignation','Name')} value={row?.designation} required/>
    <Pick name="category" label={t('Catégorie','Category')} options={statuses(['CC','SC','KC'])} value={row?.categorie} required/>
    <Field name="symbol" label={t('Symbole client','Customer symbol')} value={row?.symbole_client}/>
    <Pick name="kind" label={t('Type','Type')} options={[{id:'variable',label:'Variable'},{id:'attribut',label:t('Attribut','Attribute')}]} value={row?.type??'variable'} required/>
    <Field name="unit" label={t('Unité (variable)','Unit (variable)')} value={row?.unite}/>
    <Field name="criterion" label={t('Critère (attribut)','Criterion (attribute)')} value={row?.critere_attribut}/>
    <Field name="nominal" label="Nominal" type="number" value={row?.nominal}/>
    <Field name="lower" label="LSL" type="number" value={row?.lsl}/>
    <Field name="upper" label="USL" type="number" value={row?.usl}/>
  </>
}
function revisionValues(fields:Record<string,FormDataEntryValue>) {
  return {...fields,nominal:nullable(fields.nominal),lower:nullable(fields.lower),upper:nullable(fields.upper)}
}
function Impact({id}:{id:string}) {
  const {i18n}=useTranslation();const t=locale(i18n.language)
  const [rows,setRows]=useState<Awaited<ReturnType<typeof loadImpact>>>()
  const [failed,setFailed]=useState(false)
  return <div className="apqp-operation">
    <Button variant="outline" onClick={()=>{setFailed(false);void loadImpact(id).then(setRows,()=>setFailed(true))}}>Characteristic Impact Explorer</Button>
    {failed&&<p role="alert">{t('Impacts indisponibles','Impact unavailable')}</p>}
    {rows&&<ul>{rows.length ? rows.map(r=><li key={r.module+r.revision}>{r.module} · v{r.revision} · {r.liens} {t('lien(s) visible(s)','visible link(s)')}</li>)
      :<li>{t('Aucun lien visible dans votre périmètre.','No links visible in your scope.')}</li>}</ul>}
  </div>
}

export function ProjectOperations({data,project,view,context,refresh}:{data:APQPData;project:APQPProject;view:string;context:AccessContext;refresh:()=>void}) {
  const {i18n}=useTranslation();const t=locale(i18n.language)
  const catalogue=data.catalogue!
  const planningStatus=[
    {id:'planifie',label:t('Planifié','Planned')},{id:'en_cours',label:t('En cours','In progress')},{id:'termine',label:t('Terminé','Complete')},
  ]
  const editable=can(context,'apqp','U')
  const review=can(context,'apqp','V')
  const save:Save=async(action,id,payload)=>{await apqpCall('apqp_modifier',{p_projet:project.id,p_action:action,p_id:id,p_data:payload});refresh()}
  const phases=data.phases.filter(p=>p.projet_id===project.id)
  const deliverables=data.deliverables.filter(p=>p.projet_id===project.id)
  const options=phases.map(p=>({id:p.id,label:p.libelle}))
  const owners = toOptions(catalogue.owners)
  const phasePick=<Pick name="phase" label={t('Phase','Phase')} options={options} required/>
  const deps=catalogue.dependencies.filter(d=>d.projet_id===project.id)
  const {path,timings}=planTimings(phases,deps)
  if(view==='overview') return <>
    {editable&&<Editor title={t('Modifier le projet','Edit project')} submit={f=>save('projet',project.id,{...proposal(f),expected:project.apqp_revision})}>
      <Field name="label" label={t('Nom du projet','Project name')} value={project.titre_apqp??project.client} required/>
      <Field name="client" label={t('Client','Customer')} value={project.client} required/>
      <Pick name="owner" label={t('Responsable','Owner')} options={owners} value={project.responsable_id}/>
      <Pick name="status" label={t('Statut','Status')} options={statuses(['brouillon','actif','termine','suspendu'])} value={project.statut} required/>
      <Field name="start" label={t('Début prévu','Planned start')} type="date" value={project.debut_prevu}/>
      <Field name="due" label={t('Échéance','Due date')} type="date" value={project.echeance}/>
    </Editor>}
    {context.projet_id===project.id&&can(context,'processus','U')&&<ReferenceForms context={context} data={data} refresh={refresh} operations/>}
  </>
  if(view==='plan') return <section className="apqp-operation">
    <h3>Smart Planning</h3>
    {deps.length>0&&<ul className="apqp-dependency-graph" aria-label={t('Dépendances de phases','Phase dependencies')}>{deps.map(d=>
      <li key={d.avant+d.apres} className={path.some((id,index)=>id===d.avant&&path[index+1]===d.apres)?'critical':''}>
        {[d.avant,d.apres].map((id,index)=>{
          const timing=timings.get(id)
          return <span key={id} className="apqp-dependency-node">
            {index===1&&<span aria-hidden="true">→ </span>}{options.find(o=>o.id===id)?.label}
            {timing&&<small>{timing.duration} {t('j','d')} · {t('Marge','Slack')} {timing.slack} {t('j','d')}</small>}
          </span>
        })}
      </li>)}</ul>}
    <p>{path.length ? t('Chemin critique estimé','Estimated critical path')+' · '+path.map(id=>options.find(p=>p.id===id)?.label).join(' → ')
      : t('Renseignez les dates et les dépendances pour calculer un chemin critique.','Enter dates and dependencies to calculate a critical path.')}</p>
    {editable&&<>
      <Editor title={t('Déclarer une dépendance','Declare a dependency')} submit={f=>save('dependance',String(f.before),{after:f.after})}>
        <Pick name="before" label={t('Prédécesseur','Predecessor')} options={options} required/>
        <Pick name="after" label={t('Successeur','Successor')} options={options} required/>
      </Editor>
      {deps.length>0&&<Editor title={t('Retirer une dépendance','Remove a dependency')} submit={f=>{
        const [avant,apres]=String(f.edge).split('/')
        return save('retirer_dependance',avant,{after:apres})
      }}><Pick name="edge" label={t('Dépendance','Dependency')} options={deps.map(d=>({id:d.avant+'/'+d.apres,label:options.find(o=>o.id===d.avant)?.label+' → '+options.find(o=>o.id===d.apres)?.label}))} required/></Editor>}
      {phases.map(p=><Editor key={p.id} title={t('Planifier','Schedule')+' · '+p.libelle} submit={f=>save('phase',p.id,{...proposal(f),expected:p.apqp_revision})}>
        <Pick name="owner" label={t('Responsable','Owner')} options={owners} value={p.responsable_id}/>
        <Pick name="status" label={t('Statut','Status')} options={planningStatus} value={p.statut} required/>
        <Field name="start" label={t('Début prévu','Planned start')} type="date" value={p.debut}/>
        <Field name="due" label={t('Échéance','Due date')} type="date" value={p.echeance}/>
      </Editor>)}
      {[null,...deliverables].map(item=><Editor key={item?.id??'create'} title={item?t('Modifier','Edit')+' · '+item.libelle:t('Créer un livrable','Create a deliverable')}
        submit={f=>save('livrable',item?.id??null,{...proposal(f),expected:item?.apqp_revision})}>
        {!item&&phasePick}<Field name="label" label={t('Livrable','Deliverable')} value={item?.libelle} required/>
        <Pick name="owner" label={t('Responsable','Owner')} options={owners} value={item?.responsable_id}/>
        <Pick name="status" label={t('Statut','Status')} options={planningStatus} value={item?.statut??'planifie'} required/>
        <Field name="due" label={t('Échéance','Due date')} type="date" value={item?.echeance}/>
      </Editor>)}
    </>}
  </section>
  if(view==='milestones') return <section className="apqp-operation"><h3>Quality Readiness Gate</h3>
    {editable&&<Editor title={t('Préparer un jalon','Prepare a milestone')} submit={f=>save('creer_jalon',null,{...proposal(f),checks:String(f.checks).split(/\r?\n/).filter(x=>x.trim()).map(label=>({label,done:false}))})}>
      {phasePick}<Field name="label" label={t('Jalon','Milestone')} required/><Pick name="owner" label={t('Responsable','Owner')} options={owners}/>
      <Field name="due" label={t('Échéance','Due date')} type="date"/>
      <label>{t('Critères, un par ligne','Criteria, one per line')}<textarea name="checks" required maxLength={6000}/></label>
    </Editor>}
    {data.milestones.filter(m=>m.projet_id===project.id&&m.auteur_apqp).map(m=>{
      const list=checks(m.checklist)
      const missing=list.filter(c=>!c.done).length
      const open=deliverables.filter(d=>d.phase_id===m.phase_id&&!closed.has(d.statut)).length
      return <div key={m.id} className="apqp-operation"><strong>{m.libelle}</strong>
        <p>{t('Critères manquants','Outstanding criteria')} · {missing}/{list.length} · {t('Livrables ouverts','Open deliverables')} · {open}</p>
        {editable&&m.statut==='brouillon'&&<>
          <Editor title={t('Renseigner la check-list','Complete the checklist')} submit={f=>save('editer_jalon',m.id,
            {...proposal(f),expected:m.apqp_revision,checks:list.map((c,i)=>({...c,done:f['check'+i]==='on'}))})}>
            <Field name="label" label={t('Jalon','Milestone')} value={m.libelle} required/>
            <Pick name="owner" label={t('Responsable','Owner')} options={owners} value={m.responsable_id}/>
            <Field name="due" label={t('Échéance','Due date')} type="date" value={m.echeance}/>
            {list.map((item,i)=><label key={i}><input name={'check'+i} type="checkbox" defaultChecked={item.done}/> {item.label}</label>)}
          </Editor>
          <Editor title={t('Soumettre le jalon','Submit milestone')} submit={f=>save('soumettre_jalon',m.id,{...f,expected:m.apqp_revision})}>
            <Pick name="decision" label={t('Décision proposée','Proposed decision')} options={[{id:'go',label:'Go'},{id:'reserve',label:t('Go sous réserve','Conditional go')},{id:'stop',label:'Stop'}]} required/>
            <Field name="reason" label={t('Motif et réserves','Reason and conditions')} required/>
          </Editor>
        </>}
        {review&&(m.statut==='soumis'||m.statut==='verifie')&&<Editor title={t('Renvoyer en préparation','Return to draft')}
          submit={f=>save('retour_jalon',m.id,f)}>
          <Field name="reason" label={t('Motif du retour','Reason for return')} required/>
        </Editor>}
        {review&&(m.statut==='soumis'||m.statut==='verifie')&&<Editor title={m.statut==='soumis'?t('Vérifier','Verify'):t('Approuver','Approve')}
          submit={()=>save(m.statut==='soumis'?'verifier_jalon':'approuver_jalon',m.id,{attestation:true})}>
          <label><input type="checkbox" required/> {t('J’atteste cette décision avec ma session.','I attest this decision with my session.')}</label>
        </Editor>}
      </div>
    })}
  </section>
  if(view==='characteristics') return <section className="apqp-operation">
    {editable&&<Editor title={t('Créer une caractéristique CC/SC/KC','Create a CC/SC/KC characteristic')} submit={f=>save('caracteristique',null,revisionValues(f))}>
      <Field name="reference" label={t('Référence stable','Stable reference')} required/><RevisionFields/>
    </Editor>}
    {data.characteristics.filter(c=>c.projet_id===project.id).map(c=>{
      const history=data.revisions.filter(r=>r.caracteristique_id===c.id).sort((a,b)=>b.numero-a.numero)
      const latest=history[0]
      return <div className="apqp-operation" key={c.id}><strong>{c.reference} · {latest?.designation}</strong>
        <Impact id={c.id}/>
        <details><summary>{t('Historique des révisions','Revision history')}</summary>
          <ul>{history.map(r=><li key={r.id}>v{r.numero} · {r.designation} · {r.categorie} · {r.statut}
            {r.type==='variable'&&<span> · {r.lsl??'—'} / {r.nominal??'—'} / {r.usl??'—'} {r.unite}</span>}
          </li>)}</ul>
        </details>
        {editable&&latest?.statut!=='brouillon'&&<Editor title={t('Ouvrir une révision','Open a revision')} submit={f=>save('revision',c.id,revisionValues(f))}><RevisionFields row={latest}/></Editor>}
        {review&&latest?.statut==='brouillon'&&latest.auteur_apqp&&<Editor title={t('Approuver et publier la révision','Approve and publish revision')}
          submit={()=>save('publier_revision',latest.id,{attestation:true})}>
          <label><input required type="checkbox"/> {t('J’atteste cette décision avec ma session.','I attest this decision with my session.')}</label>
        </Editor>}
      </div>
    })}
  </section>
  return null
}

export function CatalogueOperations({data,context,refresh}:{data:APQPData;context:AccessContext;refresh:()=>void}) {
  const {i18n}=useTranslation();const t=locale(i18n.language)
  if(context.projet_id) return null
  return <>
    {can(context,'modeles','G')&&<section className="apqp-operation"><h3>{t('Modèles APQP','APQP templates')}</h3>
      <Editor title={t('Créer une version de modèle','Create a template version')} submit={async fields=>{
        const phases=Array.from({length:5},(_,i)=>({
          label:String(fields['phase'+i]),weight:Number(fields['weight'+i]||1),
          milestones:fields['gate'+i]?[{label:String(fields['gate'+i]),checks:String(fields['checks'+i]??'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)}]:[],
          deliverables:String(fields['items'+i]??'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean),
        }))
        await apqpCall('apqp_modele',{p_site:context.site_id,p_action:'creer',p_id:null,p_client:fields.client,
          p_type:fields.type,p_contenu:{phases}});refresh()
      }}>
        <Field name="client" label={t('Client ou catalogue','Customer or catalog')} required/>
        <Pick name="type" label={t('Famille','Family')} options={statuses(['AIAG','AS9145','client'])} required/>
        {Array.from({length:5},(_,i)=><div key={i}>
          <Field name={'phase'+i} label={t('Phase','Phase')+' '+(i+1)} required/>
          <Field name={'weight'+i} label={t('Poids relatif','Relative weight')} value={1} type="number"/>
          <Field name={'gate'+i} label={t('Jalon de phase','Phase milestone')}/>
          <label>{t('Critères du jalon, un par ligne','Milestone criteria, one per line')}<textarea name={'checks'+i}/></label>
          <label>{t('Livrables, un par ligne','Deliverables, one per line')}<textarea name={'items'+i} maxLength={4000}/></label>
        </div>)}
      </Editor>
      {data.models.filter(m=>m.statut_apqp==='brouillon').map(m=><Editor key={m.id}
        title={t('Approuver','Approve')+' · '+m.client+' / '+m.type+' v'+m.version}
        submit={async()=>{await apqpCall('apqp_modele',{p_site:context.site_id,p_action:'approuver',p_id:m.id});refresh()}}>
        <label><input type="checkbox" required/> {t('Modèle relu et approuvé','Template reviewed and approved')}</label>
      </Editor>)}
    </section>}
    {can(context,'comptes','G')&&<ReferenceForms context={context} data={data} refresh={refresh}/>}
  </>
}

function ReferenceForms({data,context,refresh,operations=false}:{data:APQPData;context:AccessContext;refresh:()=>void;operations?:boolean}) {
  const {i18n}=useTranslation();const t=locale(i18n.language)
  const catalogue=data.catalogue!
  const ref=async(type:string,id:string|null,fields:Values)=>{
    await apqpCall('apqp_referentiel',{p_site:context.site_id,p_projet:context.projet_id,p_type:type,p_id:id,p_data:fields});refresh()
  }
  return <section className="apqp-operation"><h3>{t('Référentiels','Reference data')}</h3>
    {operations?<>
      <Editor title={t('Ajouter une opération','Add an operation')} submit={f=>ref('operation',null,f)}>
        <Pick name="process" label={t('Processus','Process')} options={catalogue.processes} required/>
        <Field name="label" label={t('Opération','Operation')} required/>
        <Field name="order" label={t('Ordre','Order')} type="number" required/>
        <Pick name="symbol" label={t('Symbole','Symbol')} options={statuses(['operation','controle','transport','stockage','decision','debut_fin'])} required/>
      </Editor>
      <Editor title={t('Renommer une opération','Rename an operation')} submit={f=>ref('operation',String(f.id),f)}>
        <Pick name="id" label={t('Opération','Operation')} options={catalogue.directory.operations} required/>
        <Field name="label" label={t('Nouveau nom','New name')} required/>
      </Editor>
    </>:<>
      <Editor title={t('Modifier le nom de l’entreprise','Rename company')} submit={f=>ref('entreprise',context.entreprise_id,f)}>
        <Field name="label" label={t('Entreprise','Company')} value={context.entreprise} required/>
      </Editor>
      <Editor title={t('Modifier le site courant','Rename current site')} submit={f=>ref('site',context.site_id,f)}>
        <Field name="label" label={t('Site','Site')} value={context.site} required/>
      </Editor>
      {[['site',t('Créer un site','Create site')],['produit',t('Créer un produit','Create product')],['poste',t('Créer un poste','Create workstation')]].map(([kind,title])=>
        <Editor key={kind} title={title} submit={f=>ref(kind,null,f)}>
          <Field name="code" label={t('Code stable','Stable code')} required/>
          <Field name="label" label={t('Nom','Name')} required/>
        </Editor>)}
      <Editor title={t('Renommer un produit','Rename a product')} submit={f=>ref('produit',String(f.id),f)}>
        <Pick name="id" label={t('Produit','Product')} options={data.products.map(p=>({id:p.id,label:p.reference+' · '+p.designation}))} required/>
        <Field name="label" label={t('Nouveau nom','New name')} required/>
      </Editor>
      <Editor title={t('Disponibilité d’un poste','Workstation availability')} submit={f=>ref('poste',String(f.id),{...f,label:'poste'})}>
        <Pick name="id" label={t('Poste','Workstation')} options={catalogue.directory.stations} required/>
        <Pick name="status" label={t('Statut','Status')} options={statuses(['actif','inactif'])} required/>
      </Editor>
    </>}
  </section>
}
