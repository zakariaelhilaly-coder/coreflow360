import type { SupabaseClient } from '@supabase/supabase-js'

export const proofBucket = 'coreflow-documents-prives'
export const proofSizeLimit = 10_485_760

export async function putProof(storage: SupabaseClient['storage'], path: string, file: File) {
  if (file.size < 1 || file.size > proofSizeLimit) throw new Error('Invalid proof size')
  // ArrayBuffer sends binary bytes; a File would be wrapped in multipart.
  const bytes = await file.arrayBuffer()
  const result = await storage.from(proofBucket).upload(path, bytes, { contentType: 'application/octet-stream', upsert: false })
  if (result.error) throw result.error
}
