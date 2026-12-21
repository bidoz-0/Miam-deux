// Limiter le cache à cette application et à ses ressources publiques.
const scope = self.registration.scope
const prefix = 'miam-deux:' + scope + ':'
const version = new URL(self.location.href).search
const name = prefix + version
// Les photos ne changent presque jamais : leur cache survit aux mises à jour de l’appli.
const photos = prefix + 'photos'
const root = new URL('index.html', scope).href
const local = path => new URL(path, scope).href

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(name)
  const html = await fetch(root, {cache:'reload'})
  if (!html.ok) throw new Error('Page indisponible')
  const text = await html.clone().text()
  const files = Array.from(text.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g), m => m[1])
  if (!files.length || files.some(f => !f.endsWith(version))) throw new Error('Publication en cours')
  await cache.addAll(files.map(local))
  await cache.put(root, html)
  await Promise.allSettled(['prix.json','recettes.json','manifest.webmanifest','assets/icons/icon-192.png',
    'assets/icons/icon-512.png','assets/icons/apple-touch-icon.png'].map(f => cache.add(local(f))))
  await self.skipWaiting()
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== name && key !== photos) await caches.delete(key)
  await self.clients.claim()
})()))

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return
  const path = req.url.slice(scope.length)
  const home = req.mode === 'navigate' && ['', 'index.html'].includes(path.split('?')[0])
  if (!home && !/^(?:js\/|css\/|assets\/(?:photos|icons)\/|(?:prix|recettes)\.json$|manifest\.webmanifest$)/.test(path)) return
  if (path.startsWith('assets/photos/')) {
    // Photo déjà vue : affichée tout de suite, puis vérifiée en arrière-plan au cas où elle a été remplacée.
    const fresh = (async () => {
      const response = await fetch(req)
      if (response.ok) await (await caches.open(photos)).put(req, response.clone()).catch(()=>{})
      return response
    })()
    event.waitUntil(fresh.catch(()=>{}))
    event.respondWith(caches.open(photos).then(cache => cache.match(req)).then(cached => cached || fresh))
    return
  }
  event.respondWith((async () => {
    const cache = await caches.open(name)
    if (home) {
      // Ne jamais enregistrer une URL de connexion ou de récupération de compte.
      try {
        const response = await fetch(req, {signal:AbortSignal.timeout(4500)})
        if (response.ok) return response
      } catch {}
      return cache.match(root)
    }
    const cached = await cache.match(req)
    if (cached && version !== '?v=dev' && req.cache !== 'reload') return cached
    try {
      const response = await fetch(req)
      if (response.ok) await cache.put(req, response.clone()).catch(()=>{})
      return response
    } catch (e) {
      if (cached) return cached
      throw e
    }
  })())
})
