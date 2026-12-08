import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import type { AccessContext } from '@/services/permissions/access'

const studiesSchema = z.array(z.object({
  id: z.guid(),
  type: z.enum(['DFMEA', 'PFMEA']),
  document: z.object({
    libelle: z.string(),
    version_document: z.array(z.object({
      numero: z.number().int().positive(),
      statut: z.enum(['brouillon', 'verification', 'approuve', 'publie']),
    })),
  }),
}))

export async function loadStudies(context: AccessContext, signal: AbortSignal) {
  if (!supabase) throw new Error('unconfigured')

  if (!context.projet_id) return []

  const query = supabase.from('etude_amdec')
    .select('id,type,document!inner(libelle,version_document(numero,statut))')
    .eq('entreprise_id', context.entreprise_id)
    .eq('projet_id', context.projet_id)

  const { data, error } = await query.abortSignal(signal).order('id')
  if (error) throw error
  return studiesSchema.parse(data).sort((a, b) => a.document.libelle.localeCompare(b.document.libelle))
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
