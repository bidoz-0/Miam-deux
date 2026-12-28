// Test de fumée : ouvre index.html, vérifie que tous les fichiers CSS/JS se chargent,
// parcourt les onglets et échoue sur toute erreur JS.
// Lancer : npm install, npx playwright install chromium (une seule fois), puis npm test
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { readdirSync, readFileSync } from 'node:fs'
import { parcours } from './parcours.mjs'
import { recettes } from './recettes.mjs'
import { mobile } from './mobile.mjs'
import { regressions } from './regressions.mjs'
import { menusCourses } from './menus-courses.mjs'
import { photos } from './photos.mjs'
import { fiabilite } from './fiabilite.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const errors = []
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
// Un lundi : les tests planifient ce jour-là, et le planning ne réclame pas les courses des jours passés.
await page.clock.setFixedTime('2026-12-21T12:00:00')
page.on('pageerror', e => errors.push('pageerror: ' + e.message))
page.on('requestfailed', r => { if (r.url().startsWith('file:')) errors.push('fichier introuvable : ' + r.url()) })
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()) })

await page.goto(pathToFileURL(resolve('index.html')).href)
await page.waitForSelector('nav button')

const tabs = await page.locator('nav button').count()
for (let i = 0; i < tabs; i++) {
  await page.locator('nav button').nth(i).click()
  await page.waitForTimeout(150)
}
// Chaque icône demandée dans le code doit exister dans js/icones.js.
const code = readdirSync('js').filter(f => f.endsWith('.js')).map(f => readFileSync('js/' + f, 'utf8')).join('\n')
const wanted = [...new Set([...code.matchAll(/picto\(([^()]*)/g)].flatMap(m => [...m[1].split(',')[0].matchAll(/'([a-z][a-z-]*)'/g)].map(x => x[1])))]
const missing = await page.evaluate(names => [...names, ...CATS.map(c => c[2]), ...Object.values(FILTER_KINDS).map(f => f.icon), ...TOOL_ICONS.map(t => t[1])]
  .filter(n => !PICTOS[n]), wanted)
if (missing.length) errors.push('icônes absentes de js/icones.js : ' + missing.join(', '))
// Recharge pour vérifier que l'état sauvegardé se relit sans erreur.
await page.reload()
await page.waitForSelector('nav button')

await parcours(page)
await recettes(page)
await mobile(browser)
await regressions(browser)
await menusCourses(browser)
await photos(browser)
await fiabilite(browser)
await browser.close()
if (errors.length) { console.error('ÉCHEC\n' + errors.join('\n')); process.exit(1) }
console.log(`OK : ${tabs} onglets parcourus, aucune erreur JS`)
