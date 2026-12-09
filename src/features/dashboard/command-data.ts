import type { SearchEntry } from '@/components/workspace/global-search'
import { modules, type Snapshot, type ThreadNode } from '@/services/coherence/contracts'
import { evaluate, readiness } from '@/services/coherence/evaluate'
import { can, contextKey, type AccessContext } from '@/services/permissions/access'
import { qualityActions } from '@/services/workflow/quality-actions'
import { navigation, type WorkspacePage } from '@/layouts/workspace-navigation'

export function scopedProjection(context: AccessContext | undefined, snapshot: Snapshot | null | undefined) {
  if (!context?.projet_id || !snapshot || snapshot.scope.project !== context.projet_id
    || snapshot.scope.site !== context.site_id || snapshot.scope.company !== context.entreprise_id) return undefined
  // The snapshot's module visibility must still be compatible with the current permissions.
  if (snapshot.nodes.some(node => !can(context, node.module, 'R'))
    || modules.some(module => !can(context, module, 'R') && snapshot.availability[module] !== 'denied')) return undefined
  return snapshot
}

export const referenceKinds = new Set(['characteristic', 'revision', 'instrument', 'operation', 'station', 'flow'])
const searchableKinds = new Set([...referenceKinds, 'document', 'deliverable', 'dossier', 'plan', 'study', 'risk', 'action', 'alert'])

export function sourceRoute(node: ThreadNode, pages: WorkspacePage[]) {
  const page = node.module
  return !['project', 'characteristic', 'operation', 'station', 'flow'].includes(node.kind)
    && pages.includes(page) ? navigation[page].path : undefined
}

export function workspaceSearch(contexts: AccessContext[], context: AccessContext | undefined,
  snapshot: Snapshot | null | undefined, pages: WorkspacePage[], en: boolean): SearchEntry[] {
  const projects = contexts.filter(item => item.projet_id && item.projet).slice(0, 100).map(item => ({
    id: contextKey(item), label: item.projet!, description: item.entreprise + ' · ' + item.site,
    path: navigation.home.path, context: contextKey(item),
  }))
  const routes = pages.map(page => ({
    id: page, label: navigation[page].name[en ? 1 : 0], description: en ? 'Workspace page' : 'Page de l’espace de travail',
    path: navigation[page].path,
  }))
  const objects = scopedProjection(context, snapshot)?.nodes.filter(node => searchableKinds.has(node.kind)).slice(0, 500)
    .map(node => ({
      id: node.id, label: node.label, description: node.module.toUpperCase() + ' · ' + node.key,
      path: navigation.home.path + '?objet=' + encodeURIComponent(node.id),
    })) ?? []
  return [...projects, ...objects, ...routes]
}

export function commandSummary(snapshot: Snapshot) {
  const findings = evaluate(snapshot)
  const moduleStatus = readiness(snapshot, findings)
  const data = modules.map(module => ({
    ...moduleStatus.find(item => item.module === module)!,
    availability: snapshot.availability[module],
    visible: snapshot.availability[module] === 'available'
      ? snapshot.nodes.filter(node => node.module === module).length : null,
  }))
  const actions = qualityActions(snapshot, findings)
  return { data, actions, findings, blockers: findings.filter(row => row.state === 'fail' && row.severity === 'critical') }
}
