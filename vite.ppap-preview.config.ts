import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('./preview/ppap', import.meta.url))
const source = fileURLToPath(new URL('./src', import.meta.url))
const fixtureService = fileURLToPath(new URL('./preview/ppap/mock-service.ts', import.meta.url))
const noSupabase = fileURLToPath(new URL('./preview/ppap/no-supabase.ts', import.meta.url))
const publicDir = fileURLToPath(new URL('./public', import.meta.url))

export default defineConfig({
  root,
  envDir: root,
  publicDir,
  configFile: false,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '@/features/ppap/ppap-service', replacement: fixtureService },
      { find: '@/lib/supabase', replacement: noSupabase },
      { find: '@', replacement: source },
    ],
  },
  server: { host: '127.0.0.1', port: 4179, strictPort: true },
  preview: { host: '127.0.0.1', port: 4179, strictPort: true },
})
