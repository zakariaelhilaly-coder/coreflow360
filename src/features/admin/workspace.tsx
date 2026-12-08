import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Building2, FileCheck2, FolderKanban, Ruler, UsersRound } from 'lucide-react'
import { SignOut } from '@/features/auth/auth-forms'
import { Brand, LanguageControl } from '@/features/auth/auth-layout'
import { can, canAdministerSite, contextKey, loadAccess, type AccessData } from '@/services/permissions/access'
import { UserAdministration } from './user-administration'
import { APQPWorkspace } from '@/features/apqp/apqp-workspace'
import { PPAPWorkspace } from '@/features/ppap/ppap-workspace'
import { MsaWorkspace } from '@/features/msa/msa-workspace'
import './workspace.css'

export function Workspace({ name, userId, token }: { name: string; userId: string; token: string }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const storageKey = `nexqual-context:${userId}`
  const [selected, setSelected] = useState(() => sessionStorage.getItem(storageKey) ?? '')
  const [loaded, setLoaded] = useState<{ token: string; data: AccessData | null }>()
  const [revision, setRevision] = useState(0)
  const admin = pathname === '/administration/utilisateurs'
  const apqp = pathname === '/espace/apqp'
  const ppap = pathname === '/espace/ppap'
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
  if (admin && access && !canAdminister) return <Navigate to="/espace" replace />
  if ((apqp || ppap || msa) && access && !current) return <Navigate to="/espace" replace />
  if (apqp && access && current && !can(current, 'apqp', 'R') && !can(current, 'apqp', 'C')) return <Navigate to="/espace" replace />
  if (ppap && access && current && !can(current, 'ppap', 'R') && !can(current, 'ppap', 'C')) return <Navigate to="/espace" replace />
  if (msa && access && !can(current, 'msa', 'R')) return <Navigate to="/espace" replace />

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
      {admin && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {apqp && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {ppap && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {admin && current && canAdminister && access &&
        <UserAdministration key={current.site_id} context={current} catalogue={access.catalogue} actor={userId} />}
      {apqp && current && access && <APQPWorkspace key={`${current.site_id}:${current.projet_id ?? 'site'}`} context={current} />}
      {ppap && current && access && <PPAPWorkspace key={`${current.site_id}:${current.projet_id ?? 'site'}`} context={current} />}
      {msa && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {msa && current && access && <MsaWorkspace key={contextKey(current)} context={current} userId={userId}
        siteWrite={{ create: contexts.some(item => item.site_id === current.site_id && item.projet_id === null && can(item, 'msa', 'C')),
          update: contexts.some(item => item.site_id === current.site_id && item.projet_id === null && can(item, 'msa', 'U')) }} />}
      {!admin && !apqp && !ppap && !msa && <section className="workspace-home">
        <p>{t('workspace')}</p>
        <h1>{t('welcome', { name })}</h1>
        <p>{t('connected')}</p>
        {access && !current && <p>{t('noContext')}</p>}
        {canAdminister && <Link className="workspace-link" to="/administration/utilisateurs">
          <UsersRound size={18} />{t('users')}
        </Link>}
        {current && (can(current, 'apqp', 'R') || can(current, 'apqp', 'C')) && <Link className="workspace-link" to="/espace/apqp">
          <FolderKanban size={18} />{t('apqpTitle')}
        </Link>}
        {current && (can(current, 'ppap', 'R') || can(current, 'ppap', 'C')) && <Link className="workspace-link" to="/espace/ppap">
          <FileCheck2 size={18} />{t('ppapTitle')}
        </Link>}
        {can(current, 'msa', 'R') && <Link className="workspace-link" to="/espace/msa">
          <Ruler size={18} />{t('msaTitle')}
        </Link>}
        <SignOut />
      </section>}
    </div>
  </main>
}
