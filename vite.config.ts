import { createHash } from 'node:crypto'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

function offline(): Plugin {
  return {
    name: 'dice-lab-offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const files = Object.keys(bundle).sort()
        const hash = createHash('sha256')
        for (const name of files) {
          const entry = bundle[name]
          hash.update(name).update(entry.type === 'chunk' ? entry.code : entry.source)
        }
        const version = hash.digest('hex').slice(0, 16)
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `const prefix = 'dice-lab:' + self.registration.scope + ':';
const cacheName = prefix + ${JSON.stringify(version)};
const urls = ${JSON.stringify(files)}.map(name => new URL(name, self.registration.scope).href);
const index = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(urls)));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    const path = new URL(request.url).pathname;
    if (path !== new URL(self.registration.scope).pathname && path !== new URL(index).pathname) return;
    event.respondWith(fetch(request).catch(async () => (await caches.open(cacheName)).match(index)));
  } else if (urls.includes(request.url)) {
    // Fingerprinted assets have the same contents across request headers.
    event.respondWith(caches.open(cacheName).then(async cache => (
      await cache.match(request.url, { ignoreVary: true })
    ) ?? fetch(request)));
  }
});`,
        })
      },
    },
  }
}

export default defineConfig({ base: './', plugins: [offline()] })
