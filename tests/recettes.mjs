import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'

const json = path => JSON.parse(readFileSync('catalogue/' + path, 'utf8'))

// Reconstituer les jointures du catalogue sur disque, sans interroger la base.
export async function recettes(page) {
  // Isoler le catalogue des recettes personnelles créées par le parcours précédent.
  await page.evaluate(() => localStorage.removeItem('miamEssai'))
  await page.reload()
  const dishes = readdirSync('catalogue/recettes').filter(f => f.endsWith('.json')).sort().map(f => json('recettes/' + f))
  const index = path => new Map(json(path).map(x => [x.id, x]))
  const ingredients = index('ingredients.json'), equipment = index('equipements.json')
  const tables = {
    recipes: dishes.map(({ ingredients, etapes, equipements, image, ...r }) => r),
    recipe_ingredients: [], recipe_steps: [], recipe_equipment: [], recipe_images: []
  }
  for (const r of dishes) {
    for (const x of r.ingredients) {
      const { name_fr } = ingredients.get(x.ingredient_id)
      assert.ok(x.display_qty > 0 && !name_fr.includes('+'), r.id + ' — ' + name_fr)
      tables.recipe_ingredients.push({ ...x, recipe_id: r.id, ingredients: { name_fr } })
    }
    r.etapes.forEach((step, k) => tables.recipe_steps.push({ ...step, recipe_id: r.id, step_number: k + 1 }))
    for (const x of r.equipements) {
      tables.recipe_equipment.push({ ...x, recipe_id: r.id, equipment: equipment.get(x.equipment_id) })
    }
    const photo = 'assets/photos/' + r.id + '.webp'
    if (r.image && existsSync(photo)) tables.recipe_images.push({ ...r.image, recipe_id: r.id, image_url_thumb: 'https://miam.test/'+photo })
  }
  await page.route('https://miam.test/assets/photos/**', route =>
    route.fulfill({ path: new URL(route.request().url()).pathname.slice(1) }))
  await page.evaluate(async tables => {
    cloud.sb = { from(table) {
      const q = { select: () => q, order: () => q,
        range: (start, end) => ({ data: (tables[table] || []).slice(start, end + 1) }) }
      return q
    } }
    await loadCatalogFromSupabase()
    go(4)
  }, tables)
  const button = name => page.getByRole('button', { name, exact: true })
  const choose = async title => {
    await page.locator('#search').fill(title)
    await page.locator('#results .book').filter({ hasText: title }).first().click()
  }
  assert.equal(await page.evaluate(() => data.filter(d => d[8]?.catalog).length), dishes.length)
  const tabs = page.locator('.bookTabs button')
  assert.equal(await tabs.count(), 3)
  assert.equal(await page.locator('.bookTabs .primary').innerText(), 'Mes favoris')
  assert.match(await tabs.last().getAttribute('aria-label'), /^Corbeille/)
  await tabs.filter({ hasText: 'Catalogue' }).click()
  assert.equal(await page.locator('#results .book').count(), dishes.length)
  if (process.env.MIAM_CAPTURE) {
    await page.waitForSelector('#splash', { state: 'detached' })
    await page.waitForTimeout(300)
    await page.screenshot({ path: process.env.MIAM_CAPTURE + '/catalogue.png' })
  }
  await choose('Butter chicken')
  const amounts = page.locator('#amounts')
  for (const name of ['Garam masala', 'Paprika doux', 'Ail', 'Gingembre moulu', 'Jus de citron']) {
    assert.match(await amounts.innerText(), new RegExp(name, 'i'))
  }
  await button('Ajouter aux courses').click()
  for (const name of ['Garam masala', 'Paprika doux', 'Gingembre moulu']) {
    assert.equal(await page.locator('.shopPick').filter({ hasText: name }).count(), 1, name)
  }
  await page.keyboard.press('Escape')
  await choose('Poisson croustillant')
  assert.match(await amounts.innerText(), /Haricots verts/i)
  assert.match(await page.locator('.tipBox').first().innerText(), /pommes de terre/i)
  assert.doesNotMatch(await page.locator('.steps').innerText(), /pommes de terre/i)
  await button('Plus de personnes').click()
  assert.match(await amounts.innerText(), /180\s*g/)
  await button('Ajouter aux courses').click()
  const checkFish = async () => {
    const list = await page.locator('#modal').innerText()
    for (const item of [/colin/i, /haricots verts/i, /riz basmati/i]) assert.match(list, item)
    assert.doesNotMatch(list, /pomme de terre/i)
    await page.keyboard.press('Escape')
  }
  await checkFish()
  // Les quantités écrites dans les étapes suivent le nombre de personnes, pas les durées ni les tailles.
  const scaled = await page.evaluate(() => [
    ['Coupe 400 g de bœuf en cubes de 4 cm, cuis 3 min à 190 °C.', 2],
    ['Verse 1,2 L d’eau et ½ c. à café de sel (30 à 40 g).', 2],
    ['Ajoute 1 pincée de sel et 2 cuillères à soupe d’huile.', 2],
    ['Ajoute 200 g de riz et 350 ml d’eau par personne.', 2],
    ['Ouvre une boîte de 400 g, garde 1/2 c. à soupe et 1 ½ c. à café.', 2],
    ['Ajoute 25 g de beurre et 2 cuillères à soupe d’huile.', .5]
  ].map(([text, ratio]) => scaleStep(text, ratio)))
  assert.deepEqual(scaled, [
    'Coupe 800 g de bœuf en cubes de 4 cm, cuis 3 min à 190 °C.',
    'Verse 2,4 L d’eau et 1 c. à café de sel (60 à 80 g).',
    'Ajoute 2 pincées de sel et 4 cuillères à soupe d’huile.',
    'Ajoute 400 g de riz et 350 ml d’eau par personne.',
    'Ouvre une boîte de 400 g, garde 1 c. à soupe et 3 c. à café.',
    'Ajoute 12,5 g de beurre et 1 cuillère à soupe d’huile.'
  ])
  await choose('Bœuf bourguignon')
  const steps = page.locator('.steps')
  assert.match(await steps.innerText(), /Coupe 400 g de bœuf en cubes de 4 cm/)
  await button('Plus de personnes').click()
  await button('Plus de personnes').click()
  assert.match(await steps.innerText(), /Coupe 800 g de bœuf en cubes de 4 cm/)
  assert.match(await steps.innerText(), /600 ml de vin rouge/)
  if (process.env.MIAM_CAPTURE) {
    await steps.scrollIntoViewIfNeeded()
    await page.screenshot({ path: process.env.MIAM_CAPTURE + '/etapes-4-personnes.png' })
  }
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const fish = data.findIndex(d => d[8]?.recipeId === 'REC-186')
    setMeal(0,fish)
  })
  await page.reload()
  await button('Menus').click()
  await button('Ajouter aux courses').click()
  await checkFish()
  const issues = await page.evaluate(() => {
    const errors = []
    data.forEach((dish, i) => {
      if (!dish[8]?.catalog) return
      detail(i)
      const m = meta(i)
      if (document.querySelectorAll('.ingCheck').length !== m.parts.length ||
          document.querySelectorAll('.stepCard').length !== m.stepList.length ||
          !m.stepList.length || !m.parts.length) errors.push(dish[0])
      shop([i])
      if (document.querySelectorAll('.shopPick').length !== m.parts.length) errors.push('Courses ' + dish[0])
    })
    modal.close()
    return errors
  })
  assert.deepEqual(issues, [])
  console.log('OK : '+dishes.length+' fiches, épices, accompagnements et quantités')
}
