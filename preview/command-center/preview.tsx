import { lazy, Suspense } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CommandCenter, ProjectDirectory, ReferenceData } from '@/features/dashboard/command-center'
import { workspaceSearch } from '@/features/dashboard/command-data'
import { WorkspaceShell } from '@/layouts/workspace-shell'
import { allowedPages, workspacePage } from '@/layouts/workspace-navigation'
import { contextKey, type AccessContext } from '@/services/permissions/access'
import { fixture } from '../intelligence/fixture'
import { demoContext } from '../apqp/preview-data'
import { ppapPreviewContext } from '../ppap/preview-data'
import '@/i18n'
import '@/index.css'
import '@/features/admin/workspace.css'

declare const __QNEXUS_LOCAL_SHOWCASE__: boolean
const LocalPlan = lazy(() => import('@/features/control-plan/control-plan-workspace').then(m => ({ default: m.ControlPlanWorkspace })))
const Intelligence = lazy(() => import('@/features/dashboard/intelligence').then(m => ({ default: m.IntelligenceDashboard })))
const Apqp = lazy(() => import('@/features/apqp/apqp-workspace').then(m => ({ default: m.APQPWorkspace })))
const Amdec = lazy(() => import('../amdec/preview').then(m => ({ default: m.Preview })))
const Msa = lazy(() => import('../msa/preview').then(m => ({ default: m.Preview })))
const Spc = lazy(() => import('@/features/spc/demo').then(m => ({ default: m.SpcDemo })))
const Ppap = lazy(() => import('@/features/ppap/ppap-workspace').then(m => ({ default: m.PPAPWorkspace })))
const context: AccessContext = {
  entreprise_id: fixture.scope.company, entreprise: 'Nexus Industrial', site_id: fixture.scope.site, site: 'Atelier e-Drive',
  projet_id: fixture.scope.project, projet: 'e-Drive Gen 3', droits: ['apqp:R','amdec:R','plan:R','msa:R','spc:R','ppap:R'],
}
const contexts = [context]
const projectStatuses = { states: new Map([[contextKey(context), 'en_cours']]), evaluatedAt: fixture.evaluatedAt }
const pages = allowedPages(contexts, context, __QNEXUS_LOCAL_SHOWCASE__)

export function Preview() {
  const { i18n } = useTranslation()
  const en = i18n.language?.startsWith('en') ?? false
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const requested = workspacePage(pathname)
  const page = pages.includes(requested) ? requested : 'home'
  return <WorkspaceShell name="Camille Martin" contexts={contexts} context={context} onContext={() => {}} pages={pages}
    page={page} search={workspaceSearch(contexts, context, fixture, pages, en)} demo>
    {page === 'home' && <>
      <CommandCenter name="Camille Martin" contexts={contexts} active={context} snapshot={fixture} en={en}
        pages={pages} projectStatuses={projectStatuses} object={params.get('objet')} />
      <p className="qn-empty">{__QNEXUS_LOCAL_SHOWCASE__ ? (en ? "Atlas Plan uses the local AX-01 database snapshot. Other modules use their demo data." : "Le Plan Atlas reprend les données AX-01 de la base locale. Les autres modules utilisent leurs données de démonstration.") : en ? 'Control Plan and user administration are unavailable in this preview. Core Tool pages use their own isolated sample data.'
        : 'Le Plan et l’administration des utilisateurs sont indisponibles dans cet aperçu. Les modules utilisent leurs propres données de démonstration isolées.'}</p>
    </>}
    {page === 'projects' && <ProjectDirectory contexts={contexts} select={() => {}} en={en} statuses={projectStatuses} />}
    {page === 'references' && <ReferenceData snapshot={fixture} en={en} pages={pages} />}
    <Suspense fallback={<p role="status">{en ? 'Loading…' : 'Chargement…'}</p>}>
      {page === 'thread' && <Intelligence key="thread" snapshot={fixture} />}
      {page === 'actions' && <Intelligence key="actions" snapshot={fixture} initialTab={4} />}
      {page === 'apqp' && <Apqp context={demoContext} />}
      {page === 'amdec' && <Amdec />}
      {page === 'msa' && <Msa />}
      {page === 'spc' && <Spc />}
      {page === 'plan' && __QNEXUS_LOCAL_SHOWCASE__ && <LocalPlan context={context} actor={fixture.scope.project} />}
      {page === 'ppap' && <Ppap context={ppapPreviewContext} />}
    </Suspense>
  </WorkspaceShell>
}
