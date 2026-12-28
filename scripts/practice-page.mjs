import assert from 'node:assert/strict'
import path from 'node:path'

// Register last so the local Monaco assets take precedence over the catch-all fixture.
export function serveMonaco(context) {
  const vs = path.resolve('node_modules/monaco-editor/min/vs')
  return context.route('https://leetcode.com/vs/**', (route) => {
    const file = path.resolve(vs, new URL(route.request().url()).pathname.slice(4))
    assert.ok(file.startsWith(vs + path.sep))
    return route.fulfill({ path: file })
  })
}

export function practicePage(source, description = '') {
  // The solution extends beyond Monaco's virtualized viewport. The first model is unrelated.
  const code = 'class Solution {\npublic:\n' + '// offscreen\n'.repeat(45) + source + '\n};'
  return `<!doctype html><meta charset="utf-8"><title>Offline fixture</title>
    <section data-track-load="description_content">${description}</section>
    <aside>Constraints: 1 &lt;= n &lt;= 999999999</aside>
    <div id="solution" style="width:600px;height:180px"></div>
    <script src="/vs/loader.js"></script>
    <script>
      require.config({ paths: { vs: '/vs' } });
      require(['vs/editor/editor.main'], () => {
        monaco.editor.createModel('int unrelated = 42;', 'cpp');
        window.solutionEditor = monaco.editor.create(document.getElementById('solution'), {
          value: ${JSON.stringify(code)}, language: 'cpp', minimap: {enabled:false}
        });
      });
    </script>`
}
