import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

type Access =
  | { kind: 'allowed'; name: string }
  | { kind: 'suspended' | 'noAccess' | 'unavailable' }

const recoveryKey = 'coreflow-password-recovery'

async function checkAccess(session: Session): Promise<Access> {
  if (!supabase) return { kind: 'unavailable' }
  const userId = session.user.id
  const [profile, membership] = await Promise.all([
    supabase.from('utilisateur').select('nom,statut').eq('id', userId).maybeSingle(),
    supabase.from('membre_entreprise').select('id').eq('utilisateur_id', userId).eq('statut', 'actif').limit(1),
  ])
  if (profile.error || membership.error) return { kind: 'unavailable' }
  if (profile.data?.statut === 'suspendu') return { kind: 'suspended' }
  if (profile.data?.statut !== 'actif' || !membership.data?.length) return { kind: 'noAccess' }
  return { kind: 'allowed', name: profile.data.nom }
}

export function useAuth() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [recovery, setRecovery] = useState(false)
  const [result, setResult] = useState<{ token: string; access: Access }>()
  const [check, setCheck] = useState(0)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, updated) => {
      if (!updated) sessionStorage.removeItem(recoveryKey)
      if (event === 'PASSWORD_RECOVERY' && updated) {
        sessionStorage.setItem(recoveryKey, updated.user.id)
      }
      setRecovery(Boolean(updated && sessionStorage.getItem(recoveryKey) === updated.user.id))
      setSession(updated)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const recheck = useCallback(() => setCheck((value) => value + 1), [])
  const beginPasswordSetup = useCallback((updated: Session) => {
    sessionStorage.setItem(recoveryKey, updated.user.id)
    setSession(updated)
    setRecovery(true)
  }, [])
  useEffect(() => {
    if (!session || recovery) return
    let active = true
    void checkAccess(session)
      .catch((): Access => ({ kind: 'unavailable' }))
      .then((access) => {
        if (active) setResult({ token: session.access_token, access })
      })
    return () => { active = false }
  }, [session, recovery, check])

  useEffect(() => {
    if (!session || recovery) return
    const recheckVisible = () => {
      if (document.visibilityState === 'visible') recheck()
    }
    window.addEventListener('online', recheckVisible)
    window.addEventListener('focus', recheckVisible)
    document.addEventListener('visibilitychange', recheckVisible)
    const timer = window.setInterval(recheckVisible, 60_000)
    return () => {
      window.removeEventListener('online', recheckVisible)
      window.removeEventListener('focus', recheckVisible)
      document.removeEventListener('visibilitychange', recheckVisible)
      window.clearInterval(timer)
    }
  }, [session, recovery, recheck])

  const access = session && result?.token === session.access_token ? result.access : null
  return { session, recovery, access, recheck, beginPasswordSetup }
}

export type AuthState = ReturnType<typeof useAuth>
