import { useState, type ReactNode } from 'react'
import { Activity, Bell, Building2, ChevronRight, Factory, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { GlobalSearch } from '@/components/workspace/global-search'
import type { SearchEntry } from '@/components/workspace/search-data'
import { Brand, LanguageControl } from '@/features/auth/auth-layout'
import { contextKey, type AccessContext } from '@/services/permissions/access'
import { navigation, type WorkspacePage } from './workspace-navigation'
import '@/components/workspace/design.css'
import './workspace-shell.css'

export function WorkspaceShell({ name, contexts, context, onContext, pages, page, search, signOut, demo, children }: {
  name: string; contexts: AccessContext[]; context?: AccessContext; onContext: (key: string) => void;
  pages: WorkspacePage[]; page: WorkspacePage; search: SearchEntry[]; signOut?: ReactNode; demo?: boolean; children: ReactNode
}) {
  const { t, i18n } = useTranslation()
  const en = i18n.language?.startsWith('en') ?? false
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  const title = navigation[page].name[en ? 1 : 0]
  const firstName = name.trim().split(/[. +@]+/)[0]
  const profileLabel = firstName ? firstName[0].toLocaleUpperCase() + firstName.slice(1) : name
  const groups = [{ id: 'work', name: en ? 'Workspace' : 'Espace de travail' },
    { id: 'tools', name: 'Core Tools' }, { id: 'settings', name: en ? 'Management' : 'Gestion' }]
  return <div className="workspace qn qn-shell" data-collapsed={collapsed} data-mobile={mobile}>
    <a className="qn-skip" href="#workspace-content">{en ? 'Skip to content' : 'Aller au contenu'}</a>
    <aside className="qn-sidebar" id="qn-navigation">
      <div className="qn-sidebar-brand"><div className="qn-identity"><Brand /><small>Quality Management Platform</small></div>
        <button type="button" className="qn-icon qn-collapse" onClick={() => setCollapsed(value => !value)}
          aria-label={collapsed ? (en ? 'Expand sidebar' : 'Déployer la navigation') : (en ? 'Collapse sidebar' : 'Rétracter la navigation')}
          aria-expanded={!collapsed}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
        <button type="button" className="qn-icon qn-mobile-close" aria-label={en ? 'Close navigation' : 'Fermer la navigation'}
          onClick={() => setMobile(false)}><X size={19} /></button></div>
      <nav aria-label={en ? 'Workspace navigation' : 'Navigation de l’espace de travail'}>
        {groups.map(group => {
          const entries = pages.filter(id => navigation[id].group === group.id)
          return entries.length > 0 && <section key={group.id}><h2>{group.name}</h2>
            {entries.map(id => {
              const item = navigation[id]
              const Icon = item.icon
              const label = item.name[en ? 1 : 0]
              return <NavLink end key={id} to={item.path} aria-label={label} title={label} onClick={() => setMobile(false)}>
                <Icon size={17} aria-hidden="true" /><span>{label}</span></NavLink>
            })}
          </section>
        })}
      </nav>
      <div className="qn-industrial" aria-hidden="true"><Factory /></div>
    </aside>
    <div className="qn-body">
      <header className="qn-topbar">
        <button type="button" className="qn-button qn-mobile-toggle" onClick={() => setMobile(value => !value)} aria-expanded={mobile}
          aria-controls="qn-navigation" aria-label={en ? 'Toggle navigation' : 'Afficher la navigation'}><Menu size={19} /></button>
        {context && <label className="qn-context">
          <Building2 size={17} aria-hidden="true" /><span className="sr-only">{t('context')}</span>
          <select value={contextKey(context)} onChange={event => onContext(event.target.value)}>
            {contexts.map(item => <option key={contextKey(item)} value={contextKey(item)}>
              {item.entreprise} · {item.site} · {item.projet ?? t('siteScope')}</option>)}
          </select>
        </label>}
        <div className="qn-top-actions">
          {demo && <span className="qn-badge">{en ? 'Demo mode' : 'Mode démonstration'}</span>}
          <GlobalSearch key={context ? contextKey(context) + context.droits.join('|') : 'none'} entries={search} en={en} onContext={onContext} />
          {pages.includes('actions') && <Link className="qn-button qn-actions-link" to={navigation.actions.path}
            aria-label={en ? 'Open actions and signals' : 'Ouvrir les actions et signaux'}><Bell size={17} aria-hidden="true" /></Link>}
          <LanguageControl />
          <details className="qn-profile"><summary aria-label={en ? 'User profile' : 'Profil utilisateur'}><span className="qn-avatar" aria-hidden="true">{profileLabel.slice(0, 1)}</span><span>{profileLabel}</span></summary>
            <div>{name}</div>
          </details>
          {signOut && <div className="qn-signout">{signOut}</div>}
        </div>
      </header>
      <main className="qn-content" id="workspace-content" tabIndex={-1}>
        {page !== 'home' && <nav aria-label={en ? 'Breadcrumb' : 'Fil d’Ariane'} className="qn-breadcrumb">
          <Activity size={14} aria-hidden="true" />
          <Link to={navigation.home.path}>Command Center</Link><ChevronRight size={13} />
          <span aria-current="page">{title}</span>
        </nav>}
        {page !== 'home' && <header className="qn-page-intro"><h1>{title}</h1>{context && <p>{context.site} · {context.projet ?? t('siteScope')}</p>}</header>}
        {children}
      </main>
    </div>
  </div>
}
