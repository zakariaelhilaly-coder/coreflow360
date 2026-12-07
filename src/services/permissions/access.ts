import { z } from 'zod'
import { supabase } from '@/lib/supabase'

const contextSchema = z.object({
  entreprise_id: z.guid(), entreprise: z.string(),
  site_id: z.guid(), site: z.string(),
  projet_id: z.guid().nullable(), projet: z.string().nullable(),
  droits: z.array(z.string()),
})
const directorySchema = z.object({
  membres: z.array(z.object({
    id: z.guid(), nom: z.string(), email: z.string(),
    type: z.enum(['interne', 'consultant', 'externe']),
    statut: z.enum(['invite', 'actif', 'suspendu']),
    profil_statut: z.string(),
    modifiable: z.boolean(),
    affectations: z.array(z.object({ role: z.string(), projet_id: z.guid().nullable() })),
  })),
  projets: z.array(z.object({ id: z.guid(), libelle: z.string() })),
})

export type AccessContext = z.infer<typeof contextSchema>
export type Directory = z.infer<typeof directorySchema>
export type MemberType = Directory['membres'][number]['type']

function client() {
  if (!supabase) throw new Error('unconfigured')
  return supabase
}

export function contextKey(context: AccessContext) {
  return [context.entreprise_id, context.site_id, context.projet_id ?? 'site'].join('/')
}

export function can(context: AccessContext | undefined, domain: string, action: string) {
  return context?.droits.includes(`${domain}:${action}`) ?? false
}

export function canAdministerSite(contexts: AccessContext[], selected: AccessContext | undefined) {
  return Boolean(selected && contexts.some(context => context.site_id === selected.site_id
    && context.entreprise_id === selected.entreprise_id && context.projet_id === null && can(context, 'comptes', 'G')))
}

export async function loadAccess() {
  const db = client()
  const [contexts, roles, permissions, mappings, inheritance] = await Promise.all([
    db.rpc('contexte_nexqual'), db.from('role').select('id,libelle').order('id'),
    db.from('permission').select('id,module,action'), db.from('role_permission').select('role_id,permission_id'),
    db.from('heritage_role').select('parent_id,enfant_id'),
  ])
  for (const result of [contexts, roles, permissions, mappings, inheritance]) if (result.error) throw result.error
  const catalogue = (roles.data ?? []).map(role => {
    const inherited = new Set([role.id])
    for (const child of inherited) {
      for (const link of inheritance.data ?? []) if (link.parent_id === child) inherited.add(link.enfant_id)
    }
    const ids = new Set((mappings.data ?? []).filter(row => inherited.has(row.role_id)).map(row => row.permission_id))
    const rights = (permissions.data ?? []).filter(row => ids.has(row.id)).map(row => `${row.module}:${row.action}`).sort()
    return { ...role, rights }
  })
  return { contexts: z.array(contextSchema).parse(contexts.data), catalogue }
}

export type AccessData = Awaited<ReturnType<typeof loadAccess>>

export async function loadDirectory(siteId: string) {
  const { data, error } = await client().rpc('admin_annuaire', { p_site: siteId })
  if (error) throw error
  return directorySchema.parse(data)
}

export async function inviteMember(siteId: string, email: string, type: MemberType) {
  const { data, error } = await client().functions.invoke<{ ok: boolean }>('inviter-utilisateur', {
    body: { siteId, email, type },
  })
  if (error || !data?.ok) throw error ?? new Error('invitation')
}

export async function changeMembership(siteId: string, member: string, status: 'actif' | 'suspendu') {
  const { error } = await client().rpc('admin_modifier_membre', { p_site: siteId, p_cible: member, p_statut: status })
  if (error) throw error
}

export async function changeAssignment(
  siteId: string, member: string, role: string, project: string | null, add: boolean,
) {
  const { error } = await client().rpc('admin_modifier_affectation', {
    p_site: siteId, p_cible: member, p_role: role, p_projet: project, p_ajouter: add,
  })
  if (error) throw error
}
