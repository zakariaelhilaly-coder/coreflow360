import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Brand, LanguageControl } from '@/features/auth/auth-layout'
import { APQPWorkspace } from '@/features/apqp/apqp-workspace'
import { demoContext } from './preview-data'
import '@/i18n'
import '@/index.css'
import '@/features/admin/workspace.css'
import './preview.css'

export function Preview() {
  return <main className="workspace apqp-preview-root">
    <header className="workspace-header"><Brand /><LanguageControl /></header>
    <div className="apqp-preview-banner" role="note">
      <strong>Prévisualisation locale</strong>
      <span>Données fictives isolées · création simulée en mémoire · aucune connexion Supabase</span>
    </div>
    <div className="workspace-body"><APQPWorkspace context={demoContext} /></div>
  </main>
}

createRoot(document.getElementById('root')!).render(<StrictMode><Preview /></StrictMode>)
