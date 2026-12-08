import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Brand, LanguageControl } from '@/features/auth/auth-layout'
import { PPAPWorkspace } from '@/features/ppap/ppap-workspace'
import { ppapPreviewContext } from './preview-data'
import '@/i18n'
import '@/index.css'
import '@/features/admin/workspace.css'
import './preview.css'

export function Preview() {
  return <main className="workspace ppap-preview-root">
    <header className="workspace-header"><Brand /><LanguageControl /></header>
    <div className="ppap-preview-banner" role="note"><strong>Prévisualisation locale</strong><span>Données fictives isolées · aucun accès Supabase · aucune sauvegarde</span></div>
    <div className="workspace-body"><PPAPWorkspace context={ppapPreviewContext} /></div>
  </main>
}

createRoot(document.getElementById('root')!).render(<StrictMode><Preview /></StrictMode>)
