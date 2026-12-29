import assert from 'node:assert/strict'
import { duo, phone } from './regressions.mjs'

// Retrait d’un menu, minuteurs en arrière-plan, menus ajoutés hors ligne des deux côtés.
const at = '2026-12-22T12:00:00'
const add = (p, name) => p.evaluate(n => { shop([data.findIndex(d => d[0] === n)], 2); transfer() }, name)
const drop = (p, name) => p.evaluate(n => { pickMenu(listMenus().findIndex(m => m[2] === key(n))); dropMenu() }, name)
const rows = p => p.evaluate(() => list().map(r => prettyQty(r[0])).sort())

const checks = {
  async 'retrait d’un menu sans toucher aux ajouts à la main'(browser) {
    const p = await phone(browser, {})
    await p.clock.setFixedTime(at)
    await p.open(false)
    const run = async (before, after = []) => {
      await p.evaluate(b => { s.guest = true; list().length = 0; s.shopMenus = []; b.forEach(queueItem); go(3) }, before)
      await add(p, 'Shakshuka')
      await p.evaluate(b => { b.forEach(queueItem); render() }, after)
      await drop(p, 'Shakshuka')
      return rows(p)
    }
    assert.deepEqual(await run([]), [])
    assert.deepEqual(await run(['Lait']), ['Lait'])
    // Même libellé, sans quantité : ajouté avant puis après le menu.
    assert.deepEqual(await run(['Oignon jaune']), ['Oignon jaune'])
    assert.deepEqual(await run([], ['Oignon jaune']), ['Oignon jaune'])
    // Même libellé, avec quantité : il reste exactement ce qui a été ajouté à la main.
    assert.deepEqual(await run(['3 · Oignon jaune']), ['3 · Oignon jaune'])
    assert.deepEqual(await run([], ['3 · Oignon jaune']), ['3 · Oignon jaune'])
    // Chaque plat du catalogue part sans laisser de reste d’arrondi.
    assert.deepEqual(await p.evaluate(() => data.map((d, i) => {
      for (const n of [1, 2, 3, 7]) {
        list().length = 0; s.shopMenus = []
        shop([i], n); modal.querySelectorAll('input').forEach(e => { e.checked = true }); transfer()
        pickMenu(0); dropMenu()
        if (list().length) return [d[0], n, list().map(r => r[0])]
      }
    }).filter(Boolean)), [])
    return [p]
  },
  async 'minuteur à l’heure après une mise en arrière-plan'(browser) {
    const p = await phone(browser, {})
    await p.clock.install({ time: new Date(at) })
    await p.open(false)
    await p.evaluate(() => { s.guest = true; detail(data.findIndex(d => d[8].stepList.some(x => x.timer >= 5))) })
    const timer = p.locator('.stepTimer').first(), mins = parseInt((await timer.innerText()).match(/\d+/)[0])
    const read = async () => (await timer.innerText()).trim()
    const isRunning = () => timer.evaluate(el => el.classList.contains('running'))
    const back = () => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) })
    await timer.click()
    // fastForward : le temps passe mais chaque minuterie ne se déclenche qu’une fois, comme sur un téléphone en veille.
    await p.clock.fastForward(120000); await back()
    assert.equal(await isRunning(), true)
    assert.equal(await read(), (mins - 2) + ':00')
    await timer.click()
    await p.clock.fastForward(60000); await back()
    assert.equal(await isRunning(), false)
    assert.equal(await read(), (mins - 2) + ':00')
    await timer.click()
    await p.clock.fastForward(mins * 60000); await back()
    assert.match(await read(), /Terminé/)
    return [p]
  },
  async 'frigo partagé : ajouter, retirer et synchroniser entre deux téléphones'(browser) {
    const t = duo(), a = await phone(browser, t), b = await phone(browser, t, 'b')
    // Même clé dans un autre espace : elle ne doit jamais être supprimée.
    t.pantry_items.push({ space_id: 'a', item_key: 'feta', name: 'Feta' })
    for (const p of [a, b]) await p.open()
    const stock = p => p.evaluate(() => [...s.pantry].sort())
    await a.evaluate(() => { stockAdd('Feta'); stockAdd('Riz'); s.pantryQty.feta = [200, 'g']; persist() })
    await a.sent(); await b.evaluate(() => resumeSync())
    assert.deepEqual(await stock(b), ['Feta', 'Riz'])
    // Les quantités d’un aliment restent propres à chaque appareil.
    assert.equal(await b.evaluate(() => s.pantryQty.feta), undefined)
    await b.evaluate(() => stockRemove(s.pantry.indexOf('Feta')))
    await b.sent(); await a.evaluate(() => resumeSync())
    for (const p of [a, b]) {
      assert.deepEqual(await stock(p), ['Riz'])
      await p.open(); assert.deepEqual(await stock(p), ['Riz'])
    }
    assert.equal(await a.evaluate(() => s.pantryQty.feta), undefined)
    assert.deepEqual(t.pantry_items.filter(r => r.space_id === 'a').map(r => r.item_key), ['feta'])
    await a.evaluate(() => stockAdd('Feta')); await a.sent()
    await b.evaluate(() => resumeSync()); assert.deepEqual(await stock(b), ['Feta', 'Riz'])
    // Retrait hors ligne, réouverture puis envoi : ne pas écraser l’ajout de l’autre téléphone.
    await b.evaluate(() => { Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); stockRemove(s.pantry.indexOf('Feta')) })
    await a.evaluate(() => stockAdd('Carottes')); await a.sent()
    await b.open(); await b.sent()
    await a.evaluate(() => resumeSync())
    for (const p of [a, b]) assert.deepEqual(await stock(p), ['Carottes', 'Riz'])
    assert.deepEqual(t.pantry_items.map(r => [r.space_id, r.item_key]).sort(), [['a', 'feta'], ['ab', 'carottes'], ['ab', 'riz']])
    return [a, b]
  },
  async 'menus ajoutés aux courses hors ligne des deux côtés'(browser) {
    const t = duo(), a = await phone(browser, t), b = await phone(browser, t, 'b')
    for (const p of [a, b]) { await p.clock.setFixedTime(at); await p.open() }
    const offline = off => a.evaluate(o => { Object.defineProperty(navigator, 'onLine', { value: !o, configurable: true }); if (!o) return resumeSync() }, off)
    const menus = p => p.evaluate(() => s.shopMenus.map(m => [m[2], m[3]]).sort())
    await add(a, 'Salade grecque'); await a.sent()
    await b.evaluate(() => resumeSync())
    await offline(true)
    await add(a, 'Shakshuka'); await drop(a, 'Salade grecque')
    await add(b, 'Fajitas au poulet'); await b.sent()
    await offline(false); await a.sent()
    await b.evaluate(() => resumeSync())
    for (const p of [a, b]) assert.deepEqual(await menus(p), [['fajitas au poulet', 1], ['shakshuka', 1]])
    // Une réponse perdue après un envoi réussi ne compte pas le menu deux fois.
    await a.evaluate(() => { const q = window.query; window.query = async op => { const r = await q(op); if (op.table === 'user_recipes' && op.rows) { window.query = q; return { error: {} } } return r } })
    await add(a, 'Salade grecque')
    await a.waitForFunction(() => cloud.retry > 0)
    await a.evaluate(() => pushCloudSnapshot()); await a.sent()
    assert.equal(t.user_recipes[0].payload[1].length, 3)
    assert.ok(t.user_recipes[0].payload[1].every(m => m[3] === 1))
    return [a, b]
  }
}
export async function fiabilite(browser) {
  let failed = ''
  for (const [name, check] of Object.entries(checks)) {
    try { for (const p of await check(browser)) { assert.deepEqual([p.refused, p.errors], [[], []]); await p.close() } }
    catch (e) { failed += '\n' + name + ' — ' + e.message }
  }
  if (failed) throw new Error(failed)
  console.log('OK : ' + Object.keys(checks).join(', '))
}
