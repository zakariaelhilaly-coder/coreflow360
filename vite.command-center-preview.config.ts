import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))
const root = path('./preview/command-center')
const localShowcase = process.env.QNEXUS_LOCAL_SHOWCASE === '1'
export default defineConfig({
  cacheDir: process.env.QNEXUS_VITE_CACHE,
  root,
  envDir: root,
  publicDir: path('./public'),
  define: { __QNEXUS_LOCAL_SHOWCASE__: JSON.stringify(localShowcase) },
  plugins: [react(), tailwindcss()],
  resolve: { alias: [
    ...(localShowcase ? [{ find: /^\.\/control-plan-service$/, replacement: path('./preview/command-center/local-plan.ts') }] : []),
    { find: '@/features/apqp/apqp-service', replacement: path('./preview/apqp/mock-service.ts') },
    { find: '@/features/ppap/ppap-service', replacement: path('./preview/ppap/mock-service.ts') },
    { find: '@/lib/supabase', replacement: path('./preview/ppap/no-supabase.ts') },
    { find: '@', replacement: path('./src') },
  ] },
  server: { host: '127.0.0.1', port: 4184, strictPort: true },
})
