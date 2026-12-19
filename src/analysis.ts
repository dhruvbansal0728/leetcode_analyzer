import two from './catalog/two-sum.json'
import majority from './catalog/majority-element.json'
import type { Slug } from './context'
import type { Settings } from './inputs'
import { recognize } from './recognize'
import { estimate } from './model'

export const catalog = { 'two-sum': two, 'majority-element': majority }
export function entryFor(slug: Slug) {
  return Object.hasOwn(catalog, slug) ? catalog[slug as keyof typeof catalog] : undefined
}
export type Facts = {
  objective: string | null
  guaranteed: boolean | null
  indices: boolean | null
  sorted: boolean | null
  mayModify: boolean | null
}
export type Request = { slug: Slug; code: string; settings: Settings; facts?: Facts }

export function recommend(method: string, facts: Facts) {
  // Both reviewed alternatives preserve the input, including when mutation permission is unknown.
  const candidates = [
    {
      eligible:
        facts.objective === 'one-pair' &&
        facts.indices === true &&
        facts.sorted === false &&
        facts.guaranteed === true &&
        ['Pair search', 'Complement hashing'].includes(method),
      mutates: false,
      method: 'Complement hashing',
      code: two.solution,
      why: 'Store earlier indices by value. Checking the complement before inserting preserves distinct original positions, even with duplicates. Expected linear time costs up to n extra entries.',
    },
    {
      eligible:
        facts.objective === 'strict-majority' &&
        facts.indices === false &&
        ['Ordered map counting', 'Hash counting', 'Boyer–Moore voting'].includes(method),
      mutates: false,
      method: 'Boyer–Moore voting',
      code: facts.guaranteed ? majority.solution : majority.verified,
      why:
        'Cancel unequal pairs. Each pair removes at most one majority value, so its lead over all other values survives. A candidate and a balance replace the table. ' +
        (facts.guaranteed
          ? 'The strict majority guarantee makes one pass sufficient.'
          : 'Existence is uncertain. Verify the survivor in a second pass and return no value if its frequency is at most half.'),
    },
  ]
  return candidates.find((c) => c.eligible && (!c.mutates || facts.mayModify === true))
}

function summarize(code: string, settings: Settings) {
  const { terms, ...info } = recognize(code, settings.m)
  const work = estimate((n, m) => terms.reduce((sum, t) => sum + t.work(n, m), 0), settings)
  const lines = terms
    .map(({ label, line, end, work }) => ({
      label,
      line,
      end,
      units: work(settings.n, settings.m) * settings.cases,
    }))
    .sort((a, b) => b.units - a.units)
  return { ...info, ...work, lines }
}

export function analyze({ slug, code, settings, facts }: Request) {
  const current = summarize(code, settings)
  const option =
    facts && facts.objective === entryFor(slug)?.facts.objective && settings.n > 0
      ? recommend(current.method, facts)
      : undefined
  const alternative =
    option && option.method !== current.method
      ? { ...summarize(option.code, settings), ...option }
      : undefined
  return { current, alternative, recommendation: option }
}
export type Report = ReturnType<typeof analyze>
export type Symbolic = Pick<Report['current'], 'method' | 'time' | 'space' | 'expected'>
export type Result = { id: number; report?: Report; symbolic?: Symbolic; error?: string }
export type Job = (Request | { slug: Slug; code: string; settings?: undefined }) & { id: number }

export function runJob(job: Job): Result {
  const { id } = job
  try {
    if (job.settings) return { id, report: analyze(job) }
    // Only inspect the factors. Do not evaluate any work term at an invented size.
    const { method, time, space, expected } = recognize(job.code, undefined, true)
    return { id, symbolic: { method, time, space, expected }, error: 'Enter maximum n to estimate TLE risk.' }
  } catch (e) {
    const error = e instanceof Error ? e.message : 'Unsupported input.'
    if (job.settings && error.includes('Enter a maximum m')) {
      const symbolic = runJob({ id, slug: job.slug, code: job.code }).symbolic
      return { id, symbolic, error }
    }
    return { id, error }
  }
}
