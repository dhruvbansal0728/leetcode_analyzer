// Shared between the isolated content script and the panel. Chrome serializes this function.
export function readDescription(slug: string) {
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
  // Only use the rendered question pane. Preserve mathematical superscripts.
  const selectors =
    '[data-track-load="description_content"],[data-cy="question-content"],[data-testid="problem-description"],#problem-description,.question-content,.elfjS'
  const root = [...document.querySelectorAll(selectors)].find(
    (node) =>
      node.getClientRects().length &&
      getComputedStyle(node).visibility === 'visible' &&
      !node.closest('[aria-hidden="true"]'),
  )
  if (!root) return ''
  let text = ''
  function append(node: Node) {
    if (text.length > 32000) return
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent?.slice(0, 7500) ?? ''
      return
    }
    if (
      !(node instanceof Element) ||
      node.matches('script,style,button,textarea,pre,svg,[hidden],[aria-hidden=true],.monaco-editor')
    )
      return
    if (node.matches('.katex')) {
      const tex = node.querySelector('annotation[encoding="application/x-tex"]')?.textContent
      if (tex) {
        text += tex
          .replace(/\\leq?\b/g, '<=')
          .replace(/\\(?:times|cdot)\b/g, '*')
          .replace(/[{}]/g, '')
        return
      }
    }
    const block = node.matches('p,li,h2,h3,h4,div,br')
    if (block) text += '\n'
    if (node.tagName === 'SUP') text += '^'
    for (const child of node.childNodes) append(child)
    if (block) text += '\n'
  }
  append(root)
  const [before, after = ''] = text.split(/^\s*constraints?\s*(?:[:：]|$)/im, 2)
  const prompt = before.split(/\bexample\s*\d*\s*:/i)[0].slice(0, 2400)
  const constraints = after.split(/\b(?:follow[- ]?up|hint|related topics)\s*:/i)[0].slice(0, 5000)
  return prompt + '\nConstraints:\n' + constraints
}
