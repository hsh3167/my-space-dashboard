'use strict';
// Security-first Service Worker for My Space PWA.
// Caches ONLY same-origin static UI shell files; never caches Supabase, Google OAuth/Drive,
// password reset pages, non-GET requests, or authenticated API responses.
const CACHE_PREFIX = 'myspace-shell-';
const CACHE_NAME = 'myspace-shell-dev';
const STATIC_EXT = /\.(?:html|css|js|mjs|svg|png|webmanifest)$/i;
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './styles.css',
  './projects.css',
  './banner.css',
  './health/health.css',
  './app.js',
  './projects.js',
  './banner.js',
  './pwa.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(SHELL_FILES.map((path) => cache.add(new Request(path, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function isCacheableStatic(request, url) {
  if (request.method !== 'GET') return false;
  if (url.origin !== self.location.origin) return false;
  if (request.headers.has('authorization') || request.cache === 'no-store') return false;
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return false;
  if (/\/assets\/password(?:\.|$)/i.test(url.pathname)) return false;
  return request.mode === 'navigate' || STATIC_EXT.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (!isCacheableStatic(request, url)) return;

  if (request.mode === 'navigate') {
    const indexKey = new URL('./index.html', self.registration.scope).href;
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok && fresh.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);
          void cache.put(indexKey, fresh.clone());
        }
        return fresh;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(indexKey)) || (await cache.match(new URL('./', self.registration.scope).href)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const fresh = await fetch(request);
      if (fresh && fresh.ok && fresh.type === 'basic') {
        void cache.put(request, fresh.clone());
      }
      return fresh;
    } catch {
      return (await cache.match(request)) || (await cache.match(url.pathname)) || Response.error();
    }
  })());
});
