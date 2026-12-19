import { identify, nextContext, type Context, type Mode } from './context'

const contexts = new Map<number, Context>()
const panels = new Map<chrome.runtime.Port, number>()

function update(windowId: number, tabId: number, mode: Mode) {
  const context = nextContext(contexts.get(windowId), tabId, mode)
  contexts.set(windowId, context)
  for (const [port, id] of panels) if (id === windowId) port.postMessage(context)
}

chrome.action.onClicked.addListener((tab) => {
  if (tab.id == null) return
  update(tab.windowId, tab.id, identify(tab.url))
  void chrome.sidePanel.open({ windowId: tab.windowId })
})

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'panel') return
  port.onDisconnect.addListener(() => panels.delete(port))
  port.onMessage.addListener(async ({ windowId }: { windowId: number }) => {
    if (windowId == null) return
    panels.set(port, windowId)
    const before = contexts.get(windowId)
    const [tab] = await chrome.tabs.query({ active: true, windowId })
    if (!panels.has(port) || before !== contexts.get(windowId)) return
    if (before && before.tabId === tab?.id) port.postMessage(before)
    else update(windowId, tab?.id ?? -1, 'inactive')
  })
})

chrome.tabs.onActivated.addListener(({ tabId, windowId }) => {
  if (contexts.has(windowId)) update(windowId, tabId, 'inactive')
})
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  const current = contexts.get(tab.windowId)
  if (current?.tabId !== tabId || current.mode === 'inactive') return
  if (change.status === 'loading' || change.url) {
    update(tab.windowId, tabId, identify(change.url ?? tab.url))
  }
})
chrome.tabs.onRemoved.addListener((id) => {
  for (const [windowId, ctx] of contexts) if (ctx.tabId === id) update(windowId, -1, 'inactive')
})
chrome.windows.onRemoved.addListener((id) => contexts.delete(id))
