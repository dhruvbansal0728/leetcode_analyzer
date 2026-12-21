import assert from 'node:assert/strict'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { relative, join } from 'node:path'
import { zipSync, unzipSync } from 'fflate'

const root = 'build/store/'
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
const manifest = json('public/manifest.json')
assert.equal(manifest.version, json('package.json').version)
assert(!process.env.TLESCOPE_BOUNDS, 'Clear TLESCOPE_BOUNDS before packaging a public release.')
delete manifest.content_scripts
manifest.permissions = ['activeTab', 'sidePanel']
manifest.description =
  'Analyze C++17 practice code, estimate timeout risk and compare algorithms in a local side panel. Paste code and input limits.'
writeFileSync(root + 'manifest.json', JSON.stringify(manifest, null, 2) + '\n')
const notices = []
for (const [dir, pkg] of Object.entries(json('package-lock.json').packages)) {
  if (!dir || pkg.dev) continue
  const license = readFileSync(dir + '/LICENSE', 'utf8')
  notices.push(dir.replace('node_modules/', '') + ' ' + pkg.version + '\n' + license)
}
writeFileSync(root + 'THIRD-PARTY-NOTICES.txt', notices.join('\n\n'))
writeFileSync(root + 'PRIVACY.txt', readFileSync('PRIVACY.md'))

const files = {}
for (const path of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!path.isFile()) continue
  const name = relative(root, join(path.parentPath, path.name)).replaceAll('\\', '/')
  assert(
    /^(?:assets\/[\w-]+\.(js|css)|background\.js|panel\.js|index\.html|manifest\.json|icon-\d+\.png|LeetCode-Solutions-LICENSE\.txt|THIRD-PARTY-NOTICES\.txt|PRIVACY\.txt)$/.test(
      name,
    ),
    name,
  )
  const bytes = readFileSync(root + name)
  if (name.endsWith('.js'))
    assert.doesNotMatch(
      bytes.toString(),
      /chrome\.(?:scripting|storage)|executeScript\(|description_content|\.getEditors\(|\.getModels\(|\beval\(|new Function\(/,
      'Unexpected executable capability in ' + name,
    )
  files[name] = bytes
}
for (const name of [
  manifest.background.service_worker,
  manifest.side_panel.default_path,
  ...Object.values(manifest.icons),
  'manifest.json',
  'panel.js',
  'LeetCode-Solutions-LICENSE.txt',
])
  assert(files[name], name)
assert(Object.keys(files).some((name) => name.startsWith('assets/worker-')))
const zip = zipSync(files, { level: 9, mtime: new Date(2020, 0, 1) })
const unpacked = unzipSync(zip)
for (const [name, bytes] of Object.entries(files)) assert(bytes.equals(unpacked[name]), name)
mkdirSync('release', { recursive: true })
const file = 'release/TLEscope-' + manifest.version + '.zip'
writeFileSync(file, zip)
console.log(file, zip.length, 'bytes, SHA-256', createHash('sha256').update(zip).digest('hex'))
