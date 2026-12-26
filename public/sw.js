// Pages come from the network first, so new pieces show up straight away.
// Images and built files come from the cache first, so repeat visits open instantly.
const CACHE = 'hand-picked-men-2'
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/cloth/wool.webp'])).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', (e) => {
  const { request: r } = e, u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin) return
  const keep = (key) => (res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)) } return res }
  if (r.mode === 'navigate') e.respondWith(fetch(r).then(keep('/')).catch(() => caches.match('/')))
  else if (/^\/(assets|cloth|icons)\//.test(u.pathname)) e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then(keep(r))))
})
