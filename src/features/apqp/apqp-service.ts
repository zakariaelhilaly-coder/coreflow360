import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import type { AccessContext } from '@/services/permissions/access'

const projectSchema = z.object({
  id: z.guid(), entreprise_id: z.guid(), site_id: z.guid(), produit_id: z.guid(),
  client: z.string(), statut: z.string(), modele_id: z.guid().nullable(),
  apqp_revision: z.number().optional(), titre_apqp: z.string().nullish(), responsable_id: z.guid().nullish(), debut_prevu: z.string().nullish(), echeance: z.string().nullish(),
})
const phaseSchema = z.object({
  id: z.guid(), projet_id: z.guid(), numero: z.number(), libelle: z.string(),
  apqp_revision: z.number().optional(), responsable_id: z.guid().nullable(), debut: z.string().nullable(), echeance: z.string().nullable(), statut: z.string(),
})
const deliverableSchema = z.object({
  id: z.guid(), projet_id: z.guid(), phase_id: z.guid(), libelle: z.string(),
  apqp_revision: z.number().optional(), responsable_id: z.guid().nullable(), echeance: z.string().nullable(), statut: z.string(),
})
const milestoneSchema = z.object({
  id: z.guid(), projet_id: z.guid(), phase_id: z.guid(), libelle: z.string(),
  apqp_revision: z.number().optional(), responsable_id: z.guid().nullable(), echeance: z.string().nullable(), statut: z.string(),
  decision: z.string().nullable(), checklist: z.unknown(), signature: z.unknown().nullable(), auteur_apqp: z.guid().nullish(), verificateur_apqp: z.guid().nullish(),
})
const characteristicSchema = z.object({ id: z.guid(), projet_id: z.guid(), reference: z.string() })
const revisionSchema = z.object({
  id: z.guid(), caracteristique_id: z.guid(), projet_id: z.guid(), numero: z.number(),
  designation: z.string(), categorie: z.string().nullable(), symbole_client: z.string().nullable(),
  nominal: z.number().nullable(), lsl: z.number().nullable(), usl: z.number().nullable(),
  unite: z.string().nullable(), type: z.string(), critere_attribut: z.string().nullable(), statut: z.string(), auteur_apqp: z.guid().nullish(),
})
const productSchema = z.object({ id: z.guid(), reference: z.string(), designation: z.string() })
const modelSchema = z.object({ id: z.guid(), client: z.string(), type: z.string(), version: z.number(), statut_apqp: z.string().optional(), contenu:z.object({ phases:z.array(z.object({label:z.string(),weight:z.number().int().positive().optional(),deliverables:z.array(z.string()).optional(),milestones:z.array(z.object({label:z.string(),checks:z.array(z.string())})).optional()})) }).optional() })

export type APQPProject = z.infer<typeof projectSchema>
export type APQPPhase = z.infer<typeof phaseSchema>
export type APQPDeliverable = z.infer<typeof deliverableSchema>
export type APQPMilestone = z.infer<typeof milestoneSchema>
export type APQPCharacteristic = z.infer<typeof characteristicSchema>
export type APQPRevision = z.infer<typeof revisionSchema>
export type APQPProduct = z.infer<typeof productSchema>
export type APQPModel = z.infer<typeof modelSchema>

const option = z.object({id:z.guid(),label:z.string()})
const catalogueSchema = z.object({
  products:z.array(productSchema), models:z.array(modelSchema), owners:z.record(z.string(),z.string()),
  dependencies:z.array(z.object({projet_id:z.guid(),avant:z.guid(),apres:z.guid()})),
  directory:z.object({operations:z.array(option),stations:z.array(option)}), processes:z.array(option),
})
export type APQPCatalogue = z.infer<typeof catalogueSchema>
export type APQPData = {
  projects: APQPProject[]
  phases: APQPPhase[]
  deliverables: APQPDeliverable[]
  milestones: APQPMilestone[]
  characteristics: APQPCharacteristic[]
  revisions: APQPRevision[]
  products: APQPProduct[]
  models: APQPModel[]
  catalogue?: APQPCatalogue
  owners: Record<string, string>
}

function client() {
  if (!supabase) throw new Error('unconfigured')
  return supabase
}

