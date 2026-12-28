import { readFileSync } from 'node:fs'

export function notices() {
  const entries = []
  for (const [dir, pkg] of Object.entries(JSON.parse(readFileSync('package-lock.json', 'utf8')).packages)) {
    if (!dir || pkg.dev) continue
    const license = readFileSync(dir + '/LICENSE', 'utf8')
    entries.push(dir.replace('node_modules/', '') + ' ' + pkg.version + '\n' + license)
  }
  return entries.join('\n\n')
}
