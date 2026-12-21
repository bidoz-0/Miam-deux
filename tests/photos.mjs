import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { localCatalog } from '../scripts/catalogue-local.mjs'

// Miniatures du planning, et photos gardées après une mise à jour de l’appli.
export async function photos(browser) {
  const list = dir => readdirSync(dir).filter(f => f.endsWith('.webp'))
  assert.deepEqual(list('assets/photos/petites'), list('assets/photos'), 'une miniature par photo : lancer scripts/photos.mjs')

  let version = 'un', photo = 'assets/photos/REC-001.webp'
  const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', webp: 'image/webp', json: 'application/json' }
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0].replace(/^\/Miam-deux\//, '') || 'index.html'
    res.setHeader('content-type', mime[path.split('.').pop()] || 'application/octet-stream')
    res.setHeader('cache-control', 'no-store')
    if (path === 'recettes.json') return res.end(JSON.stringify(localCatalog()))
    if (path.startsWith('assets/photos/')) {
      return photo ? res.end(readFileSync(photo)) : res.writeHead(503).end()
    }
    if (!/^(index\.html|sw\.js|(css|js)\/[\w.-]+)$/.test(path)) return res.writeHead(404).end()
    const text = readFileSync(path)
    res.end(path === 'index.html' ? text.toString().replaceAll('?v=dev', '?v=' + version) : text)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const page = await browser.newPage()
  try {
    await page.goto('http://127.0.0.1:' + server.address().port + '/Miam-deux/')
    await page.waitForFunction(() => data.length && !catalogLoading)

    // La miniature d’abord, la grande photo si elle manque, l’emoji en dernier.
    const [small, full] = await page.evaluate(() => {
      const box = document.createElement('div')
      box.innerHTML = thumb(data.findIndex(d => d[5].endsWith('/REC-001.webp')))
      const img = box.firstChild.querySelector('img'), first = img.src
      thumbFallback(img)
      const second = img.src
      thumbFallback(img)
      if (box.querySelector('img')) throw new Error('l’image en échec doit laisser place à l’emoji')
      return [first, second]
    })
    assert.match(small, /\/assets\/photos\/petites\/REC-001\.webp$/)
    assert.match(full, /\/assets\/photos\/REC-001\.webp$/)

    // Après un vote, la carte du dessous passe devant sans être recréée : sinon sa photo clignote.
    await page.evaluate(() => {
      authGate.innerHTML = ''
      for (const d of data) d[5] = d[5].replace('https://bidoz-0.github.io', location.origin)
      render()
    })
    await page.waitForSelector('#splash', { state: 'detached' })
    for (const name of ['Aimer', 'Passer', 'Grosse envie']) {
      await page.evaluate(() => { window.nextPhoto = document.querySelector('.behind img'); window.votes = s.v[s.u].length })
      await page.getByRole('button', { name, exact: true }).click()
      await page.waitForFunction(() => s.v[s.u].length > votes)
      assert.deepEqual(await page.evaluate(() => [document.querySelector('#card img') === nextPhoto,
        document.querySelectorAll('#card').length, document.querySelectorAll('.behind').length,
        document.querySelector('#card').getAttribute('aria-hidden'), document.querySelector('.deck').className,
        [...view.children].map(x => x.className)]), [true, 1, 1, null, 'deck stacked', ['catBar', 'deck stacked', 'actions']])
    }
    assert.ok(await page.evaluate(() => { const card = document.querySelector('#card'); render(); return card === document.querySelector('#card') }),
      'un rendu dû à la synchro garde la carte')

    // Changer d’onglet remet les mêmes images, au lieu d’en recréer qui passeraient par l’emoji.
    const same = await page.evaluate(async () => {
      const wait = () => new Promise(r => setTimeout(r, 300)), images = () => [...view.querySelectorAll('.thumb img, .food img')]
      const dish = data.findIndex(d => d[5].endsWith('/REC-001.webp'))
      s.plan[0] = dish; s.plan[1] = dish
      const card = images(), result = []
      go(2); await wait()
      const week = images()
      go(0); await wait()
      result.push(images().every(x => card.includes(x)))
      go(2); await wait()
      result.push(week.length === 2 && images().length === 2 && images().every(x => week.includes(x)))
      go(0)
      return result
    })
    assert.deepEqual(same, [true, true])

    // fetch plutôt qu’une balise img : la page garde les images en mémoire et ne redemande rien.
    const width = () => page.evaluate(async () => {
      const response = await fetch('assets/photos/REC-001.webp')
      return response.ok ? (await createImageBitmap(await response.blob())).width : 0
    })
    const stored = () => page.evaluate(async () => {
      const cache = await caches.open((await caches.keys()).find(k => k.endsWith(':photos')))
      const hit = await cache.match('assets/photos/REC-001.webp')
      return hit ? (await createImageBitmap(await hit.blob())).width : 0
    })
    const until = async size => {
      for (let k = 0; k < 50 && await stored() !== size; k++) await page.waitForTimeout(100)
      assert.equal(await stored(), size)
    }
    await page.waitForFunction(() => navigator.serviceWorker.controller)
    const big = await width()
    assert.ok(big > 320)
    await until(big)

    // Nouvelle version en ligne : l’ancien cache part, les photos restent, même sans réseau.
    version = 'deux'; photo = ''
    await page.reload()
    await page.waitForFunction(async () => {
      const keys = await caches.keys()
      return keys.some(k => k.endsWith('?v=deux')) && !keys.some(k => k.endsWith('?v=un'))
    })
    assert.equal(await width(), big)

    // Photo remplacée sous le même nom : l’ancienne s’affiche, la nouvelle prend sa place ensuite.
    photo = 'assets/photos/petites/REC-001.webp'
    await width()
    await until(320)
  } finally {
    await page.close()
    server.close()
  }
  console.log('OK : miniatures, photos gardées après une mise à jour')
}
