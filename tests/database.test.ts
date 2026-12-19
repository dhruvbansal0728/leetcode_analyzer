import { describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import rows from 'virtual:practice-db'
import { decodeSizes, encodeSizes, lookup, resolveSizes, storageKey } from '../src/database'
import { parseConstraints, sizeConflict } from '../src/constraints'
import { strategyFor } from '../src/strategies'
import { loadBounds } from '../scripts/bounds'
import { autoKey, detectedSizes } from '../src/sizes'

const empty = parseConstraints('')
const slug = 'binary-subarrays-with-sum'
const scenario = { n: 10000, cases: 2, seconds: 1, rate: 100 }

describe('offline practice database', () => {
  it('matches the pinned import and excludes language-specific tracks from guidance', () => {
    const db = new DatabaseSync('data/practice.sqlite', { readOnly: true })
    try {
      expect(db.prepare('PRAGMA integrity_check').get()).toMatchObject({ integrity_check: 'ok' })
      expect(db.prepare('SELECT * FROM sources').get()).toMatchObject({
        license: 'MIT',
        repo: 'kamyu104/LeetCode-Solutions',
        revision: '5fca6ffcdb3d447ed3406906496c95b737d89243',
      })
      expect(
        db.prepare('SELECT count(*) total, count(distinct slug) slugs,sum(cpp) cpp FROM problems').get(),
      ).toMatchObject({ total: 4138, slugs: 4138, cpp: 3690 })
      expect(Object.keys(rows)).toHaveLength(3729)
      expect(lookup('combine-two-tables')).toBeUndefined()
      expect(lookup('constructor')).toBeUndefined()
      expect(lookup('find-the-index-of-the-first-occurrence-in-a-string')?.id).toBe(28)
      for (const key of Object.keys(rows)) {
        expect(strategyFor(key, empty)?.method).toBeTruthy()
      }
    } finally {
      db.close()
    }
  })
  it('keeps example bounds separate from solution complexity', () => {
    expect(resolveSizes('two-sum', empty)).toMatchObject({ origin: 'Catalog', n: 10000 })
    expect(resolveSizes('majority-element', empty).n).toBe(50000)
    expect(resolveSizes(slug, empty).n).toBeUndefined()
    expect(strategyFor('two-sum', empty, scenario)?.reference).toBeUndefined()
  })
  it('shows an attributed comparison, never a runtime from a Big-O label', () => {
    const plan = strategyFor(slug, empty, scenario)
    expect(plan).toMatchObject({
      method: 'Sliding Window',
      time: 'O(n)',
      space: 'O(1)',
      reference: { id: 930, allowance: { term: 'n', units: 5000 } },
    })
    expect(plan?.scenario).toBeUndefined()
    for (const settings of [undefined, { ...scenario, m: 3 }, { ...scenario, seconds: undefined }])
      expect(strategyFor(slug, empty, settings)?.reference?.allowance).toBeUndefined()
    expect(strategyFor('permutations', empty, scenario)?.reference?.allowance).toBeUndefined()
  })
})

describe('automatic practice sizes', () => {
  const capture = (text: string) => detectedSizes(parseConstraints('Constraints:\n' + text))
  it('keeps automatic and manual records separate and stores only the numeric bounds', () => {
    expect(autoKey(slug)).not.toBe(storageKey(slug))
    expect(autoKey(slug)).not.toBe(autoKey('two-sum'))
    const page = parseConstraints('Private prompt\nConstraints:\n1 ≤ prices.length ≤ 10⁵\nTime limit: 2 s')
    expect(JSON.parse(encodeSizes(detectedSizes(page)!))).toEqual({ n: 100000 })
  })
  it('preserves both dimensions and a resolved combined limit', () => {
    const sizes = capture('1 <= n, m <= 1000\nn * m <= 10000')
    expect(sizes).toEqual({ n: 1000, m: 1000, combined: { op: '*', max: 10000 } })
    const cached = decodeSizes(encodeSizes(sizes!))
    expect(sizeConflict({ ...empty, combined: cached?.combined }, 1000, 11)).toBe(true)
    expect(detectedSizes(parseConstraints('Constraints:\nn <= 1000\nm <= 1000'), cached)).toBeUndefined()
  })
  it('rejects a missing second dimension on refresh', () => {
    expect(detectedSizes(parseConstraints('Constraints:\nn <= 1000'), { n: 12, m: 40 })).toBeUndefined()
  })
  it.each([
    '',
    'target <= 100000',
    'n <= 0',
    'n <= f(k)',
    'n <= 90\nm <= f(k)',
    'n <= 100\nm * n <= 200',
    'n <= 100\nThe sum of lengths is at most 100',
    'n, m <= 100\nn * m <= 100\nn + m <= 50',
    'n, m <= 100\nother.length <= 500\nm * n <= 1000',
  ])('skips incomplete or ambiguous constraints %s', (text) => expect(capture(text)).toBeUndefined())
})

describe('confirmed sizes', () => {
  it('round-trips only numeric bounds and preserves a combined cap', () => {
    const input = { ...scenario, m: 15, code: 'private draft', combined: { op: '*' as const, max: 150000 } }
    expect(JSON.parse(encodeSizes(input))).toEqual({ n: 10000, m: 15, combined: input.combined })
    const saved = decodeSizes(encodeSizes(input))
    const sizes = resolveSizes(slug, empty, saved)
    expect(sizes).toMatchObject({ origin: 'Saved locally', n: 10000, m: 15 })
    expect(sizeConflict({ ...empty, combined: sizes.combined }, 10000, 16)).toBe(true)
    expect(storageKey('two-sum')).not.toBe(storageKey(slug))
  })
  it('prefers new dimensions as a set, then saved sizes over built-in examples', () => {
    const saved = { n: 45, m: 50 }
    const page = parseConstraints('Constraints:\n1 ≤ a.length ≤ 123')
    expect(resolveSizes('two-sum', page, saved)).toMatchObject({
      origin: 'LeetCode',
      n: 123,
      m: undefined,
      changed: true,
    })
    expect(resolveSizes('two-sum', empty, saved)).toMatchObject({ origin: 'Saved locally', n: 45, m: 50 })
  })
  it.each([
    null,
    'invalid',
    '{}',
    '{"n":-2}',
    '{"n":"2"}',
    '{"n":1.5}',
    '{"n":1,"m":0}',
    '{"n":4,"m":5,"combined":{"op":"/","max":5}}',
  ])('ignores malformed sizes %s', (value) => expect(decodeSizes(value)).toBeUndefined())
})

describe('optional local import', () => {
  const record = { slug: 'another-exercise', n: 81, m: 20 }
  const bundle = { source: 'Fixture', permission: 'Original test data', records: [record] }
  it('loads independent maxima in a temporary table without modifying the on-disk catalog', () => {
    const db = new DatabaseSync('data/practice.sqlite', { readOnly: true })
    try {
      expect(loadBounds(db, JSON.stringify(bundle))).toBe('Fixture')
      expect(db.prepare('SELECT * FROM supplied').get()).toMatchObject(record)
      expect(db.prepare('SELECT * FROM bounds WHERE slug=?').get(record.slug)).toBeUndefined()
    } finally {
      db.close()
    }
  })
  it.each([
    { ...bundle, permission: '' },
    { ...bundle, records: [record, record] },
    { ...bundle, records: [record, { slug: 'incorrect', n: 0 }] },
    { ...bundle, records: [{ ...record, statement: 'excluded' }] },
    { ...bundle, records: [{ ...record, slug: 'bad/url' }] },
  ])('rejects malformed or unattributed batches atomically', (batch) => {
    const db = new DatabaseSync(':memory:')
    try {
      expect(() => loadBounds(db, JSON.stringify(batch))).toThrow()
      expect(db.prepare('SELECT * FROM supplied').all()).toEqual([])
    } finally {
      db.close()
    }
  })
})
