import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, Mail } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import type { TranslationKey } from '@/i18n'
import type { AuthState } from './use-auth'

function messageFor(error: { code?: string; status?: number }): TranslationKey {
  if (error.code === 'invalid_credentials') return 'invalidCredentials'
  if (error.code === 'user_banned') return 'suspended'
  if (error.code === 'weak_password') return 'weakPassword'
  if (error.code === 'same_password') return 'samePassword'
  if (error.status === 429) return 'rateLimit'
  return 'unavailable'
}

type Mode = 'login' | 'forgot' | 'reset'

const copy = {
  login: { title: 'login', intro: 'loginIntro', action: 'signIn', pending: 'signingIn' },
  forgot: { title: 'forgotTitle', intro: 'forgotIntro', action: 'send', pending: 'sending' },
  reset: { title: 'resetTitle', intro: 'resetIntro', action: 'save', pending: 'saving' },
} as const

export function AuthForm({ mode, updated = false }: { mode: Mode; updated?: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<TranslationKey>()
  const [sent, setSent] = useState(false)
  const labels = copy[mode]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    setError(undefined)
    setSent(false)
    if (mode === 'reset' && password !== form.get('confirmation')) {
      setError('mismatch')
      return
    }
    setBusy(true)
    try {
      if (mode === 'login') {
        const { error: failure } = await supabase.auth.signInWithPassword({ email, password })
        if (failure) setError(messageFor(failure))
      } else if (mode === 'forgot') {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: new URL('/reinitialiser', window.location.origin).href,
        })
        if (failure) setError(messageFor(failure))
        else setSent(true)
      } else {
        const { error: failure } = await supabase.auth.updateUser({ password })
        if (failure) {
          setError(messageFor(failure))
          return
        }
        const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' })
        if (signOutError) setError(messageFor(signOutError))
        else navigate('/connexion', { replace: true, state: { passwordUpdated: true } })
      }
    } catch {
      setError('unavailable')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="auth-form-icon">{mode === 'login' ? <LockKeyhole size={24} /> : <KeyRound size={24} />}</div>
      <h1>{t(labels.title)}</h1>
      <p className="auth-intro">{t(labels.intro)}</p>
      {!supabase && <p className="auth-notice" role="status">{t('unconfigured')}</p>}
      {error && <p className="auth-error" role="alert">{t(error)}</p>}
      {(sent || updated) && <p className="auth-notice" role="status">{t(sent ? 'sent' : 'updated')}</p>}
      <form className="auth-form" onSubmit={submit} aria-busy={busy}>
        {mode !== 'reset' && (
          <label className="auth-field" htmlFor="auth-email">
            {t('email')}
            <span className="auth-input"><Mail size={18} aria-hidden="true" />
              <input id="auth-email" name="email" type="email" autoComplete="username" placeholder={t('emailPlaceholder')} required />
            </span>
          </label>
        )}
        {mode !== 'forgot' && (
          <div className="auth-field">
            <div className="auth-field-row">
              <label htmlFor="auth-password">{t(mode === 'reset' ? 'newPassword' : 'password')}</label>
              {mode === 'login' && <Link to="/mot-de-passe-oublie">{t('forgot')}</Link>}
            </div>
            <span className="auth-input"><LockKeyhole size={18} aria-hidden="true" />
              <input id="auth-password" name="password" type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'reset' ? 'new-password' : 'current-password'}
                minLength={mode === 'reset' ? 8 : undefined} placeholder={t('passwordPlaceholder')} required />
              <button type="button" className="auth-password-toggle" onClick={() => setShowPassword(!showPassword)}
                aria-label={t(showPassword ? 'hide' : 'show')}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </div>
        )}
        {mode === 'reset' && (
          <label className="auth-field" htmlFor="auth-confirmation">{t('confirmPassword')}
            <span className="auth-input"><LockKeyhole size={18} aria-hidden="true" />
              <input id="auth-confirmation" name="confirmation" type="password" autoComplete="new-password" minLength={8} required />
            </span>
          </label>
        )}
        <button className="auth-primary" type="submit" disabled={busy || !supabase}>
          {t(busy ? labels.pending : labels.action)}<ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>
      {mode === 'login' && <p className="auth-footer">{t('accessNotice')}</p>}
      {mode === 'forgot' && <Link className="auth-back" to="/connexion"><ArrowLeft size={17} aria-hidden="true" />{t('back')}</Link>}
      {mode === 'reset' && <SignOut />}
    </>
  )
}

export function SignOut() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  async function endSession() {
    if (!supabase || pending) return
    setPending(true)
    setFailed(false)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) setFailed(true)
      else navigate('/connexion', { replace: true })
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }
  return <div className="auth-sign-out">
    {failed && <p className="auth-error" role="alert">{t('unavailable')}</p>}
    <button className="auth-secondary" type="button" disabled={pending} onClick={() => void endSession()}>
      {t(pending ? 'signingOut' : 'signOut')}
    </button>
  </div>
}

export function RecoveryPage({ auth, invitation = false }: { auth: AuthState; invitation?: boolean }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const code = params.get(invitation ? 'token_hash' : 'code')
  const locationHash = new URLSearchParams(window.location.hash.slice(1))
  const callbackError = params.has('error') || params.has('error_code') || locationHash.has('error_code')
  const initialized = auth.session !== undefined
  const beginPasswordSetup = auth.beginPasswordSetup
  const exchange = useRef<{ code: string; pending: Promise<boolean> }>(undefined)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!code || !supabase || !initialized) return
    if (exchange.current?.code !== code) {
      exchange.current = {
        code,
        pending: (invitation
          ? supabase.auth.verifyOtp({ token_hash: code, type: 'invite' }).then(({ data, error }) => {
              if (error || !data.session) return false
              beginPasswordSetup(data.session)
              return true
            })
          : supabase.auth.exchangeCodeForSession(code).then(({ error }) => !error))
          .catch(() => false),
      }
    }
    let active = true
    void exchange.current.pending.then((ok) => {
      if (!active) return
      setFailed(!ok)
      navigate(invitation ? '/invitation' : '/reinitialiser', { replace: true })
    })
    return () => { active = false }
  }, [beginPasswordSetup, code, initialized, invitation, navigate])

  if (!callbackError && !failed && supabase) {
    if (code || auth.session === undefined) return <p role="status">{t('loading')}</p>
    if (auth.recovery && auth.session) return <AuthForm mode="reset" />
  }
  return <><h1>{t('resetTitle')}</h1><p className="auth-error" role="alert">{t('invalidLink')}</p>
    <Link className="auth-back" to="/mot-de-passe-oublie">{t('forgot')}</Link></>
}
