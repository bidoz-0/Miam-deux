// Génère changelog.json à partir des fusions de pull requests sur la branche courante.
// Utilisation : node scripts/changelog.mjs [chemin-sortie]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const out = process.argv[2] || 'changelog.json'
const raw = execFileSync(
  'git',
  ['log', '--first-parent', '--merges', '-n', '30', '--format=%cI%x1f%h%x1f%s%x1f%b%x1e'],
  { encoding: 'utf8' }
)

const entries = raw
  .split('\x1e')
  .map(chunk => chunk.trim())
  .filter(Boolean)
  .map(chunk => {
    const [date = '', sha = '', subject = '', body = ''] = chunk.split('\x1f')
    const prMatch = subject.match(/Merge pull request #(\d+)/)
    const cleanBody = body.trim().replace(/\s+/g, ' ')
    const title = cleanBody || subject.trim()
    return {
      date: date.trim(),
      sha: sha.trim(),
      pr: prMatch ? Number(prMatch[1]) : null,
      title
    }
  })
  .filter(e => e.title && !/^Merge branch /i.test(e.title))

writeFileSync(out, JSON.stringify(entries, null, 2) + '\n')
console.log(`OK : ${entries.length} entrées écrites dans ${out}`)
