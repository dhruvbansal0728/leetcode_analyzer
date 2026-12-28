import { defineConfig } from 'vite'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadBounds } from './scripts/bounds.ts'

// Compile a read-only index into the panel. No runtime SQL, WASM or fetch.
const database = fileURLToPath(new URL('./data/practice.sqlite', import.meta.url))
const moduleName = 'virtual:practice-db'

export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'web' ? false : 'public',
  plugins: [
    {
      name: 'practice-db',
      resolveId(id) {
        if (id === moduleName) return '\0' + id
      },
      load(id) {
        if (id !== '\0' + moduleName) return
        this.addWatchFile(database)
        const db = new DatabaseSync(database, { readOnly: true })
        try {
          const path = process.env.TLESCOPE_BOUNDS && resolve(process.env.TLESCOPE_BOUNDS)
          if (path) this.addWatchFile(path)
          const source = loadBounds(db, path ? readFileSync(path, 'utf8') : undefined)
          const supplied = Object.fromEntries(
            db
              .prepare('SELECT * FROM supplied')
              .all()
              .map(({ slug, n, m }) => [String(slug), [n, m]]),
          )
          const rows = db
            .prepare(
              "SELECT slug,id,category,methods,time,space,n,m FROM problems LEFT JOIN bounds USING(slug) WHERE category NOT IN ('JS','SQL','PD','Shell Script') ORDER BY id",
            )
            .all()
          const index = Object.fromEntries(
            rows.map(({ slug, id, category, methods, time, space, n, m }) => [
              String(slug),
              [id, category, methods, time, space, n, m],
            ]),
          )
          const encode = (value: unknown) => 'JSON.parse(' + JSON.stringify(JSON.stringify(value)) + ')'
          return (
            'export const source=' +
            JSON.stringify(source) +
            ';export const supplied=' +
            encode(supplied) +
            ';export default ' +
            encode(index)
          )
        } finally {
          db.close()
        }
      },
    },
  ],
  build: {
    target: 'chrome116',
    rolldownOptions: {
      input: mode === 'web' ? 'web.html' : { panel: 'index.html', background: 'src/background.ts' },
      output: {
        entryFileNames: mode === 'web' ? 'assets/[name]-[hash].js' : '[name].js',
        codeSplitting: {
          groups: [
            { name: 'practice-db', test: /virtual:practice-db/ },
            { name: 'editor', test: /node_modules[\\/](@codemirror|@lezer)[\\/]/ },
          ],
        },
      },
    },
  },
  worker: { format: 'es' },
}))
