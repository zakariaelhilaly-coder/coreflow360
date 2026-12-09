export type TemplatePhase = {
  label:string
  weight?:number
  deliverables?:string[]
  milestones?:{label:string;checks:string[]}[]
}

const day=86400000
export function templateSchedule(phases:TemplatePhase[],start:string|null,end:string|null) {
  if(!start||!end) return phases.map(()=>({start:null,end:null}))
  const first=Date.parse(start),last=Date.parse(end)
  if(!Number.isFinite(first)||!Number.isFinite(last)||last<first) throw new Error('apqp_dates_reversed')
  const remaining=(last-first)/day+1-phases.length
  if(remaining<0) throw new Error('apqp_dates_too_short')
  const total=phases.reduce((sum,p)=>sum+(p.weight??1),0)
  let cumulative=0
  const offset=(n:number)=>new Date(first+n*day).toISOString().slice(0,10)
  return phases.map((phase,index)=>{
    const from=index+Math.floor(remaining*cumulative/total)
    cumulative+=phase.weight??1
    const to=index+Math.floor(remaining*cumulative/total)
    return {start:offset(from),end:offset(to)}
  })
}

const messages:Record<string,[string,string]> = {
  apqp_dates_reversed:['La date de début doit précéder ou égaler la date de fin.','Start date must be on or before the end date.'],
  apqp_dates_too_short:['Prévoyez au moins cinq jours calendaires pour les cinq phases.','Allow at least five calendar days for the five phases.'],
  apqp_dates_projet:['La date de début doit précéder ou égaler la date de fin.','Start date must be on or before the end date.'],
  apqp_dates_phase:['La date de début doit précéder ou égaler la date de fin.','Start date must be on or before the end date.'],
  apqp_owner_out_of_scope:['Le responsable doit être actif dans ce périmètre. Pour un nouveau projet, sélectionnez un responsable affecté au site.','The owner must be active in this scope. For a new project, select an owner assigned to the site.'],
  apqp_template_not_approved:['Sélectionnez une version de modèle approuvée dans cette entreprise.','Select an approved template version from this company.'],
  apqp_product_out_of_scope:['Sélectionnez un produit de cette entreprise.','Select a product from this company.'],
  apqp_project_context:['Le nom du projet et celui du client sont obligatoires.','Project and customer names are required.'],
  apqp_dependency_cycle:['Cette dépendance créerait un cycle.','This dependency would create a cycle.'],
  apqp_readiness_failed:['Go bloqué. Terminez les livrables ouverts et les critères de la phase.','Go is blocked. Complete the phase deliverables and checklist.'],
  apqp_transition_denied:['Transition refusée. Vérifiez le rôle, le statut et la séparation des acteurs.','Transition refused. Check role, status and separation of actors.'],
  apqp_access_denied:['Votre session ou vos droits ne permettent pas cette opération.','Your session or permissions do not allow this operation.'],
  apqp_model_review_denied:['Le modèle doit être approuvé par une autre personne habilitée.','Another authorized person must approve the template.'],
  apqp_revision_already_draft:['Une révision est déjà en préparation.','A revision is already in draft.'],
  '40001':['Le dossier a changé. Actualisez la vue avant de réessayer.','The record changed. Refresh the view and retry.'],
}
export function apqpErrorMessage(error:unknown,en:boolean) {
  const fields=typeof error==='object'&&error!==null?error as Record<string,unknown>:{}
  const key=Object.keys(messages).find(value=>String(fields.message??'').includes(value)||fieldIs(fields.code,value))
  return key ? messages[key][en?1:0] : en
    ? 'Save failed. Check the fields and retry.' : 'Enregistrement impossible. Vérifiez les champs et réessayez.'
}
function fieldIs(value:unknown,key:string){return typeof value==='string'&&value===key}
