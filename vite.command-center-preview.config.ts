import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))
const root = path('./preview/command-center')
export default defineConfig({
  root,
  envDir: root,
  publicDir: path('./public'),
  plugins: [react(), tailwindcss()],
  resolve: { alias: [
    { find: '@/features/apqp/apqp-service', replacement: path('./preview/apqp/mock-service.ts') },
    { find: '@/features/ppap/ppap-service', replacement: path('./preview/ppap/mock-service.ts') },
    { find: '@/lib/supabase', replacement: path('./preview/ppap/no-supabase.ts') },
    { find: '@', replacement: path('./src') },
  ] },
  server: { host: '127.0.0.1', port: 4184, strictPort: true },
})
