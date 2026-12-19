import type { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'

// A temporary overlay, so licensed data need not be checked into the repository.
// The maintainer must verify rights before supplying the file.
export function loadBounds(db: DatabaseSync, json?: string) {
  db.exec('CREATE TEMP TABLE supplied(slug TEXT PRIMARY KEY, n INTEGER NOT NULL, m INTEGER) STRICT')
  if (json === undefined) return null
  const { source, permission, records } = JSON.parse(json)
  assert(typeof source === 'string' && source.trim() && source.length <= 120, 'Provide a short source name')
  assert(typeof permission === 'string' && permission.trim(), 'Provide a permission reference')
  assert(Array.isArray(records) && records.length > 0, 'No bounds supplied')
  const insert = db.prepare('INSERT INTO supplied VALUES (?,?,?)')
  const positive = (x: unknown) => typeof x === 'number' && Number.isSafeInteger(x) && x > 0
  db.exec('SAVEPOINT import_limits')
  try {
    for (const record of records) {
      const { slug, n, m } = record
      assert(
        typeof slug === 'string' && slug.length <= 200 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),
        'Invalid problem slug',
      )
      assert(
        Object.keys(record).every((k) => ['slug', 'n', 'm'].includes(k)),
        'Only slug, n and optional independent m are supported',
      )
      assert(positive(n) && (m === undefined || positive(m)), 'Invalid maximum for ' + slug)
      insert.run(slug, n, m ?? null)
    }
    db.exec('RELEASE import_limits')
  } catch (error) {
    db.exec('ROLLBACK TO import_limits; RELEASE import_limits')
    throw error
  }
  return source.trim() as string
}
