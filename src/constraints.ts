import { positive } from './inputs'

type Size = { name: string; max?: number }
export type Constraints = {
  objective: string
  rows: string[]
  n?: Size
  m?: Size
  seconds?: number
  warning?: string
  ambiguous?: boolean
  combined?: { op: '*' | '+'; max: number }
}

function normalize(raw: string) {
  return raw
    .replace(/[≤⩽]/g, '<=')
    .replace(/[≥⩾]/g, '>=')
    .replace(/[⋅·×]/g, '*')
    .replace(/−/g, '-')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (digits) => '^' + [...digits].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)).join(''))
    .replace(/\s+/g, ' ')
    .trim()
}

// A dimension is a count, not an element value, target, or arbitrary constant.
const dimension =
  /^(?:n|m|rows?|cols?|numCourses|numNodes|vertices|nodes|edges|\w+(?:\[(?:i|j|0)\])?\.length)$/i
const sizeToken = (s: string) => dimension.test(s)
const number = (s: string) => {
  try {
    return positive(s.trim().replace(/\.$/, ''), true)
  } catch {
    return undefined
  }
}

export function parseConstraints(statement: string): Constraints {
  const [objective, block = ''] = statement.split(/^\s*constraints?\s*[:：]\s*/im, 2)
  const rows = block.split('\n').map(normalize).filter(Boolean).slice(0, 50)
  const result: Constraints = { objective: normalize(objective), rows }
  const aliases = new Map<string, string>()
  const limits = new Map<string, number>()
  const order = new Set<string>()
  const canon = (key: string) => aliases.get(key) ?? key
  const record = (key: string, cap?: number) => {
    order.add(key)
    if (cap && cap > 0) limits.set(key, Math.min(cap, limits.get(key) ?? Infinity))
  }
  for (const row of rows) {
    const text = row.replace(/\s*([.[\]])\s*/g, '$1').replace(/\.$/, '')
    const nodeCount = /number of (?:the )?nodes\b.*?\[\s*0?\d+\s*,\s*([^\]]+)\]/i.exec(row)
    if (nodeCount) record('nodes', number(nodeCount[1]))
    const words =
      /^(?:the )?(?:number of )?(nodes|vertices|edges|rows|cols)\b.*?(?:<=|at most)\s*(.+)$/i.exec(text)
    if (words) record(words[1].toLowerCase(), number(words[2]))
    const combined = /\b(?:n|m|\w+\.length)\s*([*+])\s*(?:n|m|\w+\.length)\s*<=\s*(.+)/i.exec(text)
    if (combined || /sum of (?:all )?(?:the )?lengths/i.test(row)) {
      const max = combined && number(combined[2])
      if (result.combined || !max) result.ambiguous = true
      if (max) result.combined = { op: combined[1] as '*' | '+', max }
      result.warning = 'A combined size limit applies. Independent maxima may overstate the work.'
      continue
    }
    // Extract equality chains separately from inequalities, including n == nums.length <= 10^5.
    const sides = text.split(/\s*(?:<=|>=|<|>)\s*/)
    for (const side of sides) {
      const group = side.split(/\s*==?\s*/)
      if (group.length < 2) continue
      const keys = group.filter(sizeToken)
      if (!keys.length) continue
      const name = keys.find((k) => k.includes('.length')) ?? keys[0]
      for (const key of keys) {
        aliases.set(key, name)
        record(key, number(group.at(-1)!))
      }
    }
    const upper = /^(?:.*(?:<=|<))?\s*([^<>]+?)\s*(<=|<)\s*([^<>]+)$/.exec(text)
    const lower = /^([^<>]+?)\s*(>=|>)\s*([^<>]+?)(?:>=|>|$)/.exec(text)
    if (!upper && !lower) continue
    const [, left, comparison, right] = (upper ?? lower)!
    const bound = upper ? right : left
    const simpleGraph = /^min\(n\*\(n-1\)\/2,([0-9*^]+)\)$/i.exec(bound.replace(/\s/g, ''))
    const cap = simpleGraph ? number(simpleGraph[1]) : number(bound)
    const names = (upper ? left : right).split(/\s*(?:,|==?|\band\b)\s*/).map((s) => s.trim())
    for (const name of names.filter(sizeToken)) record(name, cap && cap - (comparison.length === 1 ? 1 : 0))
  }
  // An edge has two endpoints. Its fixed width is not a third input dimension.
  const edgeList = rows
    .map(
      (row) =>
        /^(edges|roads|trust|prerequisites|connections|dislikes|relations)\[(?:i|j|0)\]\.length\s*==\s*2$/i.exec(
          row,
        )?.[1],
    )
    .find(Boolean)
  const keys = [...new Set([...order].map(canon))]
  const vertex = keys.find((key) => /^(n|numCourses|numNodes|vertices)$/i.test(key))
  const maxVertices = limits.get('n')
  if (
    edgeList &&
    maxVertices &&
    maxVertices > 1 &&
    rows.some((row) => row.replace(/\s/g, '') === edgeList + '.length==n-1')
  ) {
    record(edgeList + '.length', maxVertices - 1)
  }
  const distinct =
    edgeList && vertex && keys.includes(edgeList + '.length')
      ? [vertex, ...keys.filter((key) => key !== vertex && !key.startsWith(edgeList + '['))]
      : keys
  const sizes = distinct.map((name) => {
    const bounds = [...limits].filter(([key]) => canon(key) === name).map(([, value]) => value)
    return { name, max: bounds.length ? Math.min(...bounds) : undefined }
  })
  // n is the first sequence (or matrix height), m the second sequence (or width).
  // Preserve source names so that m == grid.length is not confused with the width.
  if (sizes.length === 2 && sizes.some((s) => s.name === 'n') && sizes.some((s) => s.name === 'm'))
    sizes.sort((a) => (a.name === 'n' ? -1 : 1))
  if (sizes.length > 2) {
    result.ambiguous = true
    result.warning = 'More than two dimensions. Check the displayed size mapping before using this scenario.'
  }
  result.n = sizes[0]
  result.m = sizes[1]
  const time = /\btime limit\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|seconds?)\b/i.exec(statement)
  if (time && +time[1] > 0) result.seconds = +time[1] / (/^m/i.test(time[2]) ? 1000 : 1)
  return result
}

export function sizeConflict(page: Constraints, n: number, m?: number) {
  const combined = page.combined
  if (!combined || !m) return false
  return (combined.op === '*' ? n * m : n + m) > combined.max
}
