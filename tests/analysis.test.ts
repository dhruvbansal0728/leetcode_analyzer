import { describe, expect, it } from 'vitest'
import { analyze, catalog, recommend } from '../src/analysis'
import { positive, validate, defaults } from '../src/inputs'
import { band, firstOver } from '../src/model'
import { recognize } from '../src/recognize'
import { identify, nextContext } from '../src/context'

const two = catalog['two-sum'],
  majority = catalog['majority-element']
const settings = { n: 10000, cases: 1, seconds: 1, rate: 100 }
const request = { slug: 'two-sum' as const, facts: two.facts, code: two.example, settings }

describe('model', () => {
  it.each([
    [1000, 2502502, 'Low'],
    [5000, 62512502, 'Medium'],
    [6324, 99998252, 'Medium'],
    [6325, 100029877, 'High'],
    [10000, 250025002, 'High'],
  ])('pair search at %i', (n, units, risk) => {
    const { current, alternative } = analyze({ ...request, settings: { ...settings, n } })
    expect(current).toMatchObject({
      time: 'O(n²)',
      space: 'O(1)',
      units,
      timing: { band: risk, crossing: 6325 },
    })
    expect(alternative).toMatchObject({ time: 'O(n)', space: 'O(n)', expected: true, units: 2 + 65 * n })
    expect(current.lines[0]).toMatchObject({ line: 5, end: 8 })
    expect(current.points.at(-1)).toEqual({ n, units })
  })
  it('charges cases once against a shared budget and handles missing timing', () => {
    const change = (patch: Partial<typeof settings>) =>
      analyze({ ...request, settings: { ...settings, ...patch } }).current
    expect(change({ cases: 2 }).units).toBe(500050004)
    expect(change({ rate: 50 }).timing?.runtime).toBe(5.00050004)
    for (const result of [change({ seconds: undefined }), change({ rate: undefined })]) {
      expect(result.timing).toBeUndefined()
      expect(result.units).toBe(250025002)
    }
  })
  it('includes both endpoints and handles constant work', () => {
    expect([0.499, 0.5, 1, 1.001].map(band)).toEqual(['Low', 'Medium', 'Medium', 'High'])
    expect(firstOver(() => false)).toBeNull()
    expect(firstOver(() => true)).toBe(1)
  })
})
describe('static analysis', () => {
  const scan = 'for(int i=0;i<n;i++) x++;'
  const check = (code: string) => analyze({ ...request, code, settings: { ...settings, n: 10, m: 5 } })
  it('adds scans and multiplies nested work', () => {
    expect(check(scan + scan).current).toMatchObject({ time: 'O(n)', units: 102 })
    expect(check('for(int j=0;j<m;++j)' + scan).current).toMatchObject({ time: 'O(n m)', units: 277 })
    expect(check('for(int i=0;i<12;i++){}').current).toMatchObject({ time: 'O(1)', units: 61 })
  })
  it('tracks copies and sort stack separately', () => {
    expect(check('vector<int> b=a; std::sort(b.begin(), b.end());').current).toMatchObject({
      time: 'O(n log n)',
      space: 'O(n)',
    })
    expect(check('sort(a.begin(),a.end());').current.space).toBe('O(log n)')
    expect(check('int f(vector<int> a) {return 1;}').current.space).toBe('O(n)')
    expect(check('vector<int> b(a.size(), 0);').current.units).toBe(30)
  })
  it('binds independent threshold aliases and keeps both dimensions', () => {
    const code =
      'int f(const vector<int>& a,const vector<int>& b){ int k=a.size(); for(int i=0;i<k;i++) for(int j=0;j<b.size();j++) x++; return 0; }'
    expect(check(code).current).toMatchObject({ time: 'O(n m)', units: 303 })
  })
  it('counts each map lookup at its own weight', () => {
    const code = 'map<int,int> t; for(int i=0;i<n;i++){ t[a[i]]++; if(t[a[i]]>n/2) return a[i]; }'
    expect(check(code).current).toMatchObject({ method: 'Ordered map counting', units: 451 })
    expect(check(code.replace('map', 'unordered_map')).current).toMatchObject({
      method: 'Hash counting',
      units: 451,
    })
    expect(check(majority.solution).current.method).toBe('Boyer–Moore voting')
  })
  it.each([
    ['int f(int n){ return f(n-1); }', /Recursion/],
    [scan + 'helper();', /Unknown call/],
    ['for(int i=0;i<k;i++) x++;', /bound/],
    ['while(n) --n;', /while/],
    ['for(int i=0;i<n;i--) ++x;', /loop/],
    ['for(int i=0;i<n;i++) n++;', /changes/],
    ['for(int i=0;i<m;i++) x++;', /maximum m/],
    ['#define N 4\n' + scan, /Macros/],
    ['int x = ;', /parse/],
  ] as const)('refuses %s', (code, reason) => expect(() => recognize(code)).toThrow(reason))
  it('ignores comment evidence and unrelated pair loops', () => {
    expect(check('// ' + two.example.replaceAll('\n', ' ') + '\n' + scan).alternative).toBeUndefined()
    expect(check(two.example.replace('== target', '< target')).alternative).toBeUndefined()
    expect(check(two.example.replace('return {i, j}', 'return {a[i], a[j]}')).alternative).toBeUndefined()
    expect(recognize('map<int,int> t; for(int x:a) t[3]++;').method).toBe('Map operations')
  })
})
describe('evidence and prerequisites', () => {
  it.each(['map', 'unordered_map'])('compares %s with voting', (name) => {
    const input = {
      slug: 'majority-element' as const,
      settings,
      code: majority.example.replace('map', name),
      facts: majority.facts,
    }
    const { current, alternative } = analyze(input)
    expect(current.time).toBe(name === 'map' ? 'O(n log n)' : 'O(n)')
    expect(current.expected).toBe(name !== 'map')
    expect(alternative).toMatchObject({
      method: 'Boyer–Moore voting',
      space: 'O(1)',
      time: 'O(n)',
      units: 50002,
    })
    const uncertain = analyze({ ...input, facts: { ...input.facts, guaranteed: null } })
    expect(uncertain.alternative?.units).toBe(100003)
    expect(uncertain.alternative?.code).toContain('frequency >')
    expect(recommend(current.method, { ...input.facts, objective: 'mode' })).toBeUndefined()
    expect(recommend(current.method, { ...input.facts, indices: null })).toBeUndefined()
  })
  it('requires unsorted one-pair index contract and supports read-only input', () => {
    expect(recommend('Pair search', { ...two.facts, mayModify: false })?.mutates).toBe(false)
    for (const patch of [
      { indices: false },
      { sorted: null },
      { guaranteed: null },
      { objective: 'all-pairs' },
    ])
      expect(recommend('Pair search', { ...two.facts, ...patch })).toBeUndefined()
    expect(analyze({ ...request, code: two.solution }).alternative).toBeUndefined()
    expect(analyze({ ...request, code: majority.example }).alternative).toBeUndefined()
  })
})
describe('input and context', () => {
  it.each(['10000', '10,000', '1e4', '10^4', '1 × 10^4'])('accepts %s', (s) =>
    expect(positive(s)).toBe(10000),
  )
  it.each(['', '0', '-2', '1,00', '1e999', '2**8', '2/3', '1.5', 'alert(1)', '9007199254740992'])(
    'rejects %s',
    (cases) => expect(validate({ ...defaults, cases }).settings).toBeUndefined(),
  )
  it.each(['two-sum', 'majority-element'])('identifies %s', (slug) => {
    expect(identify('https://LEETCODE.com/problems/' + slug + '/?q=bad#stuff')).toBe(slug)
    expect(identify('https://leetcode.com.evil.net/problems/' + slug)).toBe('standalone')
  })
  it.each([
    'leetcode.com/contest/weekly/problems/two-sum',
    'leetcode.com/interview/1',
    'example.com/live-assessment/3',
    'www.hackerrank.com/test/1',
  ])('blocks %s', (host) => {
    expect(identify('https://' + host)).toBe('blocked')
  })
  it('invalidates previous contexts, even on same slug and inaccessible tabs', () => {
    const before = nextContext(undefined, 1, 'two-sum')
    const after = nextContext(before, 2, 'two-sum')
    expect(after.revision).not.toBe(before.revision)
    expect(nextContext(after, 3, identify()).mode).toBe('inactive')
  })
  it('allows standalone on a new tab and requires HTTPS for catalog identification', () => {
    expect(identify('chrome://newtab/')).toBe('standalone')
    expect(identify('https://example.org/problems/two-sum/')).toBe('standalone')
    expect(identify('http://leetcode.com/problems/two-sum/')).toBe('standalone')
    expect(identify('https://leetcode.com/problems/two-sum/discuss/')).toBe('standalone')
  })
})
