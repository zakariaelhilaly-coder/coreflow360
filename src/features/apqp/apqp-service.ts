import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import type { AccessContext } from '@/services/permissions/access'

const projectSchema = z.object({
  id: z.guid(), entreprise_id: z.guid(), site_id: z.guid(), produit_id: z.guid(),
  client: z.string(), statut: z.string(), modele_id: z.guid().nullable(),
})
const phaseSchema = z.object({
  id: z.guid(), projet_id: z.guid(), numero: z.number(), libelle: z.string(),
  responsable_id: z.guid().nullable(), debut: z.string().nullable(), echeance: z.string().nullable(), statut: z.string(),
})
const deliverableSchema = z.object({
  id: z.guid(), projet_id: z.guid(), phase_id: z.guid(), libelle: z.string(),
  responsable_id: z.guid().nullable(), echeance: z.string().nullable(), statut: z.string(),
})
const milestoneSchema = z.object({
  id: z.guid(), projet_id: z.guid(), phase_id: z.guid(), libelle: z.string(),
  responsable_id: z.guid().nullable(), echeance: z.string().nullable(), statut: z.string(),
  decision: z.string().nullable(), checklist: z.unknown(), signature: z.unknown().nullable(),
})
const characteristicSchema = z.object({ id: z.guid(), projet_id: z.guid(), reference: z.string() })
const revisionSchema = z.object({
  id: z.guid(), caracteristique_id: z.guid(), projet_id: z.guid(), numero: z.number(),
  designation: z.string(), categorie: z.string().nullable(), symbole_client: z.string().nullable(),
  nominal: z.number().nullable(), lsl: z.number().nullable(), usl: z.number().nullable(),
  unite: z.string().nullable(), type: z.string(), critere_attribut: z.string().nullable(), statut: z.string(),
})
const productSchema = z.object({ id: z.guid(), reference: z.string(), designation: z.string() })
const modelSchema = z.object({ id: z.guid(), client: z.string(), type: z.string(), version: z.number() })

export type APQPProject = z.infer<typeof projectSchema>
export type APQPPhase = z.infer<typeof phaseSchema>
export type APQPDeliverable = z.infer<typeof deliverableSchema>
export type APQPMilestone = z.infer<typeof milestoneSchema>
export type APQPCharacteristic = z.infer<typeof characteristicSchema>
export type APQPRevision = z.infer<typeof revisionSchema>
export type APQPProduct = z.infer<typeof productSchema>
export type APQPModel = z.infer<typeof modelSchema>

export type APQPData = {
  projects: APQPProject[]
  phases: APQPPhase[]
  deliverables: APQPDeliverable[]
  milestones: APQPMilestone[]
  characteristics: APQPCharacteristic[]
  revisions: APQPRevision[]
  products: APQPProduct[]
  models: APQPModel[]
  owners: Record<string, string>
}

function client() {
  if (!supabase) throw new Error('unconfigured')
  return supabase
}

export async function loadAPQP(context: AccessContext): Promise<APQPData> {
  const db = client()
  let projectQuery = db.from('projet').select('id,entreprise_id,site_id,produit_id,client,statut,modele_id')
  projectQuery = context.projet_id
    ? projectQuery.eq('id', context.projet_id)
    : projectQuery.eq('site_id', context.site_id)

  const projectResult = await projectQuery.order('client')
  if (projectResult.error) throw projectResult.error
  const projects = projectSchema.array().parse(projectResult.data ?? [])
  const ids = projects.map(project => project.id)

  const [phaseResult, deliverableResult, milestoneResult, characteristicResult, productResult, modelResult] = await Promise.all([
    ids.length ? db.from('phase').select('id,projet_id,numero,libelle,responsable_id,debut,echeance,statut').in('projet_id', ids) : Promise.resolve({ data: [], error: null }),
    ids.length ? db.from('livrable').select('id,projet_id,phase_id,libelle,responsable_id,echeance,statut').in('projet_id', ids) : Promise.resolve({ data: [], error: null }),
    ids.length ? db.from('jalon').select('id,projet_id,phase_id,libelle,responsable_id,echeance,statut,decision,checklist,signature').in('projet_id', ids) : Promise.resolve({ data: [], error: null }),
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
    ? await db.from('revision_caracteristique').select('id,caracteristique_id,projet_id,numero,designation,categorie,symbole_client,nominal,lsl,usl,unite,type,critere_attribut,statut').in('caracteristique_id', characteristicIds)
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
    products: productResult.error ? [] : productSchema.array().parse(productResult.data ?? []),
    models: modelResult.error ? [] : modelSchema.array().parse(modelResult.data ?? []),
    // User labels require a future scoped read RPC; never infer them from IDs.
    owners: {},
  }
}
