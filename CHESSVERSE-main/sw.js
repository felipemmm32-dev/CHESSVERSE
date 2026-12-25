/* Kingora · service worker
   - O app abre offline (bot, treinadores, problemas funcionam sem internet).
   - Supabase (login, partidas, chat) NUNCA é guardado em cache.
   - Ao publicar uma versão nova do site, mude o número em CACHE para forçar a atualização. */
const CACHE = 'kingora-v5';
const CORE = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/mobile.js', '/mobile.css'];
const CDN = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Nada de cache para API, login e realtime
  if (url.hostname.endsWith('supabase.co') || url.hostname.endsWith('google.com') ||
      url.hostname.endsWith('googleapis.com') || url.pathname.startsWith('/.well-known/')) return;

  // Abrir o app: tenta a rede; sem internet, usa a cópia guardada
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('/index.html', copy)); return res; })
        .catch(() => caches.match('/index.html').then(r => r || caches.match('/')))
    );
    return;
  }

  // Arquivos do próprio site e bibliotecas (supabase-js, chess.js): usa o cache e atualiza em segundo plano
  if (url.origin === location.origin || CDN.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(cached => {
        const net = fetch(req).then(res => {
          if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});
