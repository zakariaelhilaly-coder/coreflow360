import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const path = (value: string) => fileURLToPath(new URL(value, import.meta.url))
const root = path('./preview/mobile')
export default defineConfig({
  root, envDir: root, publicDir: path('./public'), plugins: [react(), tailwindcss()],
  resolve: { alias: [
    { find: '@/lib/supabase', replacement: path('./preview/ppap/no-supabase.ts') },
    { find: '@', replacement: path('./src') },
  ] },
  server: { host: '127.0.0.1', port: 4185, strictPort: true },
})
