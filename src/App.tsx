import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AuthForm, RecoveryPage, SignOut } from '@/features/auth/auth-forms'
import { AuthLayout } from '@/features/auth/auth-layout'
import { useAuth, type AuthState } from '@/features/auth/use-auth'
import '@/i18n'

const Workspace = lazy(() => import('@/features/admin/workspace').then(module => ({ default: module.Workspace })))

const emailInvitationsEnabled = import.meta.env.VITE_QNEXUS_EMAIL_INVITES === 'true'

function Login({ auth }: { auth: AuthState }) {
  const { t } = useTranslation()
  const { state } = useLocation()
  if (auth.session === undefined || (auth.session && !auth.recovery && !auth.access)) {
    return <AuthLayout><p role="status">{t('loading')}</p></AuthLayout>
  }
  if (auth.recovery) return <Navigate to="/reinitialiser" replace />
  if (auth.access?.kind === 'allowed') return <Navigate to={typeof state?.ppapShare === 'string'
    ? { pathname: '/espace/ppap', search: new URLSearchParams({ 'ppap-share': state.ppapShare }).toString() }
    : '/espace'} replace />
  if (auth.access) {
    return <AuthLayout>
      <h1>{t('denied')}</h1>
      <p className="auth-error" role="alert">{t(auth.access.kind)}</p>
      {auth.access.kind === 'unavailable' &&
        <button type="button" className="auth-secondary" onClick={auth.recheck}>{t('retry')}</button>}
      <SignOut />
    </AuthLayout>
  }
  return <AuthLayout><AuthForm mode="login" updated={state?.passwordUpdated === true} /></AuthLayout>
}

function PrivateHome({ auth }: { auth: AuthState }) {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  if (auth.session === undefined || (auth.session && !auth.recovery && !auth.access)) {
    return <AuthLayout><p role="status">{t('loading')}</p></AuthLayout>
  }
  if (auth.recovery) return <Navigate to="/reinitialiser" replace />
  if (auth.access?.kind !== 'allowed' || !auth.session) return <Navigate to="/connexion"
    state={pathname === '/espace/ppap' ? { ppapShare: new URLSearchParams(search).get('ppap-share') } : undefined} replace />
  return <Suspense fallback={<AuthLayout><p role="status">{t('loading')}</p></AuthLayout>}>
    <Workspace key={auth.session.user.id} name={auth.access.name} userId={auth.session.user.id}
      token={auth.session.access_token} />
  </Suspense>
}

export function AppRoutes() {
  const auth = useAuth()
  return <Routes>
    <Route path="/connexion" element={<Login auth={auth} />} />
    <Route path="/mot-de-passe-oublie" element={<AuthLayout><AuthForm mode="forgot" /></AuthLayout>} />
    <Route path="/reinitialiser" element={<AuthLayout><RecoveryPage auth={auth} /></AuthLayout>} />
    {emailInvitationsEnabled && <Route path="/invitation" element={<AuthLayout><RecoveryPage auth={auth} invitation /></AuthLayout>} />}
    <Route path="/espace" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/projets" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/actions" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/referentiels" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/intelligence" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/atelier" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/spc" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/msa" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/amdec" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/apqp" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/ppap" element={<PrivateHome auth={auth} />} />
    <Route path="/espace/plan" element={<PrivateHome auth={auth} />} />
    <Route path="/administration/utilisateurs" element={<PrivateHome auth={auth} />} />
    <Route path="*" element={<Navigate to="/espace" replace />} />
  </Routes>
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>
}
