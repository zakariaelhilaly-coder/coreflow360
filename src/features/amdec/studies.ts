import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { gridSchema, ratingFor, riskSchema } from './model'
import type { AccessContext } from '@/services/permissions/access'

const studiesSchema = z.array(z.object({
  id: z.guid(),
  type: z.enum(['DFMEA', 'PFMEA']),
  document: z.object({
    libelle: z.string(),
    version_document: z.array(z.object({
      numero: z.number().int().positive(),
      statut: z.enum(['brouillon', 'verification', 'approuve', 'publie']),
      instantane: z.object({
        amdec: z.object({
          risks: z.array(riskSchema.pick({ ratings: true, grid: true })),
          actions: z.array(z.object({ state: z.string(), due: z.string().nullable() })),
        }).optional(),
      }).nullable(),
      risque: z.array(z.object({
        ap: z.enum(['H','M','L']),
        action_amdec: z.array(z.object({ etat: z.string(), echeance: z.string().nullable() })),
      })),
      approbation: z.array(z.object({ date_decision: z.string() })),
    })),
  }),
}))

export async function loadStudies(context: AccessContext, signal: AbortSignal) {
  if (!supabase) throw new Error('unconfigured')

  if (!context.projet_id) return []

  const query = supabase.from('etude_amdec')
    .select('id,type,document!inner(libelle,version_document(numero,statut,instantane,risque(ap,action_amdec!action_amdec_risque_id_projet_id_fkey(etat,echeance)),approbation(date_decision)))')
    .eq('entreprise_id', context.entreprise_id)
    .eq('projet_id', context.projet_id)

  const { data, error } = await query.abortSignal(signal).order('id')
  if (error) throw error
  const rows = studiesSchema.parse(data)
  const grids = await Promise.all([...new Set(rows.map(row => row.type))].map(async type => {
    const result = await supabase!.rpc('amdec_catalogue_lire', { p_projet: context.projet_id!, p_type: type }).abortSignal(signal)
    if (result.error) throw result.error
    const records = z.object({ grids: z.array(z.object({ id: z.guid(), version: z.number(), contenu: z.record(z.string(),z.unknown()) })) }).parse(result.data)
    return records.grids.flatMap(row => {
      const parsed = gridSchema.safeParse({ ...row.contenu, id: row.id, version: row.version })
      return parsed.success ? [parsed.data] : []
    })
  }))
  const index = new Map(grids.flat().map(grid => [grid.id,grid]))
  return rows.map(row => ({ ...row, document: { ...row.document, version_document: row.document.version_document.map(version => {
    const snapshot = version.instantane?.amdec
    if (!snapshot) return { ...version, instantane: null }
    return { ...version, instantane: { amdec: { ...snapshot, risks: snapshot.risks.map(risk => ({
      ap: ratingFor(risk.ratings, risk.grid ? index.get(risk.grid) : undefined).ap,
    })) } } }
  }) } }))
}

export type Study = Awaited<ReturnType<typeof loadStudies>>[number]

const studyInputSchema = z.strictObject({
  type: z.enum(['DFMEA', 'PFMEA']),
  title: z.string().trim().min(1).max(200),
  scope: z.string().trim().min(1).max(4000),
  process: z.guid().optional(),
}).refine(input => (input.type === 'PFMEA') === Boolean(input.process))

export async function createStudy(project: string, input: unknown) {
  if (!supabase) throw new Error('unconfigured')
  const values = studyInputSchema.parse(input)
  const { data, error } = await supabase.rpc('amdec_creer_etude', {
    p_projet: z.guid().parse(project),
    p_type: values.type,
    p_libelle: values.title,
    p_perimetre: values.scope,
    ...(values.process && { p_processus: values.process }),
  })
  if (error) throw error
  return z.guid().parse(data)
}

export async function loadProcesses(project: string, signal: AbortSignal) {
  if (!supabase) throw new Error('unconfigured')
  const { data, error } = await supabase.from('processus').select('id,libelle')
    .eq('projet_id', project).order('libelle').abortSignal(signal)
  if (error) throw error
  return z.array(z.object({ id: z.guid(), libelle: z.string() })).parse(data)
}
