import type { Settings } from './inputs'

export type Band = 'Low' | 'Medium' | 'High'
export function band(ratio: number): Band {
  return ratio < 0.5 ? 'Low' : ratio <= 1 ? 'Medium' : 'High'
}
export type Work = (n: number, m?: number) => number

// All supported counts are nondecreasing for fixed m. Bracket, then bisect.
export function firstOver(exceeds: (n: number) => boolean) {
  let lo = 0,
    hi = 1
  while (!exceeds(hi)) {
    if (hi === Number.MAX_SAFE_INTEGER) return null
    lo = hi
    hi = Math.min(hi * 2, Number.MAX_SAFE_INTEGER)
  }
  while (hi - lo > 1) {
    const mid = lo + Math.floor((hi - lo) / 2)
    if (exceeds(mid)) hi = mid
    else lo = mid
  }
  return hi
}

export function estimate(work: Work, { n, m, cases, rate, seconds }: Settings) {
  const total = (size: number) => work(size, m) * cases
  const units = total(n)
  if (!Number.isFinite(units)) throw Error('Work exceeds the numeric range.')
  const points = Array.from({ length: Math.min(n, 41) }, (_, i) => {
    const x = Math.round(1 + (i / Math.max(1, Math.min(n, 41) - 1)) * (n - 1))
    return { n: x, units: total(x) }
  })
  if (!seconds || !rate) return { units, points }
  const perSecond = rate * 1e6
  const runtime = units / perSecond
  const ratio = runtime / seconds
  if (!Number.isFinite(ratio) || !Number.isFinite(runtime)) throw Error('Timing exceeds the numeric range.')
  return {
    units,
    points,
    timing: {
      runtime,
      ratio,
      band: band(ratio),
      budget: perSecond * seconds,
      crossing: firstOver((x) => total(x) / perSecond / seconds > 1),
    },
  }
}
