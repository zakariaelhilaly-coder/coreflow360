import { Activity, BookOpen, ClipboardList, Factory, FileCheck2, FolderKanban, Gauge, LayoutDashboard, ListTodo, Settings2, Waypoints } from 'lucide-react'
import { can, canAdministerSite, type AccessContext } from '@/services/permissions/access'

export const navigation = {
  home: { path: '/espace', name: ['Command Center', 'Command Center'], icon: LayoutDashboard, group: 'work' },
  atelier: { path: '/espace/atelier', name: ['Atelier', 'Shop floor'], icon: Factory, group: 'work' },
  projects: { path: '/espace/projets', name: ['Projets', 'Projects'], icon: FolderKanban, group: 'work' },
  thread: { path: '/espace/intelligence', name: ['Digital Thread', 'Digital Thread'], icon: Waypoints, group: 'work' },
  actions: { path: '/espace/actions', name: ['Centre d’actions', 'Action center'], icon: ListTodo, group: 'work' },
  apqp: { path: '/espace/apqp', name: ['APQP', 'APQP'], icon: FolderKanban, group: 'tools' },
  amdec: { path: '/espace/amdec', name: ['Études AMDEC', 'FMEA studies'], icon: ClipboardList, group: 'tools' },
  plan: { path: '/espace/plan', name: ['Plan de surveillance', 'Control plan'], icon: ClipboardList, group: 'tools' },
  msa: { path: '/espace/msa', name: ['MSA et métrologie', 'MSA and metrology'], icon: Gauge, group: 'tools' },
  spc: { path: '/espace/spc', name: ['SPC Intelligent', 'Intelligent SPC'], icon: Activity, group: 'tools' },
  ppap: { path: '/espace/ppap', name: ['PPAP', 'PPAP'], icon: FileCheck2, group: 'tools' },
  references: { path: '/espace/referentiels', name: ['Référentiels', 'Reference data'], icon: BookOpen, group: 'settings' },
  admin: { path: '/administration/utilisateurs', name: ['Administration', 'Administration'], icon: Settings2, group: 'settings' },
} as const

export type WorkspacePage = keyof typeof navigation

export function workspacePage(path: string): WorkspacePage {
  return (Object.keys(navigation) as WorkspacePage[]).find(id => navigation[id].path === path) ?? 'home'
}

export function canReadQuality(context?: AccessContext) {
  return Boolean(context?.projet_id && ['apqp', 'plan', 'spc'].some(module => can(context, module, 'R')))
}

export function allowedPages(contexts: AccessContext[], context: AccessContext | undefined, planEnabled = false): WorkspacePage[] {
  const quality = canReadQuality(context)
  const rules: Record<WorkspacePage, boolean> = {
    home: true,
    atelier: Boolean(context?.projet_id && can(context, 'spc', 'R') && can(context, 'spc', 'C')),
    projects: contexts.some(item => Boolean(item.projet_id)),
    thread: quality,
    actions: quality,
    apqp: can(context, 'apqp', 'R') || can(context, 'apqp', 'C') ||
      Boolean(context && !context.projet_id && (can(context, 'modeles', 'G') || can(context, 'comptes', 'G'))),
    amdec: can(context, 'amdec', 'R') || can(context, 'modeles', 'G'),
    plan: planEnabled && can(context, 'plan', 'R'),
    msa: can(context, 'msa', 'R'),
    spc: can(context, 'spc', 'R'),
    ppap: can(context, 'ppap', 'R') || can(context, 'ppap', 'C'),
    references: quality && ['apqp', 'plan', 'msa'].some(module => can(context, module, 'R')),
    admin: canAdministerSite(contexts, context),
  }
  return (Object.keys(navigation) as WorkspacePage[]).filter(id => rules[id])
}
