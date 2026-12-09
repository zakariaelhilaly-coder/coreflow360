import {templateSchedule,type TemplatePhase} from '@/features/apqp/apqp-template'
import type { AccessContext } from '@/services/permissions/access'
import { demoAPQP } from './preview-data'

const data = structuredClone(demoAPQP)
const atlas:TemplatePhase[]=[
  {label:'Planification',weight:2,deliverables:['Charte projet','Exigences client'],milestones:[{label:'M1 · Lancement',checks:['Périmètre approuvé']}]},
  {label:'Conception produit',weight:3,deliverables:['Dossier de conception'],milestones:[{label:'M2 · Revue produit',checks:['Conception revue']}]},
  {label:'Conception processus',weight:3,deliverables:['Flux de fabrication','Plan de contrôle'],milestones:[{label:'M3 · Revue processus',checks:['Flux revu']}]},
  {label:'Validation',weight:2,deliverables:['Résultats de validation'],milestones:[{label:'M4 · Validation',checks:['Résultats vérifiés']}]},
  {label:'Suivi',weight:1,deliverables:['Bilan de lancement']},
]
data.models = data.models.map(model=>({...model,statut_apqp:'approuve',contenu:{phases:model.client==='Atlas Motors'
  ? atlas : atlas.map(({label})=>({label}))}}))
data.catalogue = {
  products:data.products,models:data.models,owners:data.owners,
  directory:{operations:[],stations:[]},processes:[],
  dependencies:[
    {projet_id:data.phases[0].projet_id,avant:'21000000-0000-4000-8000-000000000001',apres:'21000000-0000-4000-8000-000000000003'},
    {projet_id:data.phases[0].projet_id,avant:'21000000-0000-4000-8000-000000000003',apres:'21000000-0000-4000-8000-000000000005'},
  ],
}
export async function loadAPQP(_context: AccessContext) { return structuredClone(data) }

export async function apqpCall(name:string, payload:Record<string,unknown>) {
  if(name!=='apqp_creer') throw new Error('Read-only operation in the fictional preview')
  const id=crypto.randomUUID()
  const model=data.models.find(entry=>entry.id===payload.p_modele)
  if(!model?.contenu) throw new Error('apqp_template_not_approved')
  if(!data.products.some(entry=>entry.id===payload.p_produit)) throw new Error('apqp_product_out_of_scope')
  const owner=typeof payload.p_responsable==='string'?payload.p_responsable:null
  if(owner&&!data.owners[owner]) throw new Error('apqp_owner_out_of_scope')
  const start=typeof payload.p_debut==='string'?payload.p_debut:null
  const due=typeof payload.p_fin==='string'?payload.p_fin:null
  const schedule=templateSchedule(model.contenu.phases,start,due)
  data.projects.push({id,entreprise_id:data.projects[0].entreprise_id,site_id:String(payload.p_site),
    produit_id:String(payload.p_produit),client:String(payload.p_client),statut:'brouillon',modele_id:model.id,
    titre_apqp:String(payload.p_titre),responsable_id:owner,debut_prevu:start,echeance:due})
  model.contenu.phases.forEach((phase,index)=>{
    const phaseId=crypto.randomUUID()
    const dates=schedule[index]
    data.phases.push({id:phaseId,projet_id:id,numero:index+1,libelle:phase.label,responsable_id:null,
      debut:dates.start,echeance:dates.end,statut:'planifie'})
    for(const label of phase.deliverables??[]) data.deliverables.push({id:crypto.randomUUID(),projet_id:id,
      phase_id:phaseId,libelle:label,responsable_id:null,echeance:dates.end,statut:'planifie'})
    for(const gate of phase.milestones??[]) data.milestones.push({id:crypto.randomUUID(),projet_id:id,
      phase_id:phaseId,libelle:gate.label,responsable_id:null,echeance:dates.end,statut:'brouillon',
      decision:null,signature:null,checklist:gate.checks.map(label=>({label,done:false}))})
  })
  return id
}

export async function loadImpact(_id:string) { return [] as {module:string;revision:number;liens:number}[] }
