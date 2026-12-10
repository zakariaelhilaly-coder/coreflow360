import type { AccessContext } from '@/services/permissions/access'
import { ppapPreviewData } from './preview-data'

export async function loadPPAP(_context: AccessContext) {
  return ppapPreviewData
}

export async function createPPAP(_input: unknown): Promise<never> {
  throw new Error('preview_creation_disabled')
}

export async function loadPPAPApprovals(_versionId: string) {
  return []
}

export async function downloadPPAPProof(_versionId: string): Promise<never> {
  throw new Error('preview_download_disabled')
}
