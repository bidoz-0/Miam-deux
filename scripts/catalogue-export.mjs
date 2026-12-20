// Export brut du catalogue Supabase (lecture seule, clé publique) vers catalogue/_export/.
// Sert à découvrir la structure des tables. Usage : node scripts/catalogue-export.mjs
import { mkdirSync, writeFileSync } from 'node:fs'

const URL = 'https://pappukfoyvcpgnccvnxg.supabase.co'
const KEY = 'sb_publishable_Y3958G22zliBt33o5VjeZg_m8gL-705'
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY }
const OUT = 'catalogue/_export'
mkdirSync(OUT, { recursive: true })

async function get(path) {
  const r = await fetch(URL + '/rest/v1/' + path, { headers: H })
  const text = await r.text()
  return { status: r.status, body: (() => { try { return JSON.parse(text) } catch { return text } })() }
}

const tables = ['recipes', 'recipe_ingredients', 'ingredients', 'recipe_steps', 'recipe_equipment', 'equipment', 'recipe_images', 'v_recipe_student_cost']
const summary = {}
for (const t of tables) {
  const { status, body } = await get(t + '?select=*')
  writeFileSync(`${OUT}/${t}.json`, JSON.stringify(body, null, 2) + '\n')
  summary[t] = { status, rows: Array.isArray(body) ? body.length : null, colonnes: Array.isArray(body) && body[0] ? Object.keys(body[0]) : null }
}
const api = await get('')
writeFileSync(`${OUT}/openapi.json`, JSON.stringify(api.body, null, 2) + '\n')
summary.openapi = { status: api.status }
writeFileSync(`${OUT}/resume.json`, JSON.stringify(summary, null, 2) + '\n')
console.log(JSON.stringify(summary, null, 2))
