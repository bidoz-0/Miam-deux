// Mesure temporaire : poids, temps et adresse finale de chaque photo du catalogue (lecture seule).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
const rows = []
for (const f of readdirSync('catalogue/recettes').sort()) {
  const d = JSON.parse(readFileSync('catalogue/recettes/' + f, 'utf8'))
  if (!d.image) continue
  for (const kind of ['image_url_thumb', 'image_url_full']) {
    const url = d.image[kind]
    if (kind === 'image_url_full' && url === d.image.image_url_thumb) continue
    const t0 = Date.now()
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'MiamDeuxPhotoAudit/1.0 (github actions)' } })
      const buf = Buffer.from(await r.arrayBuffer())
      rows.push({ id: d.id, kind, status: r.status, ko: Math.round(buf.length / 1024), ms: Date.now() - t0, type: r.headers.get('content-type'), redirige: r.redirected, finale: r.url, cache: r.headers.get('cache-control') })
    } catch (e) { rows.push({ id: d.id, kind, erreur: e.message }) }
  }
}
writeFileSync('catalogue/_photos-rapport.json', JSON.stringify(rows, null, 1) + '\n')
const thumbs = rows.filter(r => r.kind === 'image_url_thumb' && r.ko)
const tot = thumbs.reduce((a, r) => a + r.ko, 0)
console.log(`${thumbs.length} photos affichées, ${Math.round(tot / 1024)} Mo au total, moyenne ${Math.round(tot / thumbs.length)} Ko`)
