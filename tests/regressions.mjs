import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { localCatalog } from '../scripts/catalogue-local.mjs'

// Bugs déjà corrigés. Faux Supabase en mémoire, qui refuse comme le vrai les clés en double dans un envoi.
const catalog = localCatalog()
const url = pathToFileURL(resolve('index.html')).href
const KEYS = { swipes: ['user_id', 'dish_key'], meal_plans: ['space_id', 'week_start', 'slot'], pantry_items: ['space_id', 'item_key'] }

export async function phone(browser, tables, me = 'a') {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(9000)
  page.refused = []; page.dialogs = []; page.errors = []
  page.on('pageerror', e => page.errors.push(e.message))
  page.on('dialog', d => { page.dialogs.push(d.message()); return d.accept() })
  await page.route('https://**', r => r.abort())
  await page.exposeFunction('query', ({ table, rows, filter, del, single }) => {
    const all = tables[table] ??= [], hit = r => filter.every(([k, v]) => v.includes(r[k]))
    if (del) { tables[table] = all.filter(r => !hit(r)); return { data: null } }
    if (rows) {
      const id = r => (KEYS[table] || ['id']).map(k => r[k]).join('|')
      if (new Set(rows.map(id)).size < rows.length) { page.refused.push(table); return { error: { message: '21000' } } }
      for (const r of rows) { const old = all.find(x => id(x) === id(r)); old ? Object.assign(old, r) : all.push({ ...r }) }
      return { data: null }
    }
    const found = all.filter(hit)
    return { data: single ? found[0] ?? null : found }
  })
  page.open = async (connect = true) => {
    await page.goto(url)
    await page.waitForSelector('#splash', { state: 'detached' })
    await page.evaluate(async ({ catalog, me, connect }) => {
      applyCatalog(catalog); render()
      if (!connect) return
      cloud.sb = { channel: () => ({ on() {}, subscribe() {} }), removeChannel() {}, from(table) {
        const op = { table, filter: [] }
        const q = { select: () => q, order: () => q, or: () => q, eq: (k, v) => q.in(k, [v]),
          in: (k, v) => { op.filter.push([k, v]); return q }, maybeSingle: () => { op.single = true; return q },
          upsert: rows => { op.rows = rows; return q }, update: () => ({ eq: async () => ({ data: null }) }),
          delete: () => { op.del = true; return q }, then: (a, b) => window.query(op).then(a, b) }
        return q
      } }
      cloud.user = { id: me }; cloud.signedInUid = me
      await resumeSync()
    }, { catalog, me, connect })
  }
  page.sent = () => page.waitForFunction(() => cloud.loaded && !cloud.dirty && !cloud.pushing && !s.syncBase.pending)
  page.write = (name, part) => page.evaluate(([name, part]) => {
    custom()
    const f = modal.querySelector('form')
    f.elements.dishName.value = name; f.querySelector('.part input').value = part
    saveDish(f, -1); modal.close()
  }, [name, part])
  return page
}
export const duo = () => ({ profiles: [{ id: 'a', display_name: 'A' }, { id: 'b', display_name: 'B' }],
  duos: [{ id: 'ab', user_a: 'a', user_b: 'b' }], user_recipes: [], swipes: [], meal_plans: [], pantry_items: [],
  shopping_lists: [{ id: 'l', space_id: 'ab', name: 'Courses', sort_order: 0 }],
  shopping_items: [{ id: 'i', list_id: 'l', space_id: 'ab', name: 'Lait' }] })

