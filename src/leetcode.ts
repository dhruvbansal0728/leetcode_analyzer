import { useEffect, useState } from 'react'
import type { editor } from 'monaco-editor'
import { readDescription } from './description'
import { identify, type Slug } from './context'

const messages = {
  waiting: 'Waiting for the LeetCode editor. Open Code or switch to manual input.',
  language: 'Select C++ in the LeetCode editor to start analysis.',
  ambiguous: 'More than one editor is visible. Focus your solution in LeetCode.',
  empty: 'Start writing C++ in LeetCode to see your analysis.',
  large: 'This solution exceeds 30,000 characters. Use manual input for a smaller snippet.',
  unavailable: 'Could not connect. Click TLEscope again on the practice page or use manual input.',
}
type Snapshot = ({ state: 'ready'; code: string } | { state: keyof typeof messages }) & { statement?: string }

// Chrome serializes this function into the main frame. Keep it self-contained.
// Use only public Monaco methods. Rendered lines can be an incomplete viewport.
export function readEditor(slug: Slug): Snapshot {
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
    return { state: 'unavailable' }

  function readModel(): Snapshot {
    const api = (window as Window & { monaco?: { editor: typeof editor } }).monaco?.editor
    if (!api) return { state: 'waiting' }
    const visible = (node: Element | null) =>
      node?.isConnected &&
      node.getClientRects().length > 0 &&
      getComputedStyle(node).visibility === 'visible' &&
      !node.closest('.monaco-diff-editor, [aria-hidden="true"]')
    let model: editor.ITextModel | null
    if (api.getEditors) {
      const editors = api.getEditors().filter((instance) => {
        const options = instance.getRawOptions()
        return !options.readOnly && !options.inDiffEditor && visible(instance.getDomNode())
      })
      if (!editors.length) return { state: 'waiting' }
      const candidates = editors.length === 1 ? editors : editors.filter((e) => e.hasTextFocus())
      if (candidates.length !== 1) return { state: 'ambiguous' }
      model = candidates[0].getModel()
    } else {
      // Older Monaco builds expose models only. Never guess between attached buffers.
      const nodes = [...document.querySelectorAll('.monaco-editor:not(.readonly)')].filter(visible)
      const models = api.getModels().filter((m) => m.isAttachedToEditor())
      if (!nodes.length || !models.length) return { state: 'waiting' }
      if (nodes.length !== 1 || models.length !== 1) return { state: 'ambiguous' }
      model = models[0]
      const uri = nodes[0].getAttribute('data-uri')
      if (uri && uri !== model.uri.toString()) return { state: 'waiting' }
    }
    if (!model || model.isDisposed()) return { state: 'waiting' }
    if (!['cpp', 'c++'].includes(model.getLanguageId().toLowerCase())) return { state: 'language' }
    if (model.getValueLength() > 30000) return { state: 'large' }
    const code = model.getValue()
    return code.trim() ? { state: 'ready', code } : { state: 'empty' }
  }
  return readModel()
}

async function snapshot(tabId: number, slug: Slug): Promise<Snapshot> {
  try {
    const tab = await chrome.tabs.get(tabId)
    if (!tab.active || identify(tab.url) !== slug) return { state: 'unavailable' }
    const [[injection], descriptions] = await Promise.all([
      chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: readEditor, args: [slug] }),
      // Only the local developer edition reads the problem description.
      import.meta.env.MODE === 'edge'
        ? undefined
        : chrome.scripting.executeScript({
            target: { tabId },
            world: 'ISOLATED',
            func: readDescription,
            args: [slug],
          }),
    ])
    if (!injection?.result || (descriptions && injection.documentId !== descriptions[0]?.documentId))
      return { state: 'unavailable' }
    const statement = descriptions ? descriptions[0].result : ''
    if (typeof statement !== 'string' || statement.length > 7500) return { state: 'unavailable' }
    const result = { ...injection.result, statement }
    if (result?.state === 'ready') {
      if (typeof result.code === 'string' && result.code.length <= 30000) return result
    } else if (result && Object.hasOwn(messages, result.state)) return result
  } catch {
    // A navigation or revoked activeTab grant can interrupt a read.
  }
  return { state: 'unavailable' }
}

export function useLeetCode(tabId: number | undefined, slug: Slug) {
  const [data, set] = useState<Snapshot>({ state: 'waiting' })
  const [statement, setStatement] = useState('')
  useEffect(() => {
    if (tabId === undefined) return
    let stopped = false
    let timer: number
    async function poll(id: number) {
      if (!document.hidden) {
        const next = await snapshot(id, slug)
        if (stopped) return
        setStatement(next.statement ?? '')
        set((prev) =>
          prev.state === next.state &&
          (prev.state !== 'ready' || (next.state === 'ready' && next.code === prev.code))
            ? prev
            : next,
        )
      }
      timer = window.setTimeout(() => poll(id), 650)
    }
    void poll(tabId)
    return () => {
      stopped = true
      clearTimeout(timer)
      set({ state: 'waiting' })
    }
  }, [tabId, slug])
  return data.state === 'ready'
    ? { code: data.code, statement }
    : { message: messages[data.state], statement }
}
