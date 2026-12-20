// Met à jour catalogue/prix.json à partir des API gratuites :
//   1. INSEE Melodi DS_IPC_PM (prix moyens mensuels France métropolitaine, officiel)
//   2. Open Prices / Open Food Facts (relevés France, hors bio/promos/doublons)
//   3. Valeur de référence manuelle (catalogue/prix-sources.json) en repli
//
// Commandes :
//   node scripts/maj-prix.mjs verifier
//   node scripts/maj-prix.mjs maj [--rapport chemin.md]
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const SRC_PATH = 'catalogue/prix-sources.json'
const OUT_PATH = 'catalogue/prix.json'
const MAX_DAYS = 365
const MIN_SAMPLES = 3
const sleep = ms => new Promise(r => setTimeout(r, ms))
const round2 = n => Math.round(n * 100) / 100
const median = arr => {
  const s = [...arr].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function readJson(path, fallback = null) {
  if (!existsSync(path)) {
    if (fallback !== null) return fallback
    throw new Error(`${path} introuvable`)
  }
  return JSON.parse(readFileSync(path, 'utf8'))
}

function validateSources(sources) {
  const errors = []
  for (const [id, x] of Object.entries(sources)) {
    if (!/^[a-z0-9_]+$/.test(id)) errors.push(`${id} : identifiant invalide`)
    if (!x.label?.trim()) errors.push(`${id} : label manquant`)
    if (!['kg', 'L', 'piece'].includes(x.unit)) errors.push(`${id} : unit invalide (${x.unit})`)
    if (!(x.pack_qty > 0)) errors.push(`${id} : pack_qty doit être > 0`)
    if (!x.pack_label?.trim()) errors.push(`${id} : pack_label manquant`)
    if (!(x.ref_price_eur > 0)) errors.push(`${id} : ref_price_eur doit être > 0`)
    try { new RegExp(x.match) } catch { errors.push(`${id} : regex match invalide`) }
  }
  return errors
}

async function fetchInsee(code) {
  // On interroge d'abord les deux dernières années pour avoir la valeur mensuelle la plus récente.
  const year = new Date().getUTCFullYear()
  for (const y of [year, year - 1]) {
    const url = `https://api.insee.fr/melodi/data/DS_IPC_PM?FREQ=M&PRODUCT_ITEM=${encodeURIComponent(code)}&TIME_PERIOD=${y}&maxResult=100`
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) }).catch(() => null)
    if (!r?.ok) continue
    const d = await r.json().catch(() => null)
    const obs = (d?.observations || [])
      .filter(o => o?.attributes?.OBS_STATUS === 'A' && Number(o?.measures?.OBS_VALUE_INDICE_DE_PRIX?.value) > 0)
      .sort((a, b) => String(b.dimensions.TIME_PERIOD).localeCompare(String(a.dimensions.TIME_PERIOD)))
    if (obs.length) {
      return {
        price: Number(obs[0].measures.OBS_VALUE_INDICE_DE_PRIX.value),
        date: obs[0].dimensions.TIME_PERIOD,
        samples: 1,
        source: 'INSEE DS_IPC_PM',
      }
    }
  }
  return null
}

async function fetchOpenPrices(category, unit, refPrice) {
  const url = `https://prices.openfoodfacts.org/api/v1/prices?category_tag=${encodeURIComponent(category)}&currency=EUR&location__osm_address_country_code=FR&order_by=-date&size=50`
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) }).catch(() => null)
  if (!r?.ok) return null
  const d = await r.json().catch(() => null)
  const wantedPer = unit === 'kg' ? 'KILOGRAM' : unit === 'piece' ? 'UNIT' : null
  if (!wantedPer) return null
  const cutoff = Date.now() - MAX_DAYS * 86400000
  const good = (d?.items || []).filter(it => {
    if (it.duplicate_of != null || it.price_is_discounted) return false
    if (it.location?.osm_address_country_code !== 'FR') return false
    if (Array.isArray(it.labels_tags) && it.labels_tags.includes('en:organic')) return false
    if (it.price_per !== wantedPer) return false
    const t = Date.parse(it.date || '')
    if (!Number.isFinite(t) || t < cutoff) return false
    const p = Number(it.price)
    return Number.isFinite(p) && p >= refPrice * 0.25 && p <= refPrice * 3
  })
  if (good.length < MIN_SAMPLES) return null
  const latestDate = good.map(x => x.date).sort().pop()
  return {
    price: median(good.map(x => Number(x.price))),
    date: latestDate,
    samples: good.length,
    source: 'Open Prices (FR)',
  }
}

function sanityOk(candidate, ref, prev) {
  if (!(candidate > 0)) return false
  if (candidate < ref * 0.25 || candidate > ref * 3) return false
  if (prev && (candidate < prev * 0.45 || candidate > prev * 2.2)) return false
  return true
}

function formatEur(n) {
  return n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
}