const checks = {
  async 'recette piégée du partenaire'(browser) {
    const t = duo(), bad = '<img src=x onerror="window.pwned=1">'
    t.user_recipes.push({ id: 'ab_tarte', space_id: 'ab', payload: ['Tarte', bad, null, bad, 'Pomme', '', '', ['Pomme'],
      { own: true, parts: [['Pomme', 1, '']], people: 2, cook: 0, tier: bad, tools: [], stepList: [{ n: bad, text: 'a', timer: bad }] }] })
    const p = await phone(browser, t)
    await p.open()
    await p.evaluate(() => { const i = data.length - 1; go(4); s.v = [[[i, true]], [[i, true]]]; render(); setMeal(1, i); go(2); showMatches(); detail(i); custom(i); celebrate(i) })
    await p.waitForTimeout(300)
    assert.equal(await p.evaluate(() => window.pwned), undefined)
    // Un ancien enregistrement local n’est pas passé par le contrôle de réception.
    await p.evaluate(bad => { const i = data.length - 1; data[i][1] = data[i][3] = bad; go(4); detail(i); modal.close(); s.v = [[], []]; s.filters = {}; data.splice(0, i); go(0); s.bin = [{ t: 'fav', k: 'x', name: 'x', emoji: bad, v: [true], at: 0 }]; bookBin = true; go(4) }, bad)
    await p.waitForTimeout(300)
    assert.equal(await p.evaluate(() => window.pwned), undefined)
    return p
  },
  async 'plat du catalogue modifié'(browser) {
    const t = { profiles: [{ id: 'a' }] }, p = await phone(browser, t)
    await p.open()
    const name = await p.evaluate(() => { vote(0, true); custom(0); saveDish(modal.querySelector('form'), 0); modal.close(); return data[0][0] })
    await p.sent()
    for (let i = 0; i < 3; i++) {
      await p.open(); await p.sent()
      assert.deepEqual(await p.evaluate(n => [data.length, data.filter(d => d[0] === n).length, data[s.v[0][0][0]][0]], name),
        [catalog[0].length, 1, name])
    }
    // Copies laissées par l’ancien bug, dont une différente à ne pas perdre.
    await p.evaluate(n => { const d = data.find(d => d[0] === n), c = JSON.parse(JSON.stringify(d)); data.push(c, JSON.parse(JSON.stringify(c))); data.at(-1)[6] = 'Autre'; persist() }, name)
    await p.open()
    assert.deepEqual(await p.evaluate(n => data.filter(d => d[0].startsWith(n)).map(d => d[0]), name), [name, name + ' (2)'])
    return p
  },
  async 'deux recettes du même nom'(browser) {
    const p = await phone(browser, { profiles: [{ id: 'a' }] })
    await p.open()
    await p.write('Tarte', 'Pomme'); await p.write('tarte', 'Poire')
    assert.match(p.dialogs[0], /déjà ce nom/)
    await p.evaluate(() => { data.push(JSON.parse(JSON.stringify(data.at(-1)))); queueItem('Lait'); render() })
    await p.sent()
    return p
  },
  async 'quitter un duo'(browser) {
    const t = duo(), a = await phone(browser, t), b = await phone(browser, t, 'b')
    await a.open()
    await a.write('Ma tarte', 'Pomme')
    await a.evaluate(() => { s.pantry = ['Riz']; setMeal(1, 0) })
    await a.sent()
    await b.open()
    const state = p => p.evaluate(() => [data.filter(d => d[8].own).length, list().map(r => r[0]), s.pantry, s.plan, cloud.duo])
    const kept = [1, ['Lait'], ['Riz'], { 1: 0 }, null]
    await a.evaluate(() => leaveCloudDuo())
    await a.sent()
    assert.deepEqual(await state(a), kept)
    await b.open(); await b.sent()
    assert.deepEqual(await state(b), kept)
    await a.open(); await a.sent()
    assert.deepEqual(await state(a), kept)
    for (const table of ['user_recipes', 'shopping_items', 'pantry_items', 'meal_plans'])
      assert.deepEqual(t[table].map(r => r.space_id).sort(), ['a', 'ab', 'b'], table)
    await b.close()
    return a
  },
  async 'essai puis connexion'(browser) {
    const t = duo(), p = await phone(browser, t)
    t.swipes.push({ user_id: 'a', dish_key: catalog[0][5].title.toLowerCase(), liked: true })
    await p.open(false)
    await p.evaluate(() => { s.guest = true; s.v[0] = [[1, true]]; s.pantry = ['Riz']; setMeal(1, 0); queueItem('Lait'); queueItem('Pommes'); render() })
    await p.open(); await p.sent()
    assert.equal(p.dialogs.length, 1)
    assert.deepEqual(await p.evaluate(() => [s.v[0].map(a => a[0]), s.pantry, list().map(r => r[0]), s.plan]), [[5, 1], ['Riz'], ['Lait', 'Pommes'], { 1: 0 }])
    assert.equal(t.shopping_items.length, 2)
    await p.open()
    assert.equal(p.dialogs.length, 1)
    return p
  },
  async 'allergènes, placard et stockage'(browser) {
    const p = await phone(browser, {})
    await p.open(false)
    assert.deepEqual(await p.evaluate(() => Object.entries({ Blé: 'Gluten', Lactose: 'Lait', Amandes: 'Fruits à coque', 'Noix de cajou': 'Fruits à coque', Œufs: 'Œufs' })
      .filter(([mine, listed]) => { s.allergies = mine; return data.some((d, i) => d[8].allergens?.includes(listed) && !dishAllergenHits(i).length) })), [])
    assert.deepEqual(await p.evaluate(() => {
      for (const t of ['300 g · Carottes', '500 g · Carottes']) { queueItem(t); list().at(-1)[1] = true; finishShopping() }
      return s.pantry
    }), ['Carottes'])
    assert.equal(await p.evaluate(() => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = () => { throw new DOMException('', 'QuotaExceededError') }
      addItem('Riz'); Storage.prototype.setItem = set; render()
      return JSON.parse(localStorage.miamEssai).lists[0][1].length
    }), 1)
    await p.evaluate(() => { localStorage.miamEssai = '{abc' })
    await p.open(false)
    assert.deepEqual(await p.evaluate(() => [bar.children.length, localStorage.miamEssaiAbime]), [5, '{abc'])
    return p
  }
}
export async function regressions(browser) {
  await Promise.all(Object.entries(checks).map(async ([name, check]) => {
    const page = await check(browser).catch(e => { e.message = name + ' — ' + e.message; throw e })
    assert.deepEqual([page.refused, page.errors], [[], []], name)
    await page.close()
  }))
  console.log('OK : ' + Object.keys(checks).join(', '))
}
