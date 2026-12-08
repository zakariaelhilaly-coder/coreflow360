import type { AccessContext } from '@/services/permissions/access'
import { demoAPQP } from './preview-data'

export async function loadAPQP(_context: AccessContext) {
  return demoAPQP
}
