import rows, { source, supplied } from 'virtual:practice-db'
import type { Constraints } from './constraints'
import type { Sizes } from './sizes'

const aliases = new Map([['find-the-index-of-the-first-occurrence-in-a-string', 'implement-strstr']])

const format = (value: string) =>
  value
    .replace(/<br\s*\/?>/gi, ' · ')
    .replace(/([a-z])log/g, '$1 log')
    .replace(/log([a-z])\b/g, 'log $1')

export function lookup(slug: string) {
  const key = aliases.get(slug) ?? slug
  if (!Object.hasOwn(rows, key)) return
  const [id, category, methods, time, space, n, m] = rows[key]
  return {
    id,
    category,
    methods,
    time: format(time),
    space: format(space),
    n: n ?? undefined,
    m: m ?? undefined,
  }
}

export { storageKey, encodeSizes, decodeSizes } from './sizes'

export function resolveSizes(slug: string, page: Constraints, saved?: Sizes, standalone = false) {
  // Never splice a dimension from an old record into a newly detected matrix.
  const n = page.n?.max
  const m = page.m?.max
  if (n || m || page.combined || page.warning) {
    return {
      n,
      m,
      combined: page.combined,
      origin: 'LeetCode',
      changed:
        !!saved &&
        (saved.n !== n ||
          saved.m !== m ||
          saved.combined?.op !== page.combined?.op ||
          saved.combined?.max !== page.combined?.max),
    }
  }
  if (saved) return { ...saved, origin: 'Saved locally', changed: false }
  if (!standalone && source && Object.hasOwn(supplied, slug)) {
    const [n, m] = supplied[slug]
    return { n, m: m ?? undefined, combined: undefined, origin: 'Catalog · ' + source, changed: false }
  }
  const row = lookup(slug)
  return { n: row?.n, m: row?.m, combined: undefined, origin: 'Catalog', changed: false }
}
