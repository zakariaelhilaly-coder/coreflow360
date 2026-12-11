import { lazy, Suspense } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { SignOut } from '@/features/auth/auth-forms'
import { CommandCenter, ProjectDirectory, ReferenceData } from '@/features/dashboard/command-center'
import { scopedProjection, workspaceSearch } from '@/features/dashboard/command-data'
import { useProjectStatuses } from '@/hooks/use-project-statuses'
import { useQualityProjection } from '@/hooks/use-quality-projection'
import { useWorkspaceContext } from '@/hooks/use-workspace-context'
import { WorkspaceShell } from '@/layouts/workspace-shell'
import { allowedPages, canReadQuality, workspacePage } from '@/layouts/workspace-navigation'
import { can, canAdministerSite, contextKey } from '@/services/permissions/access'
import { UserAdministration } from './user-administration'
import './workspace.css'

const AtelierWorkspace = lazy(() => import('@/features/atelier/workspace').then(module => ({ default: module.AtelierWorkspace })))
const SpcWorkspace = lazy(() => import('@/features/spc/workspace').then(module => ({ default: module.SpcWorkspace })))
const GridAdmin = lazy(() => import('@/features/amdec/grid-admin').then(module => ({ default: module.GridAdmin })))
const StudyList = lazy(() => import('@/features/amdec/study-list').then(module => ({ default: module.StudyList })))
const APQPWorkspace = lazy(() => import('@/features/apqp/apqp-workspace').then(module => ({ default: module.APQPWorkspace })))
const PPAPWorkspace = lazy(() => import('@/features/ppap/ppap-workspace').then(module => ({ default: module.PPAPWorkspace })))
const ControlPlanWorkspace = lazy(() => import('@/features/control-plan/control-plan-workspace').then(module => ({ default: module.ControlPlanWorkspace })))
const IntelligenceDashboard = lazy(() => import('@/features/dashboard/intelligence').then(module => ({ default: module.IntelligenceDashboard })))
const PpapMandates = lazy(() => import('@/features/ppap/ppap-official').then(module => ({ default: module.PpapMandates })))
const MsaWorkspace = lazy(() => import('@/features/msa/workspace').then(module => ({ default: module.MsaWorkspace })))

export function Workspace({ name, userId, token }: { name: string; userId: string; token: string }) {
  const { t, i18n } = useTranslation()
  const en = i18n.language?.startsWith('en') ?? false
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const page = workspacePage(pathname)
  const { access, contexts, context, retry, select } = useWorkspaceContext(userId, token)
  const projectStatuses = useProjectStatuses(contexts, Boolean(access) && (page === 'home' || page === 'projects'))
  const pages = allowedPages(contexts, context, true)
  const quality = canReadQuality(context)
  const { snapshot: fetched, retry: retryProjection } = useQualityProjection(context, quality)
  const snapshot = scopedProjection(context, fetched)
  const revocationKey = context && [contextKey(context), ...context.droits].join('|')
  const canReadAmdec = can(context, 'amdec', 'R')
  if (access && !pages.includes(page)) return <Navigate to="/espace" replace />

  const waiting = quality && fetched === undefined
  const error = quality && fetched !== undefined && !snapshot
  const loading = <p className="qn-empty" role="status">{t('contextLoading')}</p>
  const qualityLoad = error ? <div className="qn-alert" role="alert">
    {en ? 'Quality evidence unavailable.' : 'Preuves qualité indisponibles.'}
    <button className="qn-button" type="button" onClick={retryProjection}>{t('retry')}</button>
  </div> : loading
  return <WorkspaceShell name={name} contexts={contexts} context={context} onContext={select} pages={pages} page={page}
    search={workspaceSearch(contexts, context, snapshot, pages, en)} signOut={<SignOut />}>
    {access === undefined && loading}
    {access === null && <div className="qn-alert" role="alert">{t('contextUnavailable')}
      <button className="qn-button" type="button" onClick={retry}>{t('retry')}</button></div>}
    {page === 'home' && <CommandCenter name={name} contexts={contexts} active={context} snapshot={snapshot} waiting={waiting}
      error={error} contextsKnown={Boolean(access)} projectStatuses={projectStatuses} onRetry={retryProjection} object={params.get('objet')} pages={pages} en={en} />}
    {page === 'projects' && access && <ProjectDirectory contexts={contexts} select={select} en={en} statuses={projectStatuses} />}
    {page === 'references' && access && (snapshot ? <ReferenceData snapshot={snapshot} pages={pages} en={en} /> : qualityLoad)}
    {(page === 'thread' || page === 'actions') && access && (snapshot
      ? <Suspense fallback={loading}><IntelligenceDashboard key={revocationKey + page} snapshot={snapshot}
        initialTab={page === 'actions' ? 4 : 0} sourcePaths={Object.fromEntries(
          pages.filter(id => ['apqp','amdec','plan','msa','spc','ppap'].includes(id)).map(id => [id, '/espace/' + id]),
        )} /></Suspense> : qualityLoad)}
    {context && access && <Suspense key={revocationKey} fallback={loading}>
      {page === 'admin' && <>
        <UserAdministration context={context} catalogue={access.catalogue} actor={userId} />
        {canAdministerSite(contexts, context) && <PpapMandates key={context.site_id} site={context.site_id} />}
      </>}
      {page === 'atelier' && <AtelierWorkspace context={context} actor={userId} />}
      {page === 'spc' && <SpcWorkspace context={context} />}
      {page === 'apqp' && <APQPWorkspace context={context} />}
      {page === 'plan' && <><Link to="/espace" className="workspace-link">{t('backWorkspace')}</Link><ControlPlanWorkspace context={context} actor={userId} /></>}
      {page === 'ppap' && <PPAPWorkspace context={context} />}
      {page === 'msa' && <MsaWorkspace context={context} />}
      {page === 'amdec' && (canReadAmdec ? <StudyList context={context} /> : context.projet_id
        ? <GridAdmin project={context.projet_id} /> : <p>{t('amdecSelectProject')}</p>)}
    </Suspense>}
  </WorkspaceShell>
}
