// Catalogue de recettes : les fichiers de catalogue/ sont la source, Supabase suit.
//
//   node scripts/catalogue.mjs verifier          vérifie les fichiers (sans réseau)
//   node scripts/catalogue.mjs plan              montre ce qui changera dans Supabase (lecture seule)
//   node scripts/catalogue.mjs envoyer           applique les changements (clé secrète requise)
//   node scripts/catalogue.mjs supprimer-absentes supprime de Supabase les recettes retirées du dépôt
//   node scripts/catalogue.mjs exporter [dossier] réécrit les fichiers depuis Supabase
//                                                (ou depuis un dossier d'export brut)
//
// La clé secrète se lit dans SUPABASE_SECRET_KEY (secret GitHub), jamais dans le code.
// Une recette retirée du dépôt n'est jamais supprimée de Supabase : le plan la signale seulement.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const SB_URL = process.env.SUPABASE_URL || 'https://pappukfoyvcpgnccvnxg.supabase.co' // SUPABASE_URL : uniquement pour les tests
const PUBLIC_KEY = 'sb_publishable_Y3958G22zliBt33o5VjeZg_m8gL-705'
const DIR = 'catalogue'
const REC_DIR = join(DIR, 'recettes')

const STYLES = ['bouffe_flemme', 'bouffe_de_gros', 'healthy', 'plus_recherche']
const TIERS = ['T0', 'T1', 'T2', 'T3']
const FLAGS = ['vegetarien', 'vegan', 'sans_porc', 'sans_gluten', 'riche_en_proteines', 'petit_budget', 'express']
const ALLERGENS = ['Gluten', 'Crustacés', 'Œufs', 'Poisson', 'Arachides', 'Soja', 'Lait', 'Fruits à coque', 'Céleri', 'Moutarde', 'Sésame', 'Sulfites', 'Lupin', 'Mollusques']
const AISLES = ['Épicerie', 'Fruits et légumes', 'Frais', 'Viandes et poissons', 'Boulangerie', 'Surgelés', 'Boissons', 'Hygiène et maison']
const BASE_UNITS = ['kg', 'L', 'piece']
const EQ_CATS = ['Cuisson', 'Préparation', 'Spécifique']

// ---------- Fichiers <-> lignes de tables ----------

const CHILD_KEYS = ['ingredients', 'etapes', 'equipements', 'image']

function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')) }
  catch (e) { throw new Error(`${path} : JSON invalide (${e.message})`) }
}
const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n')

function readRepo() {
  const ingredients = readJson(join(DIR, 'ingredients.json'))
  const equipment = readJson(join(DIR, 'equipements.json'))
  const recipes = readdirSync(REC_DIR).filter(f => f.endsWith('.json')).sort()
    .map(f => ({ file: f, doc: readJson(join(REC_DIR, f)) }))
  return { ingredients, equipment, recipes }
}

// Une recette du dépôt -> lignes des tables Supabase
function toRows(doc) {
  const recipe = {}
  for (const [k, v] of Object.entries(doc)) if (!CHILD_KEYS.includes(k)) recipe[k] = v
  const id = doc.id
  return {
    recipe,
    ingredients: (doc.ingredients || []).map((x, i) => ({
      recipe_id: id, ingredient_id: x.ingredient_id, group_name: x.group_name ?? 'Principal',
      quantity_base: x.quantity_base ?? null, display_qty: x.display_qty ?? null, display_unit: x.display_unit ?? null,
      preparation_note: x.preparation_note ?? null, is_optional: x.is_optional ?? false,
      substitutions: x.substitutions ?? [], sort_order: i + 1,
    })),
    steps: (doc.etapes || []).map((x, i) => ({
      recipe_id: id, step_number: i + 1, section_title: x.section_title ?? null,
      instruction_text: x.instruction_text, timer_minutes: x.timer_minutes ?? null,
    })),
    equipment: (doc.equipements || []).map(x => ({
      recipe_id: id, equipment_id: x.equipment_id, is_required: x.is_required ?? true,
      student_alternative: x.student_alternative ?? null,
    })),
    image: doc.image ? { recipe_id: id, ...doc.image } : null,
  }
}

