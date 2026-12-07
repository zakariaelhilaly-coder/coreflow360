const url = process.env.VITE_SUPABASE_URL?.trim()
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

if (!url || !key) {
  console.error('Renseignez les deux variables Supabase dans .env.local.')
  process.exit(1)
}

if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
  console.error('Utilisez la clé publiable Supabase (sb_publishable_…).')
  process.exit(1)
}

const project = URL.parse(url)
if (!project || project.protocol !== 'https:' || project.username || project.password) {
  console.error('Renseignez l’URL HTTPS du projet Supabase.')
  process.exit(1)
}

try {
  const response = await fetch(new URL('/auth/v1/settings', project), {
    headers: { apikey: key },
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })

  if (!response.ok) {
    console.error(`L’API Supabase a répondu HTTP ${response.status}.`)
    process.exitCode = 1
  } else {
    const settings = await response.json()
    if (typeof settings?.external !== 'object' || !settings.external) {
      throw new Error('Réponse inattendue')
    }
    console.log('Connexion Supabase vérifiée via l’API Auth.')
  }
} catch {
  console.error('Impossible de vérifier l’API Auth Supabase. Vérifiez l’URL et l’accès réseau.')
  process.exitCode = 1
}
