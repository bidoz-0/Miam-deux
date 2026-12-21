// Photos du catalogue : télécharge chaque photo source (image.image_url_full), la réduit
// (800 px de large, WebP) dans assets/photos/REC-xxx.webp, puis fait pointer
// image.image_url_thumb vers cette copie servie par le site. Les photos déjà faites sont gardées.
// Crée aussi la miniature (320 px) du planning et des courses dans assets/photos/petites/.
// Usage (dans GitHub Actions, avec sharp installé) : node scripts/photos.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import sharp from 'sharp'

const SITE = 'https://bidoz-0.github.io/Miam-deux/'
const sleep = ms => new Promise(r => setTimeout(r, ms))

// Wikimedia limite les téléchargements : une photo à la fois, en réessayant après une pause.
async function download(url) {
  if (url.includes('wikimedia.org/wiki/Special:FilePath/') && !url.includes('width=')) url += (url.includes('?') ? '&' : '?') + 'width=1000'
  for (let essai = 1; essai <= 6; essai++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'MiamDeuxPhotos/1.0 (https://github.com/bidoz-0/Miam-deux)' } })
    const type = r.headers.get('content-type') || ''
    if (r.ok && type.startsWith('image/')) return Buffer.from(await r.arrayBuffer())
    if (r.status !== 429 && r.status < 500) throw new Error(`${r.status} ${type}`)
    await sleep(5000 * essai)
  }
  throw new Error('trop de refus du serveur')
}

mkdirSync('assets/photos/petites', { recursive: true })
let faites = 0, gardees = 0, erreurs = []
for (const f of readdirSync('catalogue/recettes').sort()) {
  const path = 'catalogue/recettes/' + f, d = JSON.parse(readFileSync(path, 'utf8'))
  if (!d.image?.image_url_full) continue
  const file = `assets/photos/${d.id}.webp`, url = SITE + file
  const nouvelle = !existsSync(file)
  if (nouvelle) {
    try {
      const src = await download(d.image.image_url_full)
      await sharp(src).rotate().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 72 }).toFile(file)
      faites++
      if (d.image.image_url_full.includes('wikimedia')) await sleep(1500)
    } catch (e) { erreurs.push(`${d.id} : ${e.message}`); continue }
  } else gardees++
  const petite = `assets/photos/petites/${d.id}.webp`
  if (nouvelle || !existsSync(petite)) await sharp(file).resize({ width: 320, withoutEnlargement: true }).webp({ quality: 70 }).toFile(petite)
  if (d.image.image_url_thumb !== url) {
    d.image.image_url_thumb = url
    writeFileSync(path, JSON.stringify(d, null, 2) + '\n')
  }
}
console.log(`${faites} photos réduites, ${gardees} déjà faites.`)
if (erreurs.length) { console.log(`${erreurs.length} échec(s) — la photo d'origine reste utilisée :\n` + erreurs.join('\n')); process.exitCode = 1 }
