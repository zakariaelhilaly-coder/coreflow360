import { useEffect, useState } from 'react'
import { contextKey, loadAccess, type AccessData } from '@/services/permissions/access'

export function useWorkspaceContext(userId: string, token: string) {
  const storageKey = 'nexqual-context:' + userId
  const [selected, setSelected] = useState(() => sessionStorage.getItem(storageKey) ?? '')
  const [request, setRequest] = useState(0)
  const [resolved, setResolved] = useState<{ token: string; request: number; data: AccessData | null }>()
  useEffect(() => {
    let active = true
    void loadAccess().then(
      data => { if (active) setResolved({ token, request, data }) },
      () => { if (active) setResolved({ token, request, data: null }) },
    )
    return () => { active = false }
  }, [token, request])
  useEffect(() => {
    const recheck = () => {
      if (document.visibilityState === 'visible') setRequest(value => value + 1)
    }
    window.addEventListener('focus', recheck)
    const timer = window.setInterval(recheck, 60_000)
    return () => { window.removeEventListener('focus', recheck); window.clearInterval(timer) }
  }, [])
  const access = resolved?.token === token ? resolved.data : undefined
  const contexts = access?.contexts ?? []
  const context = contexts.find(item => contextKey(item) === selected) ?? contexts[0]
  return {
    access, contexts, context, retry: () => setRequest(value => value + 1),
    select: (key: string) => {
      if (!contexts.some(item => contextKey(item) === key)) return
      setSelected(key)
      sessionStorage.setItem(storageKey, key)
    },
  }
}
