import type { AccessContext } from '@/services/permissions/access'
import { demoAPQP } from './preview-data'

const data = structuredClone(demoAPQP)
const modelPhases = ['Planification','Conception produit','Conception processus','Validation','Suivi']
data.models = data.models.map(model=>({...model,statut_apqp:'approuve',contenu:{phases:modelPhases.map(label=>({label}))}}))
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
  if(!model?.contenu || !data.products.some(entry=>entry.id===payload.p_produit)) throw new Error('Incomplete fixture')
  data.projects.push({id,entreprise_id:data.projects[0].entreprise_id,site_id:String(payload.p_site),
    produit_id:String(payload.p_produit),client:String(payload.p_client),statut:'brouillon',modele_id:model.id,
    titre_apqp:String(payload.p_titre)})
  data.phases.push(...model.contenu.phases.map((phase,index)=>({
    id:crypto.randomUUID(),projet_id:id,numero:index+1,libelle:phase.label,responsable_id:null,debut:null,echeance:null,statut:'planifie',
  })))
  return id
}

export async function loadImpact(_id:string) { return [] as {module:string;revision:number;liens:number}[] }
