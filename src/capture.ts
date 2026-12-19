import { identify } from './context'
import { readDescription } from './description'
import { parseConstraints } from './constraints'
import { autoKey, decodeSizes, detectedSizes, encodeSizes } from './sizes'

// Isolated, top-frame only. No access to the page's Monaco model is needed.
let previousSlug = ''
let previousText = ''
let checked = false
let pausedSlug = ''

async function capture() {
  if (document.hidden) return
  const slug = identify(location.href)
  if (slug === 'inactive' || slug === 'blocked' || slug === 'standalone') return
  if (slug === pausedSlug) return
  const text = readDescription(slug)
  // A client-side navigation can leave the old description under the new URL.
  if (previousSlug && previousSlug !== slug && text === previousText) return
  if (previousSlug !== slug || previousText !== text) {
    previousSlug = slug
    previousText = text
    checked = false
    return
  }
  if (!text || checked) return
  const key = autoKey(slug)
  const current: unknown = (await chrome.storage.local.get(key))[key]
  if (document.hidden || identify(location.href) !== slug || text !== readDescription(slug)) return
  checked = true
  if (current === false) {
    pausedSlug = slug
    return
  }
  const previous = decodeSizes(typeof current === 'string' ? current : null)
  const sizes = detectedSizes(parseConstraints(text), previous)
  if (!sizes) return
  const value = encodeSizes(sizes)
  if (value !== current) await chrome.storage.local.set({ [key]: value })
}

chrome.storage.local.onChanged.addListener((changes) => {
  if (pausedSlug && changes[autoKey(pausedSlug)]) pausedSlug = ''
  const key = autoKey(previousSlug)
  if (!changes[key]) return
  if (changes[key].newValue === false) pausedSlug = previousSlug
  if (changes[key].newValue === undefined) checked = false
})
async function poll() {
  let delay = 650
  try {
    if (!chrome.runtime?.id) return
    await capture()
  } catch {
    if (!chrome.runtime?.id) return
    checked = false
    delay = 10000
  }
  window.setTimeout(poll, delay)
}
void poll()
