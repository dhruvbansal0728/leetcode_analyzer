import type { Constraints } from './constraints'
import type { Settings } from './inputs'

export type Sizes = Pick<Settings, 'n' | 'm'> & Pick<Constraints, 'combined'>
export const storageKey = (slug: string) => 'tlescope.sizes.v1.' + slug
export const autoKey = (slug: string) => 'tlescope.auto.v1.' + slug
const valid = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0

// Drop extra properties even if a caller passes full settings.
export function encodeSizes({ n, m, combined }: Sizes) {
  return JSON.stringify({ n, m, combined: combined && { op: combined.op, max: combined.max } })
}
export function decodeSizes(value: string | null): Sizes | undefined {
  if (!value) return
  try {
    const { n, m, combined } = JSON.parse(value)
    if (!valid(n) || (m !== undefined && !valid(m))) return
    if (combined !== undefined && (!m || !valid(combined.max) || !['+', '*'].includes(combined.op))) return
    return { n, m, combined }
  } catch {
    return
  }
}

// A partial render must never erase a previously known dimension or combined cap.
export function detectedSizes(page: Constraints, previous?: Sizes): Sizes | undefined {
  const n = page.n?.max
  const m = page.m?.max
  if (!n || !valid(n) || (page.m && !valid(m))) return
  if (page.ambiguous || (page.warning && !page.combined)) return
  if ((page.combined || previous?.m) && !m) return
  if (previous?.combined && !page.combined) return
  return { n, m, combined: page.combined }
}