// Lignes Supabase -> fichier de recette (inverse de toRows)
function toDoc(r, all) {
  const recipe = { ...r }; delete recipe.created_at
  const ings = all.recipe_ingredients.filter(x => x.recipe_id === r.id).sort((a, b) => a.sort_order - b.sort_order)
  const steps = all.recipe_steps.filter(x => x.recipe_id === r.id).sort((a, b) => a.step_number - b.step_number)
  const eqs = all.recipe_equipment.filter(x => x.recipe_id === r.id)
  const img = all.recipe_images.find(x => x.recipe_id === r.id)
  return {
    ...recipe,
    ingredients: ings.map(({ id, recipe_id, sort_order, ...x }) => x),
    etapes: steps.map(({ recipe_id, step_number, ...x }) => x),
    equipements: eqs.map(({ recipe_id, ...x }) => x),
    image: img ? (({ recipe_id, ...x }) => x)(img) : null,
  }
}

// ---------- Vérification ----------

function verify({ ingredients, equipment, recipes }) {
  const errors = []
  const err = (where, msg) => errors.push(`${where} : ${msg}`)
  const ingIds = new Set(), eqIds = new Set()

  ingredients.forEach((x, i) => {
    const w = `ingredients.json [${x?.id ?? i}]`
    if (!/^ing_[a-z0-9_]+$/.test(x.id || '')) err(w, 'id doit ressembler à ing_nom_en_minuscules')
    else if (ingIds.has(x.id)) err(w, 'id en double'); else ingIds.add(x.id)
    if (!x.name_fr?.trim()) err(w, 'name_fr manquant')
    if (!AISLES.includes(x.aisle_category)) err(w, `aisle_category doit être l'un de : ${AISLES.join(', ')}`)
    if (!BASE_UNITS.includes(x.base_unit)) err(w, `base_unit doit être l'un de : ${BASE_UNITS.join(', ')}`)
  })
  equipment.forEach((x, i) => {
    const w = `equipements.json [${x?.id ?? i}]`
    if (!/^eq_[a-z0-9_]+$/.test(x.id || '')) err(w, 'id doit ressembler à eq_nom_en_minuscules')
    else if (eqIds.has(x.id)) err(w, 'id en double'); else eqIds.add(x.id)
    if (!x.name_fr?.trim()) err(w, 'name_fr manquant')
    if (!EQ_CATS.includes(x.equipment_category)) err(w, `equipment_category doit être l'un de : ${EQ_CATS.join(', ')}`)
  })

  const ids = new Set(), slugs = new Set()
  for (const { file, doc: d } of recipes) {
    const w = `recettes/${file}`
    if (!/^REC-\d{3,}$/.test(d.id || '')) { err(w, 'id doit ressembler à REC-123'); continue }
    if (file !== d.id + '.json') err(w, `le fichier doit s'appeler ${d.id}.json`)
    if (ids.has(d.id)) err(w, 'id déjà utilisé par une autre recette'); ids.add(d.id)
    if (!/^[a-z0-9][a-z0-9-]*$/.test(d.slug || '')) err(w, 'slug en minuscules avec tirets (ex. pates-au-pesto)')
    else if (slugs.has(d.slug)) err(w, 'slug déjà utilisé'); else slugs.add(d.slug)
    if (!d.title?.trim()) err(w, 'title manquant')
    if (!d.emoji?.trim()) err(w, 'emoji manquant')
    if (!STYLES.includes(d.culinary_style)) err(w, `culinary_style doit être l'un de : ${STYLES.join(', ')}`)
    if (!TIERS.includes(d.equipment_tier)) err(w, `equipment_tier doit être l'un de : ${TIERS.join(', ')}`)
    if (!Number.isInteger(d.servings) || d.servings < 1) err(w, 'servings doit être un entier ≥ 1')
    for (const k of ['prep_time_min', 'cook_time_min']) if (!Number.isInteger(d[k]) || d[k] < 0) err(w, `${k} doit être un entier ≥ 0`)
    if (![1, 2, 3].includes(d.difficulty_level)) err(w, 'difficulty_level doit valoir 1, 2 ou 3')
    for (const f of d.dietary_flags || []) if (!FLAGS.includes(f)) err(w, `dietary_flags : « ${f} » inconnu (${FLAGS.join(', ')})`)
    for (const a of d.allergens || []) if (!ALLERGENS.includes(a)) err(w, `allergens : « ${a} » inconnu (${ALLERGENS.join(', ')})`)
    if (!d.ingredients?.length) err(w, 'au moins un ingrédient')
    for (const [i, x] of (d.ingredients || []).entries()) {
      if (!ingIds.has(x.ingredient_id)) err(w, `ingrédient ${i + 1} : « ${x.ingredient_id} » absent de ingredients.json (ajoute-le là-bas)`)
      if (x.display_qty != null && typeof x.display_qty !== 'number') err(w, `ingrédient ${i + 1} : display_qty doit être un nombre`)
    }
    if (!d.etapes?.length) err(w, 'au moins une étape')
    for (const [i, x] of (d.etapes || []).entries()) {
      if (!x.instruction_text?.trim()) err(w, `étape ${i + 1} : instruction_text vide`)
      if (x.timer_minutes != null && !(Number.isInteger(x.timer_minutes) && x.timer_minutes >= 0)) err(w, `étape ${i + 1} : timer_minutes doit être un entier ≥ 0`)
    }
    const seenEq = new Set()
    for (const x of d.equipements || []) {
      if (!eqIds.has(x.equipment_id)) err(w, `équipement « ${x.equipment_id} » absent de equipements.json`)
      if (seenEq.has(x.equipment_id)) err(w, `équipement « ${x.equipment_id} » en double`); seenEq.add(x.equipment_id)
    }
    if (d.image && !/^https:\/\//.test(d.image.image_url_full || '')) err(w, 'image.image_url_full doit être une adresse https://')
  }
  return errors
}

// ---------- Supabase ----------

function headers(key) {
  const h = { apikey: key, 'Content-Type': 'application/json' }
  if (key.startsWith('eyJ')) h.Authorization = 'Bearer ' + key // ancienne clé service_role (JWT)
  return h
}

async function api(key, method, path, body, prefer) {
  const h = headers(key); if (prefer) h.Prefer = prefer
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { method, headers: h, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}

const TABLES = ['recipes', 'recipe_ingredients', 'ingredients', 'recipe_steps', 'recipe_equipment', 'equipment', 'recipe_images']

async function readSupabase(key = PUBLIC_KEY) {
  const all = {}
  for (const t of TABLES) {
    all[t] = []
    for (let from = 0; ; from += 1000) { // l'API renvoie 1000 lignes au plus par appel
      const rows = await api(key, 'GET', `${t}?select=*&order=${t === 'recipe_steps' ? 'recipe_id,step_number' : t === 'recipe_equipment' ? 'recipe_id,equipment_id' : t === 'recipe_images' ? 'recipe_id' : 'id'}&offset=${from}&limit=1000`)
      all[t].push(...rows); if (rows.length < 1000) break
    }
  }
  return all
}

const readExportDir = dir => Object.fromEntries(TABLES.map(t => [t, readJson(join(dir, t + '.json'))]))

// ---------- Plan des changements ----------

const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x)
const strip = (o, ...keys) => { const c = { ...o }; for (const k of keys) delete c[k]; return c }
const sortEq = rows => [...rows].sort((a, b) => a.equipment_id.localeCompare(b.equipment_id))

function plan(repo, db) {
  const out = { ingredients: [], equipment: [], recipes: [], children: [], absentes: [] }
  const byId = (rows, k = 'id') => new Map(rows.map(r => [r[k], r]))
  const dbIng = byId(db.ingredients), dbEq = byId(db.equipment)
  for (const x of repo.ingredients) if (!dbIng.has(x.id) || canon({ ...dbIng.get(x.id), ...x }) !== canon(dbIng.get(x.id))) out.ingredients.push(x)
  for (const x of repo.equipment) if (!dbEq.has(x.id) || canon({ ...dbEq.get(x.id), ...x }) !== canon(dbEq.get(x.id))) out.equipment.push(x)

  const dbRec = byId(db.recipes)
  const group = (rows, id) => rows.filter(r => r.recipe_id === id)
  for (const { doc } of repo.recipes) {
    const want = toRows(doc), cur = dbRec.get(doc.id)
    const isNew = !cur
    if (isNew || canon({ ...strip(cur, 'created_at'), ...want.recipe }) !== canon(strip(cur, 'created_at'))) out.recipes.push({ row: want.recipe, isNew })
    const curIng = group(db.recipe_ingredients, doc.id).sort((a, b) => a.sort_order - b.sort_order).map(r => strip(r, 'id'))
    const curSteps = group(db.recipe_steps, doc.id).sort((a, b) => a.step_number - b.step_number)
    const curEq = group(db.recipe_equipment, doc.id)
    const curImg = db.recipe_images.find(r => r.recipe_id === doc.id) || null
    const changed = []
    if (canon(curIng) !== canon(want.ingredients)) changed.push('ingredients')
    if (canon(curSteps) !== canon(want.steps)) changed.push('etapes')
    if (canon(sortEq(curEq)) !== canon(sortEq(want.equipment))) changed.push('equipements')
    if (want.image && canon(curImg) !== canon(want.image)) changed.push('image')
    if (changed.length) out.children.push({ id: doc.id, title: doc.title, want, changed, isNew })
  }
  const repoIds = new Set(repo.recipes.map(r => r.doc.id))
  out.absentes = db.recipes.filter(r => !repoIds.has(r.id)).map(r => `${r.id} ${r.title}`)
  return out
}

function describe(p) {
  const lines = []
  const n = p.ingredients.length + p.equipment.length + p.recipes.length + p.children.length
  if (!n) lines.push('Aucun changement : Supabase est déjà à jour avec le dépôt.')
  const nouvelles = new Set(p.recipes.filter(r => r.isNew).map(r => r.row.id))
  if (nouvelles.size) lines.push(`Recettes ajoutées (${nouvelles.size}) :`, ...p.recipes.filter(r => r.isNew).map(r => `  + ${r.row.id} ${r.row.title}`))
  const modifiees = new Map()
  for (const r of p.recipes) if (!r.isNew) modifiees.set(r.row.id, [r.row.title, ['fiche']])
  for (const c of p.children) if (!nouvelles.has(c.id)) { const m = modifiees.get(c.id) || [c.title, []]; m[1].push(...c.changed); modifiees.set(c.id, m) }
  if (modifiees.size) lines.push(`Recettes modifiées (${modifiees.size}) :`, ...[...modifiees].map(([id, [t, what]]) => `  ~ ${id} ${t} (${what.join(', ')})`))
  if (p.ingredients.length) lines.push(`Ingrédients ajoutés ou modifiés (${p.ingredients.length}) :`, ...p.ingredients.map(x => `  ${x.id} ${x.name_fr}`))
  if (p.equipment.length) lines.push(`Équipements ajoutés ou modifiés (${p.equipment.length}) :`, ...p.equipment.map(x => `  ${x.id} ${x.name_fr}`))
  if (p.absentes.length) lines.push(`Attention : ${p.absentes.length} recette(s) sont dans Supabase mais plus dans le dépôt. Elles ne seront PAS supprimées :`, ...p.absentes.map(x => '  ! ' + x))
  return lines.join('\n')
}

// Une photo hébergée par le site n'est en ligne qu'après la mise en ligne de GitHub Pages,
// qui tourne en même temps : on attend qu'elle réponde avant de la donner à Supabase.
async function waitOnline(urls) {
  for (const url of urls) {
    for (let essai = 1; ; essai++) {
      const r = await fetch(url, { method: 'HEAD' }).catch(() => null)
      if (r?.ok) break
      if (essai > 40) throw new Error(`photo toujours introuvable après 10 min : ${url}`)
      if (essai === 1) console.log('  (attente de la mise en ligne des photos par GitHub Pages…)')
      await sleep(15000)
    }
  }
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function apply(p, key) {
  await waitOnline([...new Set(p.children.filter(c => c.changed.includes('image')).map(c => c.want.image.image_url_thumb).filter(u => u?.startsWith('https://bidoz-0.github.io/')))])
  // Une colonne calculée par la base (ex. un score) ne s'écrit pas : on la retire et on réessaie.
  async function upsert(t, rows, onConflict) {
    for (let tries = 0; rows.length && tries < 10; tries++) {
      try { return await api(key, 'POST', `${t}?on_conflict=${onConflict}`, rows, 'resolution=merge-duplicates,return=minimal') }
      catch (e) {
        const col = /column \\?"(\w+)\\?" can only be updated to DEFAULT|non-DEFAULT value into column \\?"(\w+)\\?"|Column \\?"(\w+)\\?" is a generated column/i.exec(e.message)
        if (!col) throw e
        const name = col[1] || col[2] || col[3]; console.log(`  (colonne ${t}.${name} calculée par Supabase : ignorée)`)
        rows = rows.map(r => { const c = { ...r }; delete c[name]; return c })
      }
    }
  }
  await upsert('ingredients', p.ingredients, 'id')
  await upsert('equipment', p.equipment, 'id')
  await upsert('recipes', p.recipes.map(r => r.row), 'id')
  for (const c of p.children) {
    const id = encodeURIComponent(c.id)
    if (c.changed.includes('ingredients')) {
      await api(key, 'DELETE', `recipe_ingredients?recipe_id=eq.${id}`, null, 'return=minimal')
      if (c.want.ingredients.length) await api(key, 'POST', 'recipe_ingredients', c.want.ingredients, 'return=minimal')
    }
    if (c.changed.includes('etapes')) {
      await api(key, 'DELETE', `recipe_steps?recipe_id=eq.${id}`, null, 'return=minimal')
      if (c.want.steps.length) await api(key, 'POST', 'recipe_steps', c.want.steps, 'return=minimal')
    }
    if (c.changed.includes('equipements')) {
      await api(key, 'DELETE', `recipe_equipment?recipe_id=eq.${id}`, null, 'return=minimal')
      if (c.want.equipment.length) await api(key, 'POST', 'recipe_equipment', c.want.equipment, 'return=minimal')
    }
    if (c.changed.includes('image')) {
      await api(key, 'DELETE', `recipe_images?recipe_id=eq.${id}`, null, 'return=minimal')
      await api(key, 'POST', 'recipe_images', [c.want.image], 'return=minimal')
    }
    console.log(`  ✓ ${c.id} ${c.title}`)
  }
}

// ---------- Commandes ----------

function exportTo(all) {
  if (existsSync(REC_DIR)) rmSync(REC_DIR, { recursive: true })
  mkdirSync(REC_DIR, { recursive: true })
  writeJson(join(DIR, 'ingredients.json'), [...all.ingredients].sort((a, b) => a.id.localeCompare(b.id)))
  writeJson(join(DIR, 'equipements.json'), [...all.equipment].sort((a, b) => a.id.localeCompare(b.id)))
  for (const r of all.recipes) writeJson(join(REC_DIR, r.id + '.json'), toDoc(r, all))
  console.log(`${all.recipes.length} recettes, ${all.ingredients.length} ingrédients, ${all.equipment.length} équipements écrits dans ${DIR}/`)
}

function verifyOrExit() {
  const repo = readRepo(), errors = verify(repo)
  if (errors.length) {
    console.error(`❌ ${errors.length} problème(s) dans le catalogue :\n` + errors.map(e => '  - ' + e).join('\n'))
    process.exit(1)
  }
  const next = 1 + Math.max(0, ...repo.recipes.map(r => +r.doc.id.slice(4)))
  console.log(`✅ Catalogue valide : ${repo.recipes.length} recettes, ${repo.ingredients.length} ingrédients, ${repo.equipment.length} équipements. Prochain numéro libre : REC-${String(next).padStart(3, '0')}.`)
  return repo
}

process.on('uncaughtException', e => { console.error('❌ ' + e.message); process.exit(1) })
process.on('unhandledRejection', e => { console.error('❌ ' + (e?.message || e)); process.exit(1) })

const [cmd, arg] = process.argv.slice(2)
if (cmd === 'verifier') verifyOrExit()
else if (cmd === 'plan') {
  const repo = verifyOrExit()
  const db = arg ? readExportDir(arg) : await readSupabase()
  const text = describe(plan(repo, db))
  console.log('\nCe qui changera dans Supabase à la fusion :\n' + text)
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, '### Catalogue : ce qui changera dans Supabase à la fusion\n\n```\n' + text + '\n```\n', { flag: 'a' })
} else if (cmd === 'envoyer') {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) { console.error('❌ Secret SUPABASE_SECRET_KEY manquant : ajoute-le dans GitHub → Settings → Secrets and variables → Actions.'); process.exit(1) }
  const repo = verifyOrExit()
  const p = plan(repo, await readSupabase(key))
  console.log(describe(p))
  await apply(p, key)
  const reste = plan(repo, await readSupabase(key))
  const n = reste.ingredients.length + reste.equipment.length + reste.recipes.length + reste.children.length
  if (n) { console.error('❌ Après envoi, il reste des différences :\n' + describe(reste)); process.exit(1) }
  console.log('✅ Supabase est à jour.')
} else if (cmd === 'supprimer-absentes') {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) { console.error('❌ Secret SUPABASE_SECRET_KEY manquant : ajoute-le dans GitHub → Settings → Secrets and variables → Actions.'); process.exit(1) }
  const repo = verifyOrExit()
  const p = plan(repo, await readSupabase(key))
  if (!p.absentes.length) { console.log('✅ Aucune recette absente à supprimer dans Supabase.'); process.exit(0) }
  console.log(`Suppression de ${p.absentes.length} recette(s) absente(s) du dépôt…`)
  for (const label of p.absentes) {
    const rawId = label.split(' ')[0]
    const id = encodeURIComponent(rawId)
    for (const t of ['recipe_ingredients', 'recipe_steps', 'recipe_equipment', 'recipe_images', 'swipes']) {
      await api(key, 'DELETE', `${t}?recipe_id=eq.${id}`, null, 'return=minimal').catch(e => {
        console.log(`  (note ${t} ${rawId} : ${e.message.slice(0, 120)})`)
      })
    }
    await api(key, 'DELETE', `recipes?id=eq.${id}`, null, 'return=minimal')
    console.log(`  🗑 ${label}`)
  }
  const apres = plan(repo, await readSupabase(key))
  if (apres.absentes.length) { console.error('❌ Il reste des recettes absentes :', apres.absentes); process.exit(1) }
  console.log('✅ Toutes les recettes absentes ont été supprimées de Supabase.')
} else if (cmd === 'exporter') exportTo(arg ? readExportDir(arg) : await readSupabase())
else { console.error('Commande : verifier | plan [dossier] | envoyer | supprimer-absentes | exporter [dossier]'); process.exit(1) }
