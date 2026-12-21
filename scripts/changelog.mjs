// Génère les 30 dernières nouveautés de la branche publiée.
// Utilisation : node scripts/changelog.mjs [chemin-sortie]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Sur GitHub Pages, retrouver aussi les PR rebasées ou dont le message a été modifié.
function mergedPulls() {
  const { GH_TOKEN, GITHUB_REPOSITORY } = process.env
  if (!GH_TOKEN || !GITHUB_REPOSITORY) return []
  try {
    const path = 'repos/' + GITHUB_REPOSITORY + '/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100'
    return JSON.parse(execFileSync('gh', ['api', path, '--jq',
      '[.[] | select(.merged_at) | {number,title,merge_commit_sha}]'],
      { encoding: 'utf8', timeout: 15000 }))
  } catch {
    console.warn('GitHub indisponible, génération depuis les messages Git.')
    return []
  }
}

export function changelog(raw, pulls = []) {
  const byCommit = new Map(pulls.map(pr => [pr.merge_commit_sha, pr]))
  const entries = [], seen = new Set()
  for (const record of raw.split('\x1e')) {
    const [date, hash, sha, subject, body = ''] = record.trim().split('\x1f')
    if (!subject) continue
    const pr = byCommit.get(hash)
    const merge = subject.match(/^Merge pull request #(\d+)\b/)
    const squash = subject.match(/\s+\(#(\d+)\)$/)
    const number = pr?.number ?? Number(merge?.[1] ?? squash?.[1])
    if (!number || seen.has(number)) continue
    // Dans un squash, le corps peut contenir les commits détaillés et les auteurs.
    const title = pr?.title || (merge ? body.trim().split(/\r?\n/)[0] : subject.slice(0, squash.index))
    entries.push({ date, sha, pr: number, title: title.trim() || 'Mise à jour' })
    seen.add(number)
    if (entries.length === 30) break
  }
  return entries
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] || 'changelog.json'
  const raw = execFileSync('git', ['log', '--first-parent', '-n', '300',
    '--format=%cI%x1f%H%x1f%h%x1f%s%x1f%b%x1e'], { encoding: 'utf8' })
  const entries = changelog(raw, mergedPulls())
  writeFileSync(out, JSON.stringify(entries, null, 2) + '\n')
  console.log(`OK : ${entries.length} entrées écrites dans ${out}`)
}
