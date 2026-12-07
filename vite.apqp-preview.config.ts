import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('./preview/apqp', import.meta.url))
const source = fileURLToPath(new URL('./src', import.meta.url))
const fixtureService = fileURLToPath(new URL('./preview/apqp/mock-service.ts', import.meta.url))
const publicDir = fileURLToPath(new URL('./public', import.meta.url))

export default defineConfig({
  root,
  publicDir,
  configFile: false,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '@/features/apqp/apqp-service', replacement: fixtureService },
      { find: '@', replacement: source },
    ],
  },
  server: { host: '127.0.0.1', port: 4178, strictPort: true },
  preview: { host: '127.0.0.1', port: 4178, strictPort: true },
})
