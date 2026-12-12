import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, Mail } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { restorePasswordSession, supabase } from '@/lib/supabase'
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

type PasswordCallback =
  | { kind: 'none' | 'invalid' }
  | { kind: 'pkce'; value: string; flowId?: string }
  | { kind: 'otp'; value: string }
  | { kind: 'fragment'; access_token: string; refresh_token: string }

function passwordCallback(search: string, hash: string, invitation: boolean): PasswordCallback {
  const query = new URLSearchParams(search)
  const fragment = new URLSearchParams(hash.slice(1))
  const kind = invitation ? 'invite' : 'recovery'
  if ([query, fragment].some(params => params.has('error') || params.has('error_code') || params.has('error_description'))) {
    return { kind: 'invalid' }
  }
  const codes = query.getAll('code')
  const hashes = query.getAll('token_hash')
  const flowIds = query.getAll('sb_flow_id')
  if (fragment.has('sb_flow_id') || flowIds.length > 1 ||
    (flowIds.length && (!codes.length || !/^[a-zA-Z0-9_-]{8,64}$/.test(flowIds[0])))) return { kind: 'invalid' }
  const access = fragment.getAll('access_token')
  const refresh = fragment.getAll('refresh_token')
  const types = fragment.getAll('type')
  if (query.has('access_token') || query.has('refresh_token') || fragment.has('code') || fragment.has('token_hash')) {
    return { kind: 'invalid' }
  }
  if (access.length || refresh.length || types.length) {
    return !codes.length && !hashes.length && access.length === 1 && refresh.length === 1 &&
      types.length === 1 && types[0] === kind && access[0] && refresh[0]
      ? { kind: 'fragment', access_token: access[0], refresh_token: refresh[0] }
      : { kind: 'invalid' }
  }
  const queryTypes = query.getAll('type')
  if (queryTypes.length > 1 || (queryTypes.length && queryTypes[0] !== kind)) return { kind: 'invalid' }
  if (codes.length || hashes.length) {
    if (!invitation && codes.length === 1 && !hashes.length && codes[0]) return { kind: 'pkce', value: codes[0], flowId: flowIds[0] }
    if (!codes.length && hashes.length === 1 && hashes[0]) return { kind: 'otp', value: hashes[0] }
    return { kind: 'invalid' }
  }
  return queryTypes.length ? { kind: 'invalid' } : { kind: 'none' }
}

export function RecoveryPage({ auth, invitation = false }: { auth: AuthState; invitation?: boolean }) {
  const { search, hash } = useLocation()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [callback] = useState(() => passwordCallback(search, hash, invitation))
  const [result, setResult] = useState<'pending' | 'failed' | 'ready'>('pending')
  const exchange = useRef<Promise<boolean>>(undefined)
  const initialized = auth.session !== undefined
  const currentUser = auth.session?.user.id
  const beginPasswordSetup = auth.beginPasswordSetup

  useEffect(() => {
    if (callback.kind !== 'none' && (search || hash)) {
      navigate(invitation ? '/invitation' : '/reinitialiser', { replace: true })
    }
  }, [callback.kind, hash, invitation, navigate, search])

  useEffect(() => {
    if (!initialized || !supabase || callback.kind === 'invalid' || callback.kind === 'none') return
    const client = supabase
    exchange.current ??= (async () => {
      if (callback.kind === 'pkce') {
        // Supabase emits PASSWORD_RECOVERY only for a recovery PKCE verifier.
        if (currentUser) return false
        const options = callback.flowId ? { flowId: callback.flowId } : undefined
        const { error } = await client.auth.exchangeCodeForSession(callback.value, options)
        return !error
      }
      if (callback.kind === 'fragment') {
        const restored = await restorePasswordSession(callback, currentUser)
        if (!restored) return false
        beginPasswordSetup(restored)
        return true
      }
      if (callback.kind !== 'otp' || currentUser) return false
      const { data, error } = await client.auth.verifyOtp({ token_hash: callback.value, type: invitation ? 'invite' : 'recovery' })
      if (error || !data.session) return false
      beginPasswordSetup(data.session)
      return true
    })().catch(() => false)
    let active = true
    void exchange.current.then(ok => { if (active) setResult(ok ? 'ready' : 'failed') })
    return () => { active = false }
  }, [beginPasswordSetup, callback, currentUser, initialized, invitation])

  if (callback.kind !== 'invalid' && result !== 'failed' && supabase) {
    if (!initialized || (callback.kind !== 'none' && result === 'pending')) return <p role="status">{t('loading')}</p>
    if (auth.recovery && auth.session) return <AuthForm mode="reset" />
  }
  return <><h1>{t('resetTitle')}</h1><p className="auth-error" role="alert">{t('invalidLink')}</p>
    <Link className="auth-back" to="/mot-de-passe-oublie">{t('forgot')}</Link></>
}
