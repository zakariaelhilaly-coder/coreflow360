import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Building2, ClipboardList, UsersRound } from 'lucide-react'
import { SignOut } from '@/features/auth/auth-forms'
import { Brand, LanguageControl } from '@/features/auth/auth-layout'
import { GridAdmin } from '@/features/amdec/grid-admin'
import { StudyList } from '@/features/amdec/study-list'
import { can, canAdministerSite, contextKey, loadAccess, type AccessData } from '@/services/permissions/access'
import { UserAdministration } from './user-administration'
import './workspace.css'

export function Workspace({ name, userId, token }: { name: string; userId: string; token: string }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const storageKey = `nexqual-context:${userId}`
  const [selected, setSelected] = useState(() => sessionStorage.getItem(storageKey) ?? '')
  const [loaded, setLoaded] = useState<{ token: string; data: AccessData | null }>()
  const [revision, setRevision] = useState(0)
  const amdec = pathname === '/espace/amdec'
  const admin = pathname === '/administration/utilisateurs'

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
  const canReadAmdec = can(current, 'amdec', 'R')
  const canManageGrids = can(current, 'modeles', 'G')
  if ((admin && access && !canAdminister) || (amdec && access && !canReadAmdec && !canManageGrids)) return <Navigate to="/espace" replace />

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
      {(admin || amdec) && <Link to="/espace" className="workspace-link"><ArrowLeft size={16} />{t('backWorkspace')}</Link>}
      {admin && current && canAdminister && access &&
        <UserAdministration key={current.site_id} context={current} catalogue={access.catalogue} actor={userId} />}
      {amdec && current && canReadAmdec && <StudyList key={contextKey(current)} context={current} />}
      {amdec && canManageGrids && !canReadAmdec && (current?.projet_id
        ? <GridAdmin key={current.projet_id} project={current.projet_id} /> : <p>{t('amdecSelectProject')}</p>)}
      {!admin && !amdec && <section className="workspace-home">
        <p>{t('workspace')}</p>
        <h1>{t('welcome', { name })}</h1>
        <p>{t('connected')}</p>
        {access && !current && <p>{t('noContext')}</p>}
        {canAdminister && <Link className="workspace-link" to="/administration/utilisateurs">
          <UsersRound size={18} />{t('users')}
        </Link>}
        {(canReadAmdec || canManageGrids) && <Link className="workspace-link" to="/espace/amdec">
          <ClipboardList size={18} />{t('amdecStudies')}
        </Link>}
        <SignOut />
      </section>}
    </div>
  </main>
}
