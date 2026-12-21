import assert from 'node:assert/strict'

// Utiliser uniquement des données fictives en local, sans compte ni accès à Supabase.
export async function parcours(page) {
  const button = name => page.getByRole('button', { name, exact: true })
  await page.evaluate(() => {
    data.push(['Soupe', '🥣', null, 20, 'Carottes', '', '', ['Carottes'],
      { catalog: true, recipeId: 42, tools: [], allergens: ['Céleri'], people: 2, parts: [['Carottes', 300, 'g']] }])
    s.v[1] = [[0, true]]
    render()
  })
  const badge = page.locator('#card .allergenBadge')
  assert.equal(await badge.count(), 0)
  await page.evaluate(() => { s.allergies = 'Céleri, Lait'; render() })
  assert.equal(await badge.innerText(), 'Céleri')
  assert.match(await page.locator('#card').getAttribute('aria-label'), /Soupe.*Attention.*Céleri/)
  await page.waitForSelector('#splash', { state: 'detached' })
  const box = await badge.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.locator('#modal[open]').waitFor()
  await page.keyboard.press('Escape')
  await page.evaluate(() => { s.allergies = 'Lait'; render() })
  assert.equal(await badge.count(), 0)
  await page.evaluate(() => { delete s.allergies; render() })
  await button('Aimer').click()
  await button('Nos matchs (1)').waitFor()
  await button('Menus').click()
  await button('Lundi midi · Choisir un plat').click()
  await page.locator('#choices button').filter({ hasText: 'Soupe' }).click()
  await button('Ajouter aux courses').click()
  await button('Ajouter la sélection').click()
  await page.locator('.itemOpen').click()
  assert.match(await page.getByLabel('Contenu').inputValue(), /Carottes/)
  await page.getByLabel('Cocher').click()
  await button('Terminer les courses (1)').click()
  await page.reload()
  assert.deepEqual(await page.evaluate(() => [matches(), s.plan[0], list().length, stripAmount(s.pantry[0])]),
    [[0], 0, 0, 'Carottes'])
  console.log('OK : match, menu, courses et placard après rechargement')

  // Reproduire les réponses Supabase, y compris les erreurs renvoyées sans exception.
  await page.evaluate(() => {
    window.tables = { recipes: [{ id: 8, title: 'Riz' }, { id: 42, title: 'Velouté' }] }
    tables.recipe_ingredients = Array.from({ length: 1001 }, (_, i) => ({
      recipe_id: i < 1000 ? 8 : 42, ingredients: { name_fr: i < 1000 ? 'Riz' : 'Carottes' }
    }))
    cloud.sb = {
      from(table) {
        let start = 0, end
        const query = {
          range(from, to) { start = from; end = to + 1; return query },
          select: () => query, eq: () => query, order: () => query, or: () => query,
          maybeSingle: () => query,
          then(resolve) {
            const rows = table in tables ? tables[table] : []
            const failed = table === window.failedTable && start === window.failedOffset
            resolve(failed ? { data: null, error: new Error(table) }
              : { data: Array.isArray(rows) ? rows.slice(start, end ?? 1000) : rows })
          }
        }
        return query
      }
    }
    data.push(['Tarte', '🥧', null, 30, '', '', '', [], { own: true }],
      ['Ancien plat', '🍲', null, 15, '', '', '', [], { recipeId: 99 }])
    // Ancienne recette sans identifiant avec une casse différente.
    data.push(['RIZ', '🍚', null, 10, 'Riz'])
    s.v[0].push([1, true, true], [2, false], [3, false])
    s.eaten[0] = 0
    s.weeks['2020-01-06'] = { plan: { 1: 1, 2: 2 }, eaten: { 1: 1 } }
    s.cooked = { 0: 2, 1: 3, 2: 1 }
    persist()
  })
  await page.evaluate(() => {
    window.failedTable = 'recipe_ingredients'
    window.failedOffset = 1000
    return loadCatalogFromSupabase()
  })
  assert.equal(await page.evaluate(() => data[0][0]), 'Soupe')
  await page.evaluate(() => {
    window.failedTable = null
    return loadCatalogFromSupabase()
  })
  assert.deepEqual(await page.evaluate(() => data[1][7]), ['Carottes'])
  const snapshot = () => page.evaluate(() => ({
    votes: s.v, plan: s.plan, eaten: s.eaten, past: s.weeks['2020-01-06'], cooked: s.cooked
  }))
  assert.deepEqual(await snapshot(), {
    votes: [[[1, true], [2, true, true], [0, false]], [[1, true]]], plan: { 0: 1 }, eaten: { 0: 1 },
    past: { plan: { 1: 2 }, eaten: { 1: 2 } }, cooked: { 1: 2, 2: 3 }
  })
  await page.evaluate(() => {
    go(4)
    deleteDish(2)
  })
  assert.deepEqual(await snapshot(), {
    votes: [[[1, true], [0, false]], [[1, true]]], plan: { 0: 1 }, eaten: { 0: 1 },
    past: { plan: {}, eaten: {} }, cooked: { 1: 2 }
  })
  await page.evaluate(() => restoreBin(0))
  assert.deepEqual(await page.evaluate(() => s.v[0].at(-1)), [2, true, true])
  console.log('OK : changement du catalogue, historique, suppression et restauration')

  await page.evaluate(() => {
    tables.profiles = { id: 'moi' }
    tables.duos = null
    tables.meal_plans = [{ week_start: stampDate(anchor), slot: 1, dish_key: 'riz' }]
    tables.swipes = [{ user_id: 'moi', dish_key: 'riz', liked: true }]
    cloud.user = { id: 'moi' }
    window.failedTable = 'shopping_items'
    window.failedOffset = 0
  })
  const before = await snapshot()
  await page.evaluate(() => pullCloudState(true, true))
  assert.deepEqual(await snapshot(), before)
  assert.equal(await page.evaluate(() => cloud.loaded), false)
  await page.evaluate(() => {
    window.failedTable = null
    return pullCloudState(true)
  })
  assert.deepEqual((await snapshot()).plan, { 1: 0 })
  assert.equal(await page.evaluate(() => cloud.dirty), false)
  assert.deepEqual(await page.evaluate(() => {
    let writes = 0
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (...args) {
      writes++
      return original.apply(this, args)
    }
    go(3)
    go(2)
    Storage.prototype.setItem = original
    return [writes, cloud.dirty]
  }), [0, false])
  assert.equal(await page.evaluate(async () => {
    const pending = pullCloudState(true)
    setMeal(2, 1)
    clearTimeout(cloud.pushTimer)
    await pending
    return cloud.dirty
  }), true)
  assert.deepEqual((await snapshot()).plan, { 1: 0, 2: 1 })
  await page.reload()
  assert.deepEqual((await snapshot()).plan, { 1: 0, 2: 1 })
  console.log('OK : lecture partielle refusée, reprise et synchronisation des modifications')

  // Vérifier la réinitialisation des swipes dans Paramètres (matchs + passés, puis remise à zéro).
  await page.evaluate(() => {
    cloud.user = null
    s.v[0] = [[0, true], [1, true], [2, false]]
    s.v[1] = [[0, true]]
    render()
    go(5)
  })
  page.once('dialog', d => d.accept())
  await page.locator('.cats details summary').filter({ hasText: 'Réinitialiser' }).click()
  await page.getByRole('button', { name: 'Retirer matchs & plats passés' }).click()
  assert.deepEqual(await page.evaluate(() => s.v[0]), [[1, true]])
  page.once('dialog', d => d.accept())
  await page.locator('.cats details summary').filter({ hasText: 'Réinitialiser' }).click()
  await page.getByRole('button', { name: 'Tout remettre à zéro' }).click()
  assert.deepEqual(await page.evaluate(() => [s.v[0], s.plan]), [[], { 1: 0, 2: 1 }])
  await page.reload()
  assert.deepEqual(await page.evaluate(() => [s.v[0], s.plan]), [[], { 1: 0, 2: 1 }])
  console.log('OK : réinitialisation des swipes (partielle et totale) persistée')
}
