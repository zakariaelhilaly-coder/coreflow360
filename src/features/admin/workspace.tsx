import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Gauge, Building2, ClipboardCheck, ClipboardList, FileCheck2, FolderKanban, UsersRound } from 'lucide-react'
import { SignOut } from '@/features/auth/auth-forms'
import { Brand, LanguageControl } from '@/features/auth/auth-layout'
import { can, canAdministerSite, contextKey, loadAccess, type AccessData } from '@/services/permissions/access'
import { UserAdministration } from './user-administration'
import './workspace.css'

const SpcWorkspace = lazy(() => import('@/features/spc/workspace').then(module => ({ default: module.SpcWorkspace })))
const GridAdmin = lazy(() => import('@/features/amdec/grid-admin').then(module => ({ default: module.GridAdmin })))
const StudyList = lazy(() => import('@/features/amdec/study-list').then(module => ({ default: module.StudyList })))
const APQPWorkspace = lazy(() => import('@/features/apqp/apqp-workspace').then(module => ({ default: module.APQPWorkspace })))
const PPAPWorkspace = lazy(() => import('@/features/ppap/ppap-workspace').then(module => ({ default: module.PPAPWorkspace })))
const ControlPlanWorkspace = lazy(() => import('@/features/control-plan/control-plan-workspace')
  .then(module => ({ default: module.ControlPlanWorkspace })))

const MsaWorkspace = lazy(() => import('@/features/msa/workspace').then(module => ({ default: module.MsaWorkspace })))

