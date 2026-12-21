import { describe, it, expect } from 'vitest'
import { identify } from '../src/context'
import { parseConstraints, sizeConflict } from '../src/constraints'
import { strategyFor } from '../src/strategies'
import { runJob } from '../src/analysis'

const parse = (lines: string) => parseConstraints('Example 1: 10,000,000\nConstraints:\n' + lines)
const settings = { n: 100000, cases: 1, rate: 100, seconds: 1 }
const analyze = (code: string, m?: number) =>
  runJob({ id: 1, slug: 'something-new', code, settings: { ...settings, m } })

describe('Practice routing', () => {
  it.each([
    '3sum',
    'contains-duplicate',
    'new-problem-999',
    'constructor',
    'binary-tree-zigzag-level-order-traversal',
  ])('accepts %s', (slug) => {
    expect(identify('https://leetcode.com/problems/' + slug + '/')).toBe(slug)
    expect(identify('https://www.leetcode.com/problems/' + slug + '/description/?x=1')).toBe(slug)
  })
  it.each([
    'https://leetcode.com/problems/graph/solutions/',
    'https://leetcode.com/problems/graph/submissions/1',
    'https://leetcode.com/problems/a%2Fb/',
    'https://leetcode.com.fake.io/problems/graph/',
  ])('does not inject on %s', (url) => {
    expect(identify(url)).toBe('standalone')
  })
})
describe('Public constraints', () => {
  it.each([
    ['1 <= nums.length <= 10^5\n-10^9 <= nums[i] <= 10^9', 100000],
    ['n == prices.length\n1 ≤ n ≤ 5 × 10⁴', 50000],
    ['1 <= heights.length == n <= 2 * 10^4', 20000],
    ['0 <= s.length < 10001', 10000],
    ['10,000 >= n >= 1', 10000],
    ['s.length <= 1e5', 100000],
    ['The number of nodes in the tree is in the range [1, 10^4].', 10000],
    ['n <= 10^4\nn <= 1000', 1000],
  ] as const)('understands %s', (text, n) => expect(parse(text).n?.max).toBe(n))
  it.each([
    '-10^9 <= nums[i] <= 10^9',
    '-100 <= target <= 100',
    '1 <= k <= 1000',
    '1 <= n <= f(10)',
    '1 <= n <= 10^1000',
    'm * n <= 20000',
    '0 <= n <= 2^31 - 1',
  ])('does not guess a size from %s', (text) => expect(parse(text).n?.max).toBeUndefined())
  it('resolves separate matrix dimensions and a declared budget', () => {
    expect(
      parse('m == grid.length\nn == grid[i].length\n1 <= m <= 40\n1 <= n <= 90\nTime limit: 250 ms'),
    ).toMatchObject({
      n: { name: 'grid.length', max: 40 },
      m: { name: 'grid[i].length', max: 90 },
      seconds: 0.25,
    })
  })
  it('accepts shared bounds and flags aggregate caps', () => {
    expect(parse('1 <= nums1.length, nums2.length <= 10^4')).toMatchObject({
      n: { max: 10000 },
      m: { max: 10000 },
    })
    expect(parse('1 <= m, n <= 10^5\n1 <= m * n <= 10^5').warning).toBeTruthy()
    expect(sizeConflict(parse('m * n <= 10^5'), 500, 200)).toBe(false)
    expect(sizeConflict(parse('m * n <= 10^5'), 500, 201)).toBe(true)
    expect(sizeConflict(parse('n + m <= 100'), 60, 41)).toBe(true)
  })
})
describe('Expanded analysis', () => {
  it('charges matrix copies per row and releases temporary rows between iterations', () => {
    const code = 'int f(vector<vector<int>>& grid){int s=0;for(auto row:grid)s+=row[0];return s;}'
    expect(analyze(code).error).toMatch(/maximum m/)
    expect(analyze(code, 500).report?.current).toMatchObject({
      time: 'O(n m)',
      space: 'O(m)',
      units: 150500001,
      timing: { band: 'High' },
    })
    expect(analyze(code.replace('auto row', 'const auto& row'), 500).report?.current).toMatchObject({
      time: 'O(n)',
      space: 'O(1)',
      units: 500001,
      timing: { band: 'Low' },
    })
    const nested = code
      .replace('auto row', 'const vector<int>& row')
      .replace('s+=row[0];', 'for(int x:row)s+=x;')
    expect(analyze(nested, 3).report?.current).toMatchObject({
      time: 'O(n m)',
      space: 'O(1)',
      units: 2000001,
    })
  })
  it('counts triangular loops with and without the diagonal', () => {
    const job = (code: string) =>
      runJob({ id: 1, slug: 'unknown', code, settings: { ...settings, n: 10 } }).report?.current
    expect(job('for(int i=0;i<n-1;i++)for(int j=i+1;j<n;j++)x++;')?.units).toBe(272)
    expect(job('for(int i=0;i<n;i++)for(int j=i;j<n;j++)x++;')?.units).toBe(327)
    expect(job('for(int i=n-1;i>=0;--i)x++;')?.units).toBe(51)
    expect(job('int sum=accumulate(nums.begin(),nums.end(),0);')?.units).toBe(31)
  })
  it('keeps symbolic results without a maximum', () => {
    const result = runJob({ id: 1, slug: 'unlisted', code: 'for(int i=0;i<n;i++) x++;' })
    expect(result.symbolic).toMatchObject({ time: 'O(n)', space: 'O(1)' })
    expect(result.report).toBeUndefined()
  })
  it('uses both dimensions of a rectangular matrix', () => {
    const code =
      'int f(vector<vector<int>>& grid){int m=grid.size(), n=grid[0].size(); for(int i=0;i<m;i++)for(int j=0;j<n;j++) x++; return x;}'
    expect(analyze(code).symbolic?.time).toBe('O(n m)')
    expect(analyze(code, 20).report?.current).toMatchObject({
      time: 'O(n m)',
      space: 'O(1)',
      units: 10500004,
    })
  })
  it('tracks stack and string allocations', () => {
    expect(
      analyze('bool f(string s){stack<char> st; for(char c:s)st.push(c);return st.empty();}').report?.current,
    ).toMatchObject({ time: 'O(n)', space: 'O(n)' })
  })
  it('counts set operations without fabricating a map recommendation', () => {
    const current = analyze(
      'bool f(vector<int>& a){unordered_set<int> seen; for(int x:a) if(!seen.insert(x).second) return true; return false;}',
    ).report?.current
    expect(current).toMatchObject({
      method: 'Hash set',
      time: 'O(n)',
      space: 'O(n)',
      units: 2500000,
      expected: true,
    })
  })
  it('supports standard binary search and rejects non-shrinking loops', () => {
    const code =
      'int search(vector<int>& a,int t){int l=0,r=a.size()-1; while(l<=r){int mid=l+(r-l)/2; if(a[mid]==t)return mid; if(a[mid]<t)l=mid+1;else r=mid-1;}return -1;}'
    expect(analyze(code).report?.current).toMatchObject({
      time: 'O(log n)',
      space: 'O(1)',
      method: 'Binary search',
    })
    expect(analyze(code.replace('l=mid+1', 'l=mid')).report).toBeUndefined()
  })
  it('counts scans starting at one, and scalar min/max', () => {
    expect(
      analyze('int f(vector<int>& a){int b=a[0];for(int i=1;i<a.size();i++)b=max(b,a[i]);return b;}').report
        ?.current.units,
    ).toBe(499997)
  })
})
describe('Strategy selection', () => {
  it.each([
    ['contains-duplicate', 'Hash set'],
    ['maximum-subarray', 'Kadane'],
    ['3sum', 'two pointers'],
    ['binary-search', 'Binary search'],
    ['number-of-islands', 'Flood fill'],
    ['course-schedule', 'Topological sort'],
    ['valid-parentheses', 'Stack'],
  ])('matches %s', (slug, method) => {
    expect(strategyFor(slug, parse(''))?.method).toContain(method)
  })
  it('treats wording-based suggestions as conditional', () => {
    expect(
      strategyFor('unknown-slug', parseConstraints('Find the target index in the sorted array.'), settings),
    ).toMatchObject({ conditional: true, method: 'Binary search', scenario: { risk: 'Low' } })
    expect(
      strategyFor('unknown-slug', parseConstraints('Search for target in an unsorted array.')),
    ).toBeUndefined()
    expect(strategyFor('constructor', parse(''))).toBeUndefined()
  })
  it('labels reference work separately and scales with cases', () => {
    const report = strategyFor('contains-duplicate', parse(''), { ...settings, cases: 30 })
    expect(report?.scenario).toMatchObject({ risk: 'High', seconds: 1.35 })
    expect(strategyFor('number-of-islands', parse(''), settings)?.scenario).toBeUndefined()
    expect(strategyFor('3sum', parse(''))?.scenario).toBeUndefined()
  })
})
