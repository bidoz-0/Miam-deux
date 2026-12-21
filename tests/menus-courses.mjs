import assert from 'node:assert/strict'
import { duo, phone } from './regressions.mjs'

// Lien entre le planning et la liste de courses, sur un puis deux téléphones (faux Supabase en mémoire).
const find = names => names.map(n => data.findIndex(d => d[0] === n))
const DISHES = ['Fajitas au poulet', 'Shakshuka', 'Salade grecque']

export async function menusCourses(browser) {
  const t = duo()
  const open = async me => {
    const p = await phone(browser, t, me)
    await p.clock.setFixedTime('2026-12-22T12:00:00')
    await p.open()
    p.press = name => p.getByRole('button', { name, exact: true }).click()
    return p
  }
  const a = await open('a')
  const [faj, shak, grec] = await a.evaluate(find, DISHES)
  const qty = (p, name) => p.evaluate(n => list().filter(r => stripAmount(r[0]) === n).map(r => parseShopQty(r[0]).q), name)
  const missing = p => p.evaluate(() => missingMeals())

  // Lundi est passé : seuls les repas à venir sont proposés.
  await a.evaluate(([f, s2]) => { Object.assign(s.plan, { 0: f, 3: f, 5: s2 }); go(2) }, [faj, shak])
  assert.deepEqual(await missing(a), [3, 5])
  await a.press('Ajouter aux courses')
  await a.press('Ajouter la sélection')
  assert.deepEqual(await qty(a, 'Oignon jaune'), [2])
  assert.equal(await a.locator('.menuTile').count(), 2)
  await a.sent()

  // L’autre téléphone voit les mêmes menus et ne les ajoute pas une deuxième fois.
  const b = await open('b')
  await b.evaluate(() => go(2))
  assert.deepEqual(await missing(b), [])
  await b.evaluate(() => go(3))
  assert.equal(await b.locator('.menuTile').count(), 2)

  // Une ancienne version de l’appli ignore la ligne des menus.
  assert.equal(await a.evaluate(p => cleanDish(p), t.user_recipes[0].payload), null)

  // Filtre, classement par menu, article partagé.
  await a.locator('.menuTile').filter({ hasText: 'Shakshuka' }).click()
  assert.equal(await a.locator('.itemOpen').filter({ hasText: 'Filet de poulet' }).count(), 0)
  await a.press('Tout voir')
  await a.press('Par menu')
  assert.equal(await a.locator('.itemOpen').filter({ hasText: 'Oignon jaune' }).count(), 2)
  await a.press('Par rayon')

  // Déplacer un repas ne le fait pas sortir des courses ; l’échange garde l’état « mangé ».
  await a.evaluate(() => { markEaten(5, true); go(2) })
  await a.getByRole('button', { name: /^Mardi soir/ }).click()
  await a.press('Déplacer')
  await a.getByRole('button', { name: /^Mercredi soir/ }).click()
  assert.deepEqual(await a.evaluate(() => [s.plan, s.eaten]), [{ 0: faj, 3: shak, 5: faj }, { 3: shak }])
  assert.deepEqual(await missing(a), [])

  // Le même plat prévu une deuxième fois est à ajouter une deuxième fois.
  await a.evaluate(f => setMeal(9, f), faj)
  assert.deepEqual(await missing(a), [9])
  await a.evaluate(() => { shopWeek(); transfer() })
  assert.deepEqual([await missing(a), await qty(a, 'Oignon jaune')], [[], [3]])

  // Retirer un menu : ses articles partent, la part des autres menus reste.
  await a.locator('.menuTile').filter({ hasText: 'Fajitas' }).click()
  await a.press('Retirer ce menu')
  assert.deepEqual([await qty(a, 'Oignon jaune'), await qty(a, 'Filet de poulet')], [[1], []])
  assert.equal(await a.evaluate(() => list().some(r => r[0] === 'Lait')), true)

  // Une fois achetés, les menus à venir restent « dans les courses », ici et chez le partenaire.
  await a.evaluate(g => { setMeal(12, g); shopWeek(); transfer(); list().forEach(r => { r[1] = true }); finishShopping(); go(2) }, grec)
  assert.equal((await missing(a)).includes(12), false)
  await a.sent()
  await b.open()
  assert.equal((await missing(b)).includes(12), false)

  // Quitter le duo garde le lien avec la liste recopiée.
  await a.evaluate(() => leaveCloudDuo())
  await a.sent()
  assert.equal(await a.evaluate(() => s.shopMenus.length > 0 && s.shopMenus.every(m => s.lists.some(l => l[3] === m[0]))), true)

  // Une ligne abîmée ou piégée venue d’un autre compte est écartée.
  assert.deepEqual(await a.evaluate(() => [cleanMenus('x'), cleanMenus([null, ['l', 'w', 'd', '<b>', 2], ['l', 'w', 'd', 1, 2]])]), [[], [['l', 'w', 'd', 1, 2]]])

  // Essai sans compte puis connexion : le lien suit la liste du compte.
  const t2 = duo(), c = await phone(browser, t2)
  await c.clock.setFixedTime('2026-12-22T12:00:00')
  await c.open(false)
  await c.evaluate(g => { s.guest = true; setMeal(12, g); shopWeek(); transfer() }, grec)
  await c.open(); await c.sent()
  assert.deepEqual(await c.evaluate(() => [s.shopMenus.map(m => m[0]), missingMeals()]), [['l'], []])

  for (const p of [a, b, c]) { assert.deepEqual([p.refused, p.errors], [[], []]); await p.close() }
  console.log('OK : menus et courses reliés, à deux, déplacés, retirés, achetés, duo quitté')
}
