import { createClient } from '@supabase/supabase-js'
import type { AdministrationDatabase } from '@/types/administration.types'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const supabase = url && publishableKey
  ? createClient<AdministrationDatabase>(url, publishableKey, {
      auth: { flowType: 'pkce', detectSessionInUrl: false },
    })
  : null