export function Workspace({ name, userId, token }: { name: string; userId: string; token: string }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const storageKey = `nexqual-context:${userId}`
  const [selected, setSelected] = useState(() => sessionStorage.getItem(storageKey) ?? '')
  const [loaded, setLoaded] = useState<{ token: string; data: AccessData | null }>()
  const [revision, setRevision] = useState(0)
  const spc = pathname === '/espace/spc'
  const amdec = pathname === '/espace/amdec'
  const admin = pathname === '/administration/utilisateurs'
  const apqp = pathname === '/espace/apqp'
  const ppap = pathname === '/espace/ppap'
  const plan = pathname === '/espace/plan'
  const msa = pathname === '/espace/msa'

  useEffect(() => {
    let live = true
    void loadAccess().then(
      data => { if (live) setLoaded({ token, data }) },
      () => { if (live) setLoaded({ token, data: null }) },
    )
    return () => { live = false }
  }, [token, revision])

  useEffect(() => {
    const recheck = () => {
      if (document.visibilityState === 'visible') setRevision(value => value + 1)
    }
    window.addEventListener('focus', recheck)
    const timer = window.setInterval(recheck, 60_000)
    return () => {
      window.removeEventListener('focus', recheck)
      window.clearInterval(timer)
    }
  }, [])

  const access = loaded?.token === token ? loaded.data : undefined
  const contexts = access?.contexts ?? []
  const current = contexts.find(context => contextKey(context) === selected) ?? contexts[0]
  const canAdminister = canAdministerSite(contexts, current)
  const canReadMsa = can(current, 'msa', 'R')
  if (msa && access && !canReadMsa) return <Navigate to="/espace" replace />
  const canReadAmdec = can(current, 'amdec', 'R')
  const canManageGrids = can(current, 'modeles', 'G')
  if (spc && access && !can(current, 'spc', 'R')) return <Navigate to="/espace" replace />
  if (amdec && access && !canReadAmdec && !canManageGrids) return <Navigate to="/espace" replace />
  if (admin && access && !canAdminister) return <Navigate to="/espace" replace />
  if ((apqp || ppap || plan) && access && !current) return <Navigate to="/espace" replace />
  const canOpenApqp = can(current,'apqp','R') || can(current,'apqp','C') || (!current?.projet_id && (can(current,'modeles','G') || can(current,'comptes','G')))
  if (apqp && access && current && !canOpenApqp) return <Navigate to="/espace" replace />
  if (ppap && access && current && !can(current, 'ppap', 'R') && !can(current, 'ppap', 'C')) return <Navigate to="/espace" replace />

  const mayOpenPlan = can(current, 'plan', 'R')
  if (plan && access && !mayOpenPlan) return <Navigate to="/espace" replace />

  return <main className="workspace">
    <header className="workspace-header"><Brand /><LanguageControl /></header>
    <div className="workspace-body">
      {current && <label className="workspace-context">
        <Building2 size={19} aria-hidden="true" />
        <span>{t('context')}</span>
        <select value={contextKey(current)} onChange={event => {
          setSelected(event.target.value)
          sessionStorage.setItem(storageKey, event.target.value)
        }}>
          {contexts.map(context => <option key={contextKey(context)} value={contextKey(context)}>
            {context.entreprise} · {context.site} · {context.projet ?? t('siteScope')}
          </option>)}
        </select>
      </label>}
      {access === undefined && <p role="status">{t('contextLoading')}</p>}
      {access === null && <div className="workspace-feedback" role="alert">{t('contextUnavailable')}
        <button className="auth-secondary" onClick={() => {
          setLoaded(undefined)
          setRevision(value => value + 1)
        }}>{t('retry')}</button></div>}
      {(admin || amdec || spc || msa) && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {apqp && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {ppap && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {plan && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {admin && current && canAdminister && access &&
        <UserAdministration key={current.site_id} context={current} catalogue={access.catalogue} actor={userId} />}
      <Suspense fallback={<p role="status">{t('contextLoading')}</p>}>
      {spc && current && access && <SpcWorkspace key={contextKey(current)} context={current} />}
      {apqp && current && access && <APQPWorkspace key={`${current.site_id}:${current.projet_id ?? 'site'}`} context={current} />}
      {ppap && current && access && <PPAPWorkspace key={`${current.site_id}:${current.projet_id ?? 'site'}`} context={current} />}
      {plan && current && mayOpenPlan && access &&
        <ControlPlanWorkspace key={contextKey(current)} context={current} actor={userId} />}
      {msa && current && canReadMsa && <MsaWorkspace key={contextKey(current)} context={current} />}
      {amdec && current && canReadAmdec && <StudyList key={contextKey(current)} context={current} />}
      {amdec && canManageGrids && !canReadAmdec && (current?.projet_id
        ? <GridAdmin key={current.projet_id} project={current.projet_id} /> : <p>{t('amdecSelectProject')}</p>)}
      </Suspense>
      {!admin && !amdec && !apqp && !ppap && !spc && !msa && !plan && <section className="workspace-home">
        <p>{t('workspace')}</p>
        <h1>{t('welcome', { name })}</h1>
        <p>{t('connected')}</p>
        {access && !current && <p>{t('noContext')}</p>}
        {canAdminister && <Link className="workspace-link" to="/administration/utilisateurs">
          <UsersRound size={18} />{t('users')}
        </Link>}
        {current && canOpenApqp && <Link className="workspace-link" to="/espace/apqp">
          <FolderKanban size={18} />{t('apqpTitle')}
        </Link>}
        {current && (can(current, 'ppap', 'R') || can(current, 'ppap', 'C')) && <Link className="workspace-link" to="/espace/ppap">
          <FileCheck2 size={18} />{t('ppapTitle')}
        </Link>}
        {mayOpenPlan && <Link className="workspace-link" to="/espace/plan">
          <ClipboardCheck size={18} />{t('controlPlan.title')}
        </Link>}
        {current && can(current, 'spc', 'R') && <Link className="workspace-link" to="/espace/spc">SPC</Link>}
        {(canReadAmdec || canManageGrids) && <Link className="workspace-link" to="/espace/amdec">
          <ClipboardList size={18} />{t('amdecStudies')}
        </Link>}
        {canReadMsa && <Link className="workspace-link" to="/espace/msa"><Gauge size={18} />MSA</Link>}
        <SignOut />
      </section>}
    </div>
  </main>
}
