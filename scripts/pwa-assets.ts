import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

export function publicAppCache(): Plugin {
  return {
    name: 'qnexus-public-pwa',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).filter(name => /^assets\/[\w.-]+\.(js|css|woff2?|svg|png)$/.test(name))
      const entries = Object.values(bundle).filter(item => item.type === 'chunk' && item.isEntry)
      const startup = new Set(['/index.html', '/manifest.webmanifest', '/favicon.svg', '/pwa-192.png', '/pwa-512.png'])
      function include(name: string) {
        if (!assets.includes(name) || startup.has('/' + name)) return
        startup.add('/' + name)
        const item = bundle[name]
        if (item?.type === 'chunk') item.imports.forEach(include)
      }
      entries.forEach(entry => include(entry.fileName))
      assets.filter(name => name.endsWith('.css')).forEach(include)
      const version = createHash('sha256').update(assets.sort().join('|')).digest('hex').slice(0, 16)
      const source = [
        "const PREFIX = 'qnexus-public-';",
        'const CACHE = PREFIX + ' + JSON.stringify(version) + ';',
        'const STARTUP = ' + JSON.stringify([...startup]) + ';',
        'const PUBLIC = new Set(' + JSON.stringify([...startup, ...assets.map(name => '/' + name)]) + ');',
        "self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(STARTUP))));",
        "self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));",
        "self.addEventListener('fetch', event => {",
        "  const request = event.request;",
        "  const url = new URL(request.url);",
        "  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('authorization') || url.search) return;",
        "  const route = /^\\/(?:$|connexion\\/?$|espace(?:\\/[a-z-]+)?\\/?$)/.test(url.pathname);",
        "  if (request.mode === 'navigate' && route) {",
        "    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(cache => cache.match('/index.html'))));",
        "    return;",
        "  }",
        "  if (!PUBLIC.has(url.pathname) || url.pathname === '/index.html' || request.mode === 'navigate') return;",
        "  event.respondWith(caches.open(CACHE).then(async cache => {",
        "    const cached = await cache.match(request);",
        "    if (cached) return cached;",
        "    const reply = await fetch(request);",
        "    if (reply.ok && !reply.redirected && !/private|no-store/i.test(reply.headers.get('cache-control') || '')) await cache.put(request, reply.clone());",
        "    return reply;",
        "  }));",
        "});",
      ].join('\n')
      this.emitFile({ type: 'asset', fileName: 'qnexus-sw.js', source })
    },
  }
}
