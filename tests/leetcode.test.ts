import { describe, expect, it, vi, afterEach } from 'vitest'
import { analyze, catalog } from '../src/analysis'
import { readEditor } from '../src/leetcode'
import { readDescription } from '../src/description'
import { highlightedSizes, selectedLimits } from '../src/HighlightedLimits'

const solution = `class Solution {
public:
  vector<int> twoSum(vector<int>& nums, int target) {
    unordered_map<int,int> m;
    for(int i=0;i<nums.size();i++){
      int rem = target-nums[i];
      if(m.find(rem)!=m.end()) {
        return {m[rem],i};
      }
      m[nums[i]] = i;
    }
    return {};
  }
};`

function review(code: string) {
  return analyze({
    slug: 'two-sum',
    facts: catalog['two-sum'].facts,
    code,
    settings: { n: 10000, cases: 1, rate: 100, seconds: 1 },
  })
}

describe('LeetCode solutions', () => {
  it('recognizes the complement alias and counts its scalar setup on each iteration', () => {
    const report = review(solution)
    expect(report.current).toMatchObject({
      method: 'Complement hashing',
      expected: true,
      time: 'O(n)',
      space: 'O(n)',
      units: 660001,
    })
    expect(report.recommendation?.method).toBe('Complement hashing')
    expect(report.alternative).toBeUndefined()
  })
  it.each([
    solution.replace('target-nums[i]', 'target+nums[i]'),
    solution.replace('m[nums[i]] = i;', ''),
    solution.replace('m[rem],i', 'nums[i],rem'),
    solution.replace('m.find(rem)', 'm.find(i)'),
  ])('withholds confirmation for an unrelated map operation', (code) => {
    expect(review(code).recommendation).toBeUndefined()
  })
  it('flags a second implementation after unconditional return', () => {
    expect(() => review(solution.replace('unordered_map', 'return {}; unordered_map'))).toThrow(/Unreachable/)
  })
  it('ignores a commented-out first solution', () => {
    expect(review(solution.replace('unordered_map', '/* return {}; */ unordered_map')).current.method).toBe(
      'Complement hashing',
    )
  })
  it('recognizes a voting solution while retaining the verification requirement', () => {
    const problem = catalog['majority-element']
    const report = analyze({
      slug: 'majority-element',
      facts: { ...problem.facts, guaranteed: null },
      code: problem.solution,
      settings: { n: 50000, cases: 1 },
    })
    expect(report.recommendation?.why).toContain('second pass')
  })
})

describe('injected reader guard', () => {
  afterEach(() => vi.unstubAllGlobals())
  it.each([
    ['https://leetcode.com/contest/weekly/problems/two-sum/', false],
    ['https://leetcode.com/interview/1', false],
    ['https://leetcode.com/problems/majority-element/', false],
    ['https://leetcode.com/problems/two-sum/submissions/', false],
    ['https://leetcode.com.evil.org/problems/two-sum/', false],
    ['https://leetcode.com/problems/two-sum/', true],
  ] as const)('does not touch Monaco on a mismatched or hidden document %s', (url, hidden) => {
    vi.stubGlobal('location', new URL(url))
    vi.stubGlobal('document', { hidden })
    const getEditors = vi.fn()
    vi.stubGlobal('window', { monaco: { editor: { getEditors } } })
    expect(readEditor('two-sum').state).toBe('unavailable')
    expect(readDescription('two-sum')).toBe('')
    expect(selectedLimits('two-sum')).toBe('')
    expect(getEditors).not.toHaveBeenCalled()
  })
})

describe('highlighted limits', () => {
  it('keeps the length cap and drops element values, targets, prose and timing', () => {
    expect(highlightedSizes(
      'Constraints:\n• 2 ≤ nums.length ≤ 10⁴\n-10^9 ≤ nums[i] ≤ 10^9\n-100 ≤ target ≤ 100\nTime limit: 1s',
    )).toEqual({ n: 10000 })
  })
  it('keeps dimensions and combined limits together', () => {
    expect(highlightedSizes('m == grid.length\nn == grid[i].length\n1 ≤ m ≤ 300\n1 ≤ n ≤ 200\nm * n ≤ 10^4'))
      .toEqual({ n: 300, m: 200, combined: { op: '*', max: 10000 } })
  })
  it.each([
    'target <= 400',
    '1 ≤ nums[i] ≤ 10000',
    'n <= 10^5\nm <= f(n)',
    'n, m <= 50\nwords.length <= 200',
    'n <= 400\nn * m <= 500',
    'n <= 500\n' + 'other\n'.repeat(50),
  ])('rejects unresolved selections %s', (text) => expect(highlightedSizes(text)).toBeUndefined())
})
