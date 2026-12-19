// Explicit maintainer task. Production builds use only the checked-in SQLite file.
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { readFile, writeFile, rename, rm } from 'node:fs/promises'
import assert from 'node:assert/strict'

const revision = '5fca6ffcdb3d447ed3406906496c95b737d89243'
const repo = 'kamyu104/LeetCode-Solutions'
const hashes = {
  '0001-1000.md': 'af73a1ac65514dff9429e5c55aa47a0d17dd6eb1be7380b093b9b1aec15fb370',
  '1001-2000.md': 'b80fa3771d2807b2a1307daed3b0c658bfd77b153fa2df00dd7f30966f7dd9eb',
  '2001-3000.md': '358cfbf7346be5f48bbd7a5266d48d2a25a6ac17467b9949ec4c66d242ac5ff2',
  'README.md': '534244086396b94206c1b75ed533c8d49e9996fed0457e907a7ffdcc4c1bac75',
  'LICENSE.md': 'ba5fbf50123b555cf64b2c20d7cd58dd6222403ad07e266cb75b4d2594352599',
}
const local = (path) => new URL('../' + path, import.meta.url)
async function fetchPinned(file) {
  const response = await fetch('https://raw.githubusercontent.com/' + repo + '/' + revision + '/' + file, {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw Error(file + ' HTTP ' + response.status)
  const bytes = new Uint8Array(await response.arrayBuffer())
  assert.equal(createHash('sha256').update(bytes).digest('hex'), hashes[file], file)
  return new TextDecoder().decode(bytes)
}

// Repair mismatched links using the solution filename or the index row title.
const repaired = new Map([
  [1569, 'number-of-ways-to-reorder-array-to-get-same-bst'],
  [3915, 'maximum-sum-of-alternating-subsequence-with-distance-at-least-k'],
])
const rows = new Map()
function parseTable(source, file) {
  let category
  for (const line of source.split('\n')) {
    if (line.startsWith('## ')) category = line.slice(3).trim()
    if (!/^\s*\d+\s*\|/.test(line)) continue
    const [number, link, files, time, space, , , note] = line.split(/(?<!\\)\|/).map((s) => s.trim())
    const id = Number(number)
    const linkSlug = link.match(/\/problems\/+([a-z0-9-]+)/)?.[1]
    const fileSlug = files.match(/\.\/[^/]+\/+([a-z0-9-]+)\./)?.[1]
    const slug = repaired.get(id) ?? ([2010, 3935, 493].includes(id) ? linkSlug : (fileSlug ?? linkSlug))
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    const clean = (s) =>
      s
        .replaceAll('\\|', '|')
        .replace(/[_\x60]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    assert.ok(time.includes('O(') && space.includes('O(') && category)
    const existing = rows.get(id)
    if (existing) {
      assert.equal(existing.slug, slug)
      continue
    }
    rows.set(id, {
      id,
      slug,
      category,
      methods: clean(note || ''),
      time: clean(time),
      space: clean(space),
      source: file,
      cpp: Number(files.includes('[C++]')),
    })
  }
}

for (const file of Object.keys(hashes)) if (file !== 'LICENSE.md') parseTable(await fetchPinned(file), file)
const license = await fetchPinned('LICENSE.md')
assert.equal(rows.size, 4138)
const output = local('data/practice.sqlite')
const temp = local('data/.practice-' + process.pid + '.tmp')
const db = new DatabaseSync(temp)
try {
  db.exec(`
    BEGIN;
    CREATE TABLE sources(repo TEXT PRIMARY KEY, revision TEXT NOT NULL, license TEXT NOT NULL) STRICT;
    CREATE TABLE problems(
      id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, category TEXT NOT NULL, methods TEXT NOT NULL,
      time TEXT NOT NULL, space TEXT NOT NULL, source TEXT NOT NULL, cpp INTEGER NOT NULL CHECK(cpp IN (0,1))
    ) STRICT;
    CREATE TABLE bounds(
      slug TEXT PRIMARY KEY REFERENCES problems(slug), n INTEGER NOT NULL CHECK(n>0),
      m INTEGER CHECK(m>0), origin TEXT NOT NULL
    ) STRICT;
  `)
  db.prepare('INSERT INTO sources VALUES (?,?,?)').run(repo, revision, 'MIT')
  const insert = db.prepare('INSERT INTO problems VALUES (?,?,?,?,?,?,?,?)')
  for (const r of [...rows.values()].sort((a, b) => a.id - b.id))
    insert.run(r.id, r.slug, r.category, r.methods, r.time, r.space, r.source, r.cpp)
  const bound = db.prepare('INSERT INTO bounds VALUES (?,?,?,?)')
  for (const slug of ['two-sum', 'majority-element']) {
    const fixture = JSON.parse(await readFile(local('src/catalog/' + slug + '.json'), 'utf8'))
    bound.run(slug, fixture.n, null, 'TLEscope example')
  }
  db.exec('COMMIT')
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
  console.log(db.prepare('SELECT count(*) AS records, sum(cpp) AS cpp FROM problems').get())
  db.close()
  await writeFile(local('public/LeetCode-Solutions-LICENSE.txt'), license)
  await rename(temp, output)
} finally {
  if (db.isOpen) db.close()
  await rm(temp, { force: true })
}