export async function loadAPQP(context: AccessContext): Promise<APQPData> {
  const db = client()
  const { data: catalog, error: catalogError } = await (db as unknown as SupabaseClient)
    .rpc('apqp_catalogue', {p_site:context.site_id,p_projet:context.projet_id})
  if (catalogError && catalogError.code !== 'PGRST202') throw catalogError
  const catalogue = catalogError ? undefined : catalogueSchema.parse(catalog)
  const extra = (value: string) => catalogue ? value : ''
  let projectQuery = (db as unknown as SupabaseClient).from('projet').select('id,entreprise_id,site_id,produit_id,client,statut,modele_id' + extra(',titre_apqp,responsable_id,debut_prevu,echeance,apqp_revision'))
  projectQuery = context.projet_id
    ? projectQuery.eq('id', context.projet_id)
    : projectQuery.eq('site_id', context.site_id)

  const projectResult = await projectQuery.order('client')
  if (projectResult.error) throw projectResult.error
  const projects = projectSchema.array().parse(projectResult.data ?? [])
  const ids = projects.map(project => project.id)

  const [phaseResult, deliverableResult, milestoneResult, characteristicResult, productResult, modelResult] = await Promise.all([
    ids.length ? (db as unknown as SupabaseClient).from('phase').select('id,projet_id,numero,libelle,responsable_id,debut,echeance,statut'+extra(',apqp_revision')).in('projet_id', ids) : Promise.resolve({ data: [], error: null }),
    ids.length ? (db as unknown as SupabaseClient).from('livrable').select('id,projet_id,phase_id,libelle,responsable_id,echeance,statut'+extra(',apqp_revision')).in('projet_id', ids) : Promise.resolve({ data: [], error: null }),
    ids.length ? (db as unknown as SupabaseClient).from('jalon').select('id,projet_id,phase_id,libelle,responsable_id,echeance,statut,decision,checklist,signature' + extra(',auteur_apqp,verificateur_apqp,apqp_revision')).in('projet_id', ids) : Promise.resolve({ data: [], error: null }),
    ids.length ? db.from('caracteristique').select('id,projet_id,reference').in('projet_id', ids) : Promise.resolve({ data: [], error: null }),
    db.from('produit').select('id,reference,designation').eq('entreprise_id', context.entreprise_id).order('reference'),
    db.from('modele').select('id,client,type,version').eq('entreprise_id', context.entreprise_id).order('client'),
  ])
  for (const result of [phaseResult, deliverableResult, milestoneResult, characteristicResult]) {
    if (result.error) throw result.error
  }
  const phases = phaseSchema.array().parse(phaseResult.data ?? [])
  const deliverables = deliverableSchema.array().parse(deliverableResult.data ?? [])
  const milestones = milestoneSchema.array().parse(milestoneResult.data ?? [])
  const characteristics = characteristicSchema.array().parse(characteristicResult.data ?? [])
  const characteristicIds = characteristics.map(item => item.id)
  const revisionResult = characteristicIds.length
    ? await (db as unknown as SupabaseClient).from('revision_caracteristique').select('id,caracteristique_id,projet_id,numero,designation,categorie,symbole_client,nominal,lsl,usl,unite,type,critere_attribut,statut' + extra(',auteur_apqp')).in('caracteristique_id', characteristicIds)
    : { data: [], error: null }
  if (revisionResult.error) throw revisionResult.error

  // Product/model catalogs are best-effort: RLS may intentionally hide them.
  return {
    projects,
    phases,
    deliverables,
    milestones,
    characteristics,
    revisions: revisionSchema.array().parse(revisionResult.data ?? []),
    products: catalogue?.products ?? (productResult.error ? [] : productSchema.array().parse(productResult.data ?? [])),
    models: catalogue?.models ?? (modelResult.error ? [] : modelSchema.array().parse(modelResult.data ?? [])),
    catalogue,
    owners: catalogue?.owners ?? {},
  }
}

export async function apqpCall(name: 'apqp_creer' | 'apqp_modifier' | 'apqp_modele' | 'apqp_referentiel', payload: Record<string, unknown>) {
  const {data,error} = await (client() as unknown as SupabaseClient).rpc(name,payload)
  if(error) throw error
  return z.guid().parse(data)
}

export async function loadImpact(id:string) {
  const {data,error} = await (client() as unknown as SupabaseClient).rpc('apqp_impacts',{p_caracteristique:id})
  if(error) throw error
  return z.array(z.object({module:z.string(),revision:z.number(),liens:z.number()})).parse(data)
}
