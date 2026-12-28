import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, readdirSync, copyFileSync, renameSync } from 'node:fs'
import { notices } from './notices.mjs'

const dir = 'build/web/'
assert(!process.env.TLESCOPE_BOUNDS, 'Do not publish a private size import.')
const files = readdirSync(dir, { recursive: true }).map((name) => name.replaceAll('\\', '/'))
for (const file of files) {
  assert(/^(web\.html|assets|assets\/[\w-]+\.(js|css|png))$/.test(file), file)
  if (file.endsWith('.js')) {
    assert.doesNotMatch(
      readFileSync(dir + file, 'utf8'),
      /chrome\.(?:runtime|storage|scripting)|executeScript\(|description_content|\.getEditors\(|\.getModels\(/,
    )
  }
}
assert(files.some((file) => file.startsWith('assets/worker-')))
renameSync(dir + 'web.html', dir + 'index.html')
copyFileSync('public/LeetCode-Solutions-LICENSE.txt', dir + 'LeetCode-Solutions-LICENSE.txt')
writeFileSync(dir + 'THIRD-PARTY-NOTICES.txt', notices())
writeFileSync(dir + '.nojekyll', '')
