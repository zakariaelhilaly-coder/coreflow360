import type { ReactNode } from 'react'
import { Globe2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import './auth.css'

export function Brand() {
  return <span className="auth-brand"><img src={brandMark} alt="" />Q-NEXUS</span>
}

const brandMark = `${import.meta.env.BASE_URL}favicon.svg`

export function LanguageControl() {
  const { t, i18n } = useTranslation()
  return (
    <label className="auth-language">
      <Globe2 size={16} aria-hidden="true" />
      <span className="sr-only">{t('language')}</span>
      <select value={i18n.language} onChange={(event) => void i18n.changeLanguage(event.target.value)}>
        <option value="fr">FR</option>
        <option value="en">EN</option>
      </select>
    </label>
  )
}

export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <main className="auth-shell">
      <aside className="auth-story">
        <Brand />
        <div className="auth-story-copy">
          <p className="auth-headline">{t('headline')}</p>
          <p>{t('description')}</p>
        </div>
        <div className="auth-schematic" aria-hidden="true">
          <div className="auth-axis" />
          <div className="auth-orbit auth-orbit-outer" />
          <div className="auth-orbit auth-orbit-inner" />
          <div className="auth-orbit auth-orbit-core" />
          <div className="auth-node auth-node-one" />
          <div className="auth-node auth-node-two" />
          <div className="auth-node auth-node-three" />
          <img src={brandMark} alt="" />
        </div>
      </aside>
      <section className="auth-panel">
        <div className="auth-panel-bar"><span className="auth-mobile-brand"><Brand /></span><LanguageControl /></div>
        <p className="auth-mobile-slogan">{t('headline')}</p>
        <div className="auth-panel-content">{children}</div>
      </section>
    </main>
  )
}
