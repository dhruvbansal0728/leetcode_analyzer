import { useEffect, useState } from 'react'
import { parseConstraints } from './constraints'
import { identify } from './context'
import { autoKey, decodeSizes, detectedSizes, encodeSizes, storageKey, type Sizes } from './sizes'

const preference = 'tlescope.highlightLimits'

// Edge serializes this function into the isolated world of the top frame.
// Inspect only the selected range. A plain text selection loses HTML exponents.
export function selectedLimits(slug: string): string {
  if (
    document.hidden ||
    !['https://leetcode.com', 'https://www.leetcode.com'].includes(location.origin) ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    /(?:^|-)(?:contests?|assessments?|interviews?|live|tests?|challenges?|mock|oa|screening|exams?|competitions?|hiring)(?:$|-)/.test(
      slug,
    ) ||
    ![slug, slug + '/', slug + '/description', slug + '/description/'].some(
      (suffix) => location.pathname === '/problems/' + suffix,
    )
  )
    return ''

  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return ''
  const range = selection.getRangeAt(0)
  const excluded =
    '.monaco-editor, [contenteditable], textarea, input, [role="textbox"], pre, [hidden], [aria-hidden="true"]'
  for (const node of [range.startContainer, range.endContainer]) {
    const parent = node instanceof Element ? node : node.parentElement
    if (!parent || parent.closest(excluded)) return ''
  }
  if (!range.getClientRects().length || selection.toString().length > 5000) return ''
  // Ignore a drag in progress or a selection cut off in the middle of a number.
  if (document.documentElement.matches(':active')) return ''
  const end = range.endContainer
  if (end instanceof Text) {
    if (/^[\d,^⁰¹²³⁴⁵⁶⁷⁸⁹]|^\.\d|^[eE][+-]?\d/.test(end.data.slice(range.endOffset))) return ''
    if (range.endOffset === end.length && end.nextSibling?.nodeName === 'SUP') return ''
  }
  const fragment = range.cloneContents()
  if (fragment.querySelector(excluded + ',script,style,svg,.katex')) return ''
  for (const sup of fragment.querySelectorAll('sup')) sup.prepend('^')
  for (const block of fragment.querySelectorAll('li,p,div,br')) block.after('\n')
  const text = fragment.textContent.trim()
  return text.length <= 5000 && /[<≤≥>=]|\bat most\b|\brange\s*\[/i.test(text) ? text : ''
}

export function highlightedSizes(text: string) {
  const lines = text.replace(/^\s*[•·-]\s+/gm, '').split(/^\s*(?:follow[- ]?up|hint)\s*:/im)[0]
  if (!lines || lines.length > 5000 || lines.split('\n').filter((line) => line.trim()).length > 50) return
  const block = /^\s*constraints?\s*[:：]/im.test(lines) ? lines : 'Constraints:\n' + lines
  return detectedSizes(parseConstraints(block))
}

type HighlightProps = {
  tabId: number
  slug: string
  saved?: Sizes
  edited: boolean
  onSave: (sizes: Sizes) => void
}

export function HighlightedLimits({ tabId, slug, saved, edited, onSave }: HighlightProps) {
  const [enabled, enable] = useState(() => {
    try {
      return localStorage.getItem(preference) === 'on'
    } catch {
      return false
    }
  })
  const [message, setMessage] = useState('')
  const [storageError, setStorageError] = useState(false)
  useEffect(() => {
    function changed(event: StorageEvent) {
      if (event.key === null || (event.key === preference && event.newValue !== 'on')) enable(false)
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [])

  useEffect(() => {
    if (!enabled || saved || edited) return
    let stopped = false
    let timer: number
    let previous: string | undefined
    let handled: string | undefined
    const poll = async () => {
      try {
        if (document.hidden) return
        const tab = await chrome.tabs.get(tabId)
        if (stopped || !tab.active || identify(tab.url) !== slug) return
        const [frame] = await chrome.scripting.executeScript({
          target: { tabId },
          world: 'ISOLATED',
          func: selectedLimits,
          args: [slug],
        })
        if (stopped || document.hidden || typeof frame?.result !== 'string') return
        const text = frame.result
        // Ignore an old selection on navigation, reconnect or Forget. Wait for a stable highlight.
        if (previous === undefined || !text) handled = text
        const stable = previous === text
        previous = text
        if (!stable || !text || text === handled) return
        handled = text
        const sizes = highlightedSizes(text)
        if (!sizes) {
          setMessage('No clear sizes found. Highlight all the constraint lines together.')
          return
        }
        const current = await chrome.tabs.get(tabId)
        if (stopped || document.hidden || !current.active || identify(current.url) !== slug) return
        try {
          // Another window may have saved sizes since this panel opened.
          const existing =
            decodeSizes(localStorage.getItem(storageKey(slug))) ?? decodeSizes(localStorage.getItem(autoKey(slug)))
          if (!existing) localStorage.setItem(autoKey(slug), encodeSizes(sizes))
          onSave(existing ?? sizes)
        } catch {
          setStorageError(true)
        }
      } catch {
        if (!stopped) setMessage('Reopen TLEscope on the practice tab to read a selection.')
      } finally {
        if (!stopped) timer = window.setTimeout(poll, 450)
      }
    }
    setMessage('')
    void poll()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [enabled, saved, edited, slug, tabId, onSave])

  function toggle(checked: boolean) {
    enable(checked)
    try {
      if (checked) localStorage.setItem(preference, 'on')
      else localStorage.removeItem(preference)
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  return (
    <div className="highlight-limits">
      <label>
        <input type="checkbox" checked={enabled} onChange={(event) => toggle(event.target.checked)} />
        Auto-save highlighted limits
      </label>
      {storageError && <p role="alert">Could not save locally. Check browser storage.</p>}
      {enabled && (
        <p role="status">
          {edited
            ? 'Selection paused while you use your own sizes.'
            : saved
              ? 'Using saved sizes. Forget them in settings to highlight again.'
              : message || 'Highlight the constraint lines on LeetCode. Only numeric limits are saved for this problem.'}
        </p>
      )}
    </div>
  )
}
