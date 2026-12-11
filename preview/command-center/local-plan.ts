import { planData, stationControls } from '@/features/control-plan/control-plan-model'
import type { AccessContext } from '@/services/permissions/access'
export { controlPlanErrorKey, draftPayload, isPlanTransportError } from '../../src/features/control-plan/control-plan-service'

async function snapshot() {
  const response = await fetch('/ax01-plan-local.json')
  if (!response.ok) throw new Error('local_plan_unavailable')
  return await response.json() as { project: string; plan: unknown; stationControls: Record<string, unknown> }
}

export async function loadPlanProjects(_context: AccessContext) {
  const data = await snapshot()
  return [{ id: data.project, client: 'Atlas · AX-01' }]
}

export async function loadControlPlans(_project: string, _pfmea?: string) {
  return planData.parse((await snapshot()).plan)
}

export async function loadStationControls(_project: string, station: string) {
  return stationControls.parse((await snapshot()).stationControls?.[station] ?? [])
}

async function readOnly(..._args: unknown[]): Promise<never> {
  throw new Error('read_only_local_demo')
}

export const actOnPlan = readOnly
export const createControlPlan = readOnly
export const checkQualification = readOnly
