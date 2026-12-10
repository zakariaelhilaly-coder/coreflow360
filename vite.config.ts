import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { publicAppCache } from './scripts/pwa-assets.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { VITE_SUPABASE_PUBLISHABLE_KEY: key } = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_')
  if (key?.trim() && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key.trim())) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY doit contenir une clé publiable Supabase (sb_publishable_…).')
  }

  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [react(), tailwindcss(), publicAppCache()],
    // Keep responsive media queries compatible with the Android 33 reference WebView.
    build: { cssTarget: 'chrome101' },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
    },
  }
})
