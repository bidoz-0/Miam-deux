import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'

const json = path => JSON.parse(readFileSync('catalogue/' + path, 'utf8'))

// Reconstituer les jointures du catalogue sur disque, sans interroger la base.
export async function livre(page) {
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
  await page.route('https://miam.test/assets/photos/*', route =>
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
  const choose = title => page.locator('.readDish').filter({ hasText: title }).first().click()
  const capture = async name => {
    if (!process.env.MIAM_CAPTURE) return
    await page.waitForSelector('#splash', { state: 'detached' })
    await page.waitForTimeout(300)
    await page.screenshot({path:process.env.MIAM_CAPTURE+'/'+name+'.png'})
  }
  assert.equal(await page.locator('.readDish').count(), dishes.length)
  await capture('livre')
  await choose('Butter chicken')
  const amounts = page.locator('#amounts')
  for (const name of ['Garam masala', 'Paprika doux', 'Ail', 'Gingembre moulu', 'Jus de citron']) {
    assert.match(await amounts.innerText(), new RegExp(name, 'i'))
  }
  await capture('butter')
  await page.locator('#amounts .ingredientGroup').first().scrollIntoViewIfNeeded()
  await capture('epices')
  await button('Ajouter aux courses').click()
  for (const name of ['Garam masala', 'Paprika doux', 'Gingembre moulu']) {
    assert.ok(await page.locator('.shopPick').filter({hasText:name}).locator('input').isChecked(), name)
  }
  await page.keyboard.press('Escape')
  await button('15 min maxi').click()
  assert.equal(await page.locator('.readDish').count(), dishes.filter(d => d.prep_time_min+d.cook_time_min<=15).length)
  await button('À la une').click()
  await page.locator('#search').fill('poisson croustillant')
  await choose('Poisson croustillant')
  assert.match(await amounts.innerText(), /Haricots verts/i)
  assert.doesNotMatch(await amounts.innerText(), /Pomme de terre/i)
  await page.locator('#sideChoice').selectOption({label:'Pommes de terre'})
  await capture('poisson')
  assert.match(await page.locator('.steps').innerText(), /pommes de terre/i)
  assert.doesNotMatch(await page.locator('.steps').innerText(), /haricots/i)
  await button('+').click()
  assert.match(await amounts.innerText(), /675\s*g/)
  await button('Ajouter aux courses').click()
  assert.match(await page.locator('#modal').innerText(), /675\s*g.*Pomme de terre/i)
  assert.doesNotMatch(await page.locator('#modal').innerText(), /Haricots verts|Riz basmati/i)
  await page.keyboard.press('Escape')
  await choose('Poisson croustillant')
  await page.locator('#sideChoice').selectOption({label:'Sans accompagnement'})
  assert.doesNotMatch(await amounts.innerText(), /Haricots verts|Riz basmati|Pomme de terre/i)
  await page.keyboard.press('Escape')
  // Vérifier aussi les courses de la semaine et la persistance du choix.
  await page.evaluate(() => {
    const fish = data.findIndex(d => d[8]?.recipeId === 'REC-186')
    setMeal(0,fish)
  })
  await page.reload()
  await button('Menus').click()
  await button('Courses de la semaine').click()
  assert.doesNotMatch(await page.locator('#modal').innerText(), /Haricots verts|Riz basmati|Pomme de terre/i)
  assert.match(await page.locator('#modal').innerText(), /colin/i)
  await page.keyboard.press('Escape')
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
  console.log('OK : livre, '+dishes.length+' fiches, épices, accompagnements et quantités')
}
