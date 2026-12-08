import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import type { ActionFiles } from './action-evidence'

const reservation = z.object({ id: z.guid(), path: z.string().regex(/^amdec\/[0-9a-f-]+\/[0-9a-f-]+$/i) })
const bucket = 'coreflow-documents-prives'

export const cloudFiles: ActionFiles = {
  async list(version, action, signal) {
    const [proofs, changes] = await Promise.all([
      supabase!.from('amdec_preuve').select('id,nom,taille').eq('version_id', version).eq('action_cle', action).abortSignal(signal),
      supabase!.rpc('amdec_journal', { p_version: version, p_action: action }).abortSignal(signal),
    ])
    if (proofs.error || changes.error) throw proofs.error ?? changes.error
    return {
      files: (proofs.data ?? []).map(row => ({ id: row.id, name: row.nom, size: row.taille })),
      history: (changes.data ?? []).map(row => ({ id: String(row.id), date: row.date_evenement,
        actor: row.acteur ?? '—', reason: row.motif, before: row.avant, after: row.apres })),
    }
  },
  async upload(version, action, file) {
    const db = supabase!
    const reserved = await db.rpc('amdec_preuve_reserver', { p_version: version, p_action: action, p_nom: file.name, p_taille: file.size })
    if (reserved.error) throw reserved.error
    const { id, path } = reservation.parse(reserved.data)
    const uploaded = await db.storage.from(bucket).upload(path, file, { contentType: 'application/octet-stream', upsert: false })
    if (uploaded.error) throw uploaded.error
    const confirmed = await db.rpc('amdec_preuve_confirmer', { p_preuve: id })
    if (confirmed.error) throw confirmed.error
  },
  async download(file) {
    const result = await supabase!.functions.invoke<Blob>('telecharger-document', { body: { categorie: 'amdec', id: file.id } })
    if (result.error || !(result.data instanceof Blob)) throw result.error ?? new Error('Unexpected download')
    return result.data
  },
}
