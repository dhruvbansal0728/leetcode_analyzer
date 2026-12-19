export type Slug = string
export type Mode = Slug | 'blocked' | 'standalone' | 'inactive'
export type Context = { tabId: number; mode: Mode; revision: number }

export function identify(raw?: string): Mode {
  if (!raw) return 'inactive'
  try {
    const u = new URL(raw)
    if (u.href === 'chrome://newtab/' || u.href === 'about:blank') return 'standalone'
    if (!['https:', 'http:'].includes(u.protocol)) return 'inactive'
    const host = u.hostname.toLowerCase().replace(/\.$/, '')
    const path = decodeURIComponent(u.pathname).toLowerCase()
    if (
      /(?:^|[./_-])(?:contests?|assessments?|interviews?|live|tests?|challenges?|mock|oa|screening|exams?|competitions?|hiring)(?:$|[./_-])/.test(
        host + path,
      ) ||
      /(?:^|\.)(?:hackerrank|codesignal|coderpad|hackerearth|testdome)\.com$/.test(host) ||
      /(?:^|\.)codeforces\.com$/.test(host)
    )
      return 'blocked'
    if (u.origin !== 'https://leetcode.com' && u.origin !== 'https://www.leetcode.com') return 'standalone'
    const slug = /^\/problems\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/description)?\/?$/.exec(u.pathname)?.[1]
    return slug ?? 'standalone'
  } catch {
    return 'inactive'
  }
}

// A tab transition invalidates even two copies of the same exercise.
export function nextContext(previous: Context | undefined, tabId: number, mode: Mode): Context {
  return { tabId, mode, revision: (previous?.revision ?? 0) + 1 }
}