const args = process.argv.slice(2)
const cmd = args[0]
const rapIdx = args.indexOf('--rapport')
const reportPath = rapIdx >= 0 ? args[rapIdx + 1] : null

const sources = readJson(SRC_PATH)
const srcErrors = validateSources(sources)
if (srcErrors.length) {
  console.error('❌ prix-sources.json invalide :\n' + srcErrors.map(e => '  - ' + e).join('\n'))
  process.exit(1)
}

if (cmd === 'verifier') {
  const count = Object.keys(sources).length
  if (existsSync(OUT_PATH)) {
    const out = readJson(OUT_PATH)
    const bad = Object.entries(out.items || {}).filter(([, v]) => !(v.unit_price_eur > 0) || !(v.pack_price_eur > 0))
    if (bad.length) {
      console.error('❌ prix.json contient des prix invalides :', bad.map(b => b[0]).join(', '))
      process.exit(1)
    }
    console.log(`✅ prix-sources.json (${count} produits) et prix.json (${Object.keys(out.items || {}).length} prix) valides.`)
  } else {
    console.log(`✅ prix-sources.json valide (${count} produits). prix.json pas encore généré.`)
  }
  process.exit(0)
}

if (cmd !== 'maj') {
  console.error('Commande : verifier | maj [--rapport fichier.md]')
  process.exit(1)
}

const prevDb = readJson(OUT_PATH, { items: {} })
const nextItems = {}
const changes = []
const stats = { insee: 0, openPrices: 0, ref: 0, kept: 0 }

for (const [id, src] of Object.entries(sources)) {
  const prev = prevDb.items?.[id]
  let pick = null
  if (src.insee_item) {
    const hit = await fetchInsee(src.insee_item)
    if (hit && sanityOk(hit.price, src.ref_price_eur, prev?.unit_price_eur)) pick = hit
  }
  if (!pick && src.off_category) {
    await sleep(200)
    const hit = await fetchOpenPrices(src.off_category, src.unit, src.ref_price_eur)
    if (hit && sanityOk(hit.price, src.ref_price_eur, prev?.unit_price_eur)) pick = hit
  }
  if (pick) {
    if (pick.source.startsWith('INSEE')) stats.insee++
    else stats.openPrices++
  } else if (prev?.unit_price_eur > 0 && prev.source && prev.source !== 'Référence') {
    pick = { price: prev.unit_price_eur, date: prev.source_date, samples: prev.samples || 0, source: prev.source }
    stats.kept++
  } else {
    pick = { price: src.ref_price_eur, date: new Date().toISOString().slice(0, 7), samples: 0, source: 'Référence' }
    stats.ref++
  }

  const unitPrice = round2(pick.price)
  const packPrice = round2(unitPrice * src.pack_qty)
  nextItems[id] = {
    label: src.label,
    unit: src.unit,
    unit_price_eur: unitPrice,
    pack_qty: src.pack_qty,
    pack_label: src.pack_label,
    pack_price_eur: packPrice,
    ...(src.vrac ? { vrac: true } : {}),
    source: pick.source,
    source_date: pick.date,
    samples: pick.samples,
    match: src.match,
  }
  if (!prev || prev.unit_price_eur !== unitPrice || prev.source !== pick.source) {
    const delta = prev?.unit_price_eur ? Math.round(((unitPrice - prev.unit_price_eur) / prev.unit_price_eur) * 100) : null
    changes.push({ label: src.label, old: prev?.unit_price_eur ?? null, next: unitPrice, unit: src.unit, delta, source: pick.source, date: pick.date, samples: pick.samples })
  }
}

const out = {
  updated_at: new Date().toISOString(),
  sources: ['INSEE DS_IPC_PM', 'Open Prices (FR)', 'Référence France 2026'],
  items: nextItems,
}
writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + '\n')

const summaryLines = [
  `### Mise à jour des prix (${out.updated_at.slice(0, 10)})`,
  '',
  `- **INSEE DS_IPC_PM** : ${stats.insee} produits`,
  `- **Open Prices (FR)** : ${stats.openPrices} produits`,
  `- **Conservés (source précédente)** : ${stats.kept} produits`,
  `- **Référence manuelle** : ${stats.ref} produits`,
  '',
  changes.length
    ? ['| Produit | Ancien | Nouveau | Δ | Source | Date | Relevés |', '|---|---:|---:|---:|---|---|---:|',
      ...changes.map(c => `| ${c.label} | ${c.old != null ? formatEur(c.old) + '/' + c.unit : '—'} | ${formatEur(c.next)}/${c.unit} | ${c.delta != null ? (c.delta >= 0 ? '+' : '') + c.delta + ' %' : 'nouveau'} | ${c.source} | ${c.date} | ${c.samples || '—'} |`)
    ].join('\n')
    : 'Aucune variation de prix détectée.',
]
const report = summaryLines.join('\n') + '\n'
console.log(report)
if (reportPath) writeFileSync(reportPath, report)
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, report, { flag: 'a' })
