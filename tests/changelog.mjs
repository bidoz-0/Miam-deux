import assert from 'node:assert/strict'
import { changelog } from '../scripts/changelog.mjs'

const date = '2026-12-21T11:06:09+00:00'
const commit = (sha, subject, body = '') =>
  [date, sha + 'abcdef', sha, subject, body].join('\x1f') + '\x1e\n'

const raw = commit('aaa', 'Titre personnalisé') +
  commit('bbb', 'Réinitialiser les swipes (#52)', 'Co-authored-by: Exemple <test@example.org>') +
  commit('ccc', 'Afficher les allergènes (#50)') +
  commit('ddd', 'Merge branch main') +
  commit('eee', 'Corriger un test') +
  commit('fff', 'Merge pull request #44 from équipe/branche', 'Emojis dans la fiche\n\nDétails') +
  commit('abc', 'Ancien titre (#44)')
const expected = [
  { date, sha: 'bbb', pr: 52, title: 'Réinitialiser les swipes' },
  { date, sha: 'ccc', pr: 50, title: 'Afficher les allergènes' },
  { date, sha: 'fff', pr: 44, title: 'Emojis dans la fiche' }
]
assert.deepEqual(changelog(raw), expected)
assert.deepEqual(changelog(raw, [
  { merge_commit_sha: 'aaaabcdef', number: 53, title: 'Améliorer la synchronisation' },
  { merge_commit_sha: 'absent', number: 54, title: 'Version non publiée' }
]), [{ date, sha: 'aaa', pr: 53, title: 'Améliorer la synchronisation' }, ...expected])
const history = Array.from({length: 35}, (_, i) => commit('abc', 'Test') + commit(String(i), 'Notes (#' + (35-i) + ')')).join('')
assert.deepEqual(changelog(history).map(e => e.pr), Array.from({length: 30}, (_, i) => 35-i))
console.log('OK : nouveautés, fusions classiques, squash, titres GitHub et limite de 30 PR')
