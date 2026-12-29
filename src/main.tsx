import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChevronDown,
  CodeXml,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Moon,
  Radio,
  PencilLine,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
} from 'lucide-react'
import { catalog, entryFor, type Request, type Result } from './analysis'
import type { Context, Slug } from './context'
import { defaults, validate, type Fields } from './inputs'
import { Editor } from './Editor'
import { Results, StrategyCard } from './Report'
import { parseConstraints, sizeConflict } from './constraints'
import { strategyFor } from './strategies'
import { lookup, decodeSizes, encodeSizes, resolveSizes, storageKey } from './database'
import { autoKey, type Sizes } from './sizes'
import { useLeetCode } from './leetcode'
import { HighlightedLimits } from './HighlightedLimits'
import { WebPractice } from './WebPractice'
import './style.css'

const webBuild = import.meta.env.MODE === 'web'
const edgeBuild = import.meta.env.MODE === 'edge'
const manualOnly = webBuild || import.meta.env.MODE === 'store'
const storeBuild = manualOnly || edgeBuild
const useSource = manualOnly ? () => ({ statement: '', code: undefined, message: '' }) : useLeetCode
const editorPreference = 'tlescope.connectEditor'

function useEditorSync(tabId?: number) {
  const [live, setLive] = useState(() => {
    if (tabId === undefined || manualOnly) return false
    if (!edgeBuild) return true
    try {
      return localStorage.getItem(editorPreference) === 'on'
    } catch {
      return false
    }
  })
  const [saveFailed, setSaveFailed] = useState(false)
  useEffect(() => {
    if (!edgeBuild || tabId === undefined) return
    // A switch to Manual also stops readers in other Edge windows.
    function changed(event: StorageEvent) {
      if (event.key === null || (event.key === editorPreference && event.newValue !== 'on')) setLive(false)
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [tabId])
  function sync(enabled: boolean) {
    setLive(enabled)
    if (!edgeBuild) return
    try {
      if (enabled) localStorage.setItem(editorPreference, 'on')
      else localStorage.removeItem(editorPreference)
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }
  return { live, sync, saveFailed }
}

function useContextLink() {
  const [context, set] = useState<Context>({ tabId: -1, mode: 'inactive', revision: 0 })
  useEffect(() => {
    if (webBuild || !globalThis.chrome?.runtime?.id) {
      set({ tabId: -1, mode: 'standalone', revision: 1 })
      return
    }
    let closed = false
    let port: chrome.runtime.Port | undefined
    function connect() {
      if (closed) return
      port = chrome.runtime.connect({ name: 'panel' })
      port.onMessage.addListener(set)
      port.onDisconnect.addListener(() => {
        port = undefined
        set({ tabId: -1, mode: 'inactive', revision: 0 })
        if (!closed) window.setTimeout(connect, 250)
      })
      void chrome.windows.getCurrent().then((win) => {
        if (!closed) port?.postMessage({ windowId: win.id })
      })
    }
    connect()
    // Keep the in-memory tab context alive only while the panel is open.
    const timer = window.setInterval(() => port?.postMessage({ ping: true }), 20000)
    return () => {
      closed = true
      window.clearInterval(timer)
      port?.disconnect()
    }
  }, [])
  return context
}

type Pending = Omit<Request, 'settings'> & { settings?: Request['settings'] }
// A loaded website must keep working offline across exercise changes.
let webWorker: Worker | undefined
let jobId = 0
function useReport(request?: Pending) {
  const [response, set] = useState<{ request: Pending; result: Result }>()
  const worker = useRef<Worker>(null)
  useEffect(() => {
    const instance = webWorker ?? new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    if (webBuild) webWorker = instance
    worker.current = instance
    return () => {
      if (!webBuild) instance.terminate()
    }
  }, [])
  useEffect(() => {
    if (!request) return
    const id = ++jobId
    const instance = worker.current!
    instance.onmessage = ({ data }: MessageEvent<Result>) => {
      if (data.id === id) set({ request, result: data })
    }
    instance.onerror = () =>
      set({
        request,
        result: {
          id,
          error: webBuild
            ? 'Analysis worker failed. Reload the page.'
            : 'Analysis worker failed. Reopen the panel.',
        },
      })
    const timer = window.setTimeout(() => instance.postMessage({ ...request, id }), 150)
    return () => {
      window.clearTimeout(timer)
      instance.onmessage = null
      instance.onerror = null
    }
  }, [request])
  return response?.request === request ? response?.result : undefined
}

const labels = {
  n: 'Maximum n',
  m: 'Maximum m (optional)',
  cases: 'Cases',
  seconds: 'Budget (s)',
  rate: 'Rate (million units/s)',
}
function Workspace({ slug, tabId }: { slug: Slug; tabId?: number }) {
  const problem = entryFor(slug)
  const { live, sync, saveFailed } = useEditorSync(tabId)
  const [draft, edit] = useState<string | undefined>(tabId === undefined ? problem?.example : undefined)
  const source = useSource(live ? tabId : undefined, slug)
  const code = (live ? source.code : draft) ?? ''
  const [large, expand] = useState(false)
  const [pasted, paste] = useState('')
  const page = useMemo(() => {
    if (!storeBuild) return parseConstraints(source.statement)
    return parseConstraints(/^\s*constraints?\s*[:：]/im.test(pasted) ? pasted : 'Constraints:\n' + pasted)
  }, [source.statement, pasted])
  const [overrides, set] = useState<Partial<Fields>>({})
  const [manual, setManual] = useState(() => {
    if (tabId === undefined) return
    try {
      return decodeSizes(localStorage.getItem(storageKey(slug)))
    } catch {
      return undefined
    }
  })
  const [storageError, setStorageError] = useState(false)
  const [automatic, setAutomatic] = useState<Sizes | false | undefined>(() => {
    if (!edgeBuild || tabId === undefined) return
    try {
      return decodeSizes(localStorage.getItem(autoKey(slug)))
    } catch {
      return undefined
    }
  })
  const saved = manual ?? (automatic || undefined)
  useEffect(() => {
    if (storeBuild || tabId === undefined) return
    const key = autoKey(slug)
    let initial = true
    const apply = (value: unknown) =>
      setAutomatic(value === false ? false : decodeSizes(typeof value === 'string' ? value : null))
    function changed(changes: Record<string, chrome.storage.StorageChange>) {
      if (!changes[key]) return
      initial = false
      apply(changes[key].newValue)
    }
    chrome.storage.local.onChanged.addListener(changed)
    void chrome.storage.local
      .get(key)
      .then((data) => {
        if (initial) apply(data[key])
      })
      .catch(() => {
        if (initial) setStorageError(true)
      })
    return () => {
      initial = false
      chrome.storage.local.onChanged.removeListener(changed)
    }
  }, [slug, tabId])
  const sizes = useMemo(() => {
    // A failed paste must not silently reuse a previous problem size for a new estimate.
    if (storeBuild && pasted.trim() && !page.n?.max) {
      return {
        n: undefined,
        m: page.m?.max,
        combined: page.combined,
        origin: 'Pasted limits',
        changed: false,
      }
    }
    return resolveSizes(slug, page, saved, tabId === undefined)
  }, [slug, page, saved, tabId, pasted])
  const fields = useMemo(
    () => ({
      ...defaults,
      n: sizes.n?.toLocaleString('en-US') ?? '',
      m: sizes.m?.toLocaleString('en-US') ?? '',
      seconds: page.seconds?.toString() ?? defaults.seconds,
      ...overrides,
    }),
    [page, sizes, overrides],
  )
  const provenance = (key: keyof Fields) => {
    if (key in overrides) return 'User entry'
    if (key === 'n' || key === 'm') {
      if (!sizes[key]) return 'Unknown'
      return storeBuild && sizes.origin === 'LeetCode' ? 'Pasted limits' : sizes.origin
    }
    if (key === 'seconds' && page.seconds) return storeBuild ? 'Pasted limit' : 'LeetCode'
    return 'Default'
  }
  const scenario = !page.seconds || 'seconds' in overrides
  const [guarantee, confirm] = useState(true)
  const { settings: validated, errors } = useMemo(() => validate(fields), [fields])
  const conflict = validated && sizeConflict({ ...page, combined: sizes.combined }, validated.n, validated.m)
  const settings = conflict ? undefined : validated
  async function storeSizes(action: 'manual' | 'forget' | 'resume') {
    try {
      if (!storeBuild && action === 'resume') {
        await chrome.storage.local.remove(autoKey(slug))
      } else if (action === 'forget') {
        if (!storeBuild) await chrome.storage.local.set({ [autoKey(slug)]: false })
        if (edgeBuild) {
          localStorage.removeItem(autoKey(slug))
          setAutomatic(undefined)
        }
        localStorage.removeItem(storageKey(slug))
        setManual(undefined)
      } else if (settings) {
        const value = encodeSizes({ n: settings.n, m: settings.m, combined: sizes.combined })
        localStorage.setItem(storageKey(slug), value)
        setManual(decodeSizes(value))
      }
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }
  const request = useMemo(
    () =>
      code
        ? {
            code,
            settings,
            slug,
            facts: problem && { ...problem.facts, guaranteed: guarantee ? true : null },
          }
        : undefined,
    [settings, code, slug, problem, guarantee, live],
  )
  const result = useReport(request)
  const strategy = strategyFor(slug, page, settings, guarantee)
  const inputs = (
    <>
      <details className="facts">
        <summary>
          {edgeBuild && tabId !== undefined
            ? 'Problem constraints'
            : storeBuild && (tabId !== undefined || webBuild)
              ? 'Paste constraints'
              : page.rows.length
                ? 'LeetCode constraints'
                : problem
                  ? 'Catalog facts'
                  : 'Problem constraints'}
          <ChevronDown size={14} />
        </summary>
        {storeBuild && (tabId !== undefined || webBuild) && (
          <textarea
            aria-label="Problem constraints"
            maxLength={5000}
            rows={3}
            placeholder="1 ≤ nums.length ≤ 10^5"
            value={pasted}
            onChange={(e) => {
              paste(e.target.value)
              set(({ n, m, ...rest }) => rest)
            }}
          />
        )}
        {storeBuild && pasted.trim() && !page.n?.max && (
          <p role="status">Maximum n unclear. Check the size fields below.</p>
        )}
        {page.rows.length ? (
          <>
            {!storeBuild && (
              <ul>
                {page.rows.map((row, index) => (
                  <li key={index}>{row}</li>
                ))}
              </ul>
            )}
            <p>
              {page.n && 'n = ' + page.n.name}
              {page.m && ' · m = ' + page.m.name}
            </p>
          </>
        ) : (
          !problem && (
            <p>
              {storeBuild
                ? 'Paste size limits here or enter n and m below.'
                : 'Open the problem description to read its constraints, or confirm the sizes below.'}
            </p>
          )
        )}
        {problem && (
          <p>
            {guarantee
              ? problem.description
              : 'Find a strict majority if one exists, otherwise return no value.'}{' '}
            Mutation permission is unspecified. {slug === 'majority-element' && 'Ordering is unspecified.'}
          </p>
        )}
        {slug === 'majority-element' && (
          <label>
            <input type="checkbox" checked={guarantee} onChange={(e) => confirm(e.target.checked)} /> Majority
            guaranteed · {guarantee ? 'Catalog' : 'User entry'}
          </label>
        )}
      </details>
      {!manualOnly && tabId !== undefined && (
        <div className="source-mode" role="group" aria-label="Code source">
          <button aria-pressed={live} onClick={() => sync(true)}>
            <Radio size={15} /> {edgeBuild ? (live ? 'Live editor' : 'Connect editor') : 'LeetCode'}
          </button>
          <button
            aria-pressed={!live}
            onClick={() => {
              if (live && draft === undefined) edit(code)
              sync(false)
            }}
          >
            <PencilLine size={14} /> Manual
          </button>
        </div>
      )}
      {edgeBuild && tabId !== undefined && !live && (
        <p className="sync-info">
          Connect once to read your C++ edits locally whenever you open TLEscope on a LeetCode practice
          problem. Select Manual to disconnect.
        </p>
      )}
      {saveFailed && <p role="alert">Could not save the editor preference. Check browser storage.</p>}
      {edgeBuild && live && tabId !== undefined && (
        <HighlightedLimits
          tabId={tabId}
          slug={slug}
          saved={saved}
          edited={!!pasted.trim() || 'n' in overrides || 'm' in overrides}
          onSave={setAutomatic}
        />
      )}
      {live && !code ? (
        <p className="notice" role="status">
          {source.message}
        </p>
      ) : (
        <section className={'source' + (large ? ' expanded' : '') + (live ? ' linked' : '')}>
          <div className="toolbar">
            <CodeXml size={17} />
            <strong>C++17</strong>
            {live ? (
              <span className="live">Live · Read only</span>
            ) : (
              <>
                <span>
                  {!code
                    ? 'Paste your solution'
                    : code === problem?.example
                      ? 'Catalog example'
                      : 'User entry'}
                </span>
                {problem && (
                  <button
                    title="Restore example"
                    aria-label="Restore example"
                    onClick={() => edit(problem.example)}
                  >
                    <RotateCcw />
                  </button>
                )}
                <button title="Clear draft" aria-label="Clear draft" onClick={() => edit('')}>
                  <Trash2 />
                </button>
              </>
            )}
            <button
              title={large ? 'Shrink editor' : 'Expand editor'}
              aria-label={large ? 'Shrink editor' : 'Expand editor'}
              onClick={() => expand(!large)}
            >
              {large ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
          <Editor
            key={live ? 'live' : 'draft'}
            code={code}
            label={live ? 'LeetCode C++ source' : undefined}
            onEdit={live ? undefined : edit}
          />
        </section>
      )}
      <details className="settings" open={webBuild || undefined}>
        <summary>
          <SlidersHorizontal size={16} />
          <span>
            {settings ? (
              <>
                n = {fields.n}
                {provenance('n') === 'Saved locally' && ' (saved)'}
                {fields.m && ' · m = ' + fields.m} · {fields.cases} case{settings.cases !== 1 && 's'} ·{' '}
                {settings.seconds && settings.rate
                  ? fields.seconds + (scenario ? 's scenario' : 's limit')
                  : 'Work only'}
              </>
            ) : !fields.n ? (
              'Maximum n unknown · Enter constraints'
            ) : (
              'Review invalid inputs'
            )}
          </span>
          <ChevronDown size={16} />
        </summary>
        <div className="fields">
          {(Object.keys(labels) as (keyof Fields)[]).map((key) => (
            <label key={key}>
              {labels[key]}
              <input
                value={fields[key]}
                aria-label={labels[key]}
                maxLength={48}
                aria-invalid={!!errors[key]}
                placeholder="Optional"
                onChange={(e) => {
                  set({ ...overrides, [key]: e.target.value })
                }}
              />
              <small>
                {provenance(key)}
                {key === 'seconds' && scenario && ' · Scenario'}
              </small>
              {errors[key] && <span className="error">{errors[key]}</span>}
            </label>
          ))}
        </div>
        {Object.keys(overrides).length > 0 && (
          <button className="reset" onClick={() => set({})}>
            {storeBuild ? 'Reset input fields' : 'Reset to detected values'}
          </button>
        )}
        {tabId !== undefined && (
          <div className="saved-sizes">
            <p>
              {saved
                ? (manual ? 'Saved manually' : 'Auto-saved locally') +
                  ' · n = ' +
                  saved.n.toLocaleString('en-US') +
                  (saved.m ? ' · m = ' + saved.m.toLocaleString('en-US') : '') +
                  (saved.combined
                    ? ' · n ' + saved.combined.op + ' m ≤ ' + saved.combined.max.toLocaleString('en-US')
                    : '')
                : storeBuild
                  ? 'Save only the numeric sizes for this problem on this device.'
                  : automatic === false
                    ? 'Auto-save paused for this problem.'
                    : 'Detected sizes save automatically on this device. Code stays in memory.'}
            </p>
            {settings &&
              (storeBuild || manual || 'n' in overrides || 'm' in overrides || (!page.n?.max && !saved)) &&
              (!sizes.combined || settings.m) &&
              (!page.warning || sizes.combined) && (
                <button className="save" onClick={() => storeSizes('manual')}>
                  {storeBuild
                    ? saved
                      ? 'Update sizes'
                      : 'Save sizes'
                    : manual
                      ? 'Update manual sizes'
                      : 'Save manual sizes'}
                </button>
              )}
            {(saved || (!storeBuild && automatic !== false)) && (
              <button className="forget" onClick={() => storeSizes('forget')}>
                {storeBuild
                  ? 'Forget saved sizes'
                  : saved
                    ? 'Forget saved sizes and pause'
                    : 'Pause auto-save'}
              </button>
            )}
            {!storeBuild && automatic === false && (
              <button className="resume" onClick={() => storeSizes('resume')}>
                Resume auto-save
              </button>
            )}
            {storageError && <p role="alert">Could not update local sizes. Check browser storage.</p>}
          </div>
        )}
        <p>
          All cases use the maximum sizes and share one budget. Leave seconds or rate blank for work only.
        </p>
      </details>
      {sizes.changed && (
        <p className="notice">
          {storeBuild
            ? 'Pasted limits override your saved sizes for this session.'
            : 'Page sizes differ from your saved sizes. Page values take priority unless you edit them.'}
        </p>
      )}
      {page.warning && <p className="notice">{page.warning}</p>}
    </>
  )
  return (
    <>
      {webBuild ? <div className="inputs">{inputs}</div> : inputs}
      <div aria-live="polite">
        {webBuild && !code && (
          <div className="card waiting">
            <CodeXml size={26} />
            <h2>Ready for your C++17 code</h2>
            <p>
              Paste a function in the editor to see time and space complexity. Add the maximum input size to
              estimate timeout risk.
            </p>
          </div>
        )}
        {result?.report ? (
          <Results report={result.report} slug={slug} strategy={strategy} settings={settings} />
        ) : (
          <>
            {result?.symbolic && (
              <div className="card">
                <h2>{result.symbolic.method}</h2>
                <p>
                  Time {result.symbolic.time}
                  {result.symbolic.expected && ' expected'} · Extra space {result.symbolic.space}
                </p>
              </div>
            )}
            {request && (
              <p className="notice">
                {conflict
                  ? 'Reduce n or m to satisfy the combined size limit before estimating risk.'
                  : !settings && fields.n
                    ? 'Check the highlighted inputs.'
                    : (result?.error ?? 'Analyzing locally…')}
              </p>
            )}
            {(live || !problem || !!code) && <StrategyCard strategy={strategy} settings={settings} />}
          </>
        )}
      </div>
    </>
  )
}
function Practice({ mode, tabId }: Context) {
  const activeId = lookup(mode)?.id
  const [slug, select] = useState<Slug>(mode === 'standalone' ? 'two-sum' : mode)
  if (mode === 'inactive' || mode === 'blocked')
    return (
      <section className="empty">
        <LockKeyhole size={30} />
        {mode === 'blocked' ? (
          <>
            <h2>Practice only</h2>
            <p>Assistance is off on contests, interviews and assessments.</p>
          </>
        ) : (
          <>
            <h2>Start a practice session</h2>
            <p>
              Click the TLEscope toolbar icon on a practice problem or a regular web page to use the local
              examples.
            </p>
          </>
        )}
      </section>
    )
  return (
    <>
      <div className="eyebrow">
        {mode === 'standalone' || mode !== slug ? 'Standalone practice' : 'LeetCode practice'}
      </div>
      <div className="selector">
        <select aria-label="Practice problem" value={slug} onChange={(e) => select(e.target.value as Slug)}>
          {mode !== 'standalone' && !entryFor(mode) && (
            <option value={mode}>
              {activeId && activeId + '. '}
              {mode
                .split('-')
                .map((w) => w[0].toUpperCase() + w.slice(1))
                .join(' ')}
            </option>
          )}
          {Object.entries(catalog).map(([id, entry]) => (
            <option value={id} key={id}>
              {entry.id}. {entry.name}
            </option>
          ))}
        </select>
        <ChevronDown size={20} />
      </div>
      <Workspace key={slug} slug={slug} tabId={mode === slug ? tabId : undefined} />
    </>
  )
}
function App() {
  const context = useContextLink()
  const [dark, toggle] = useState(matchMedia('(prefers-color-scheme: dark)').matches)
  return (
    <div className={'app' + (dark ? ' dark' : '') + (webBuild ? ' web' : '')}>
      <header>
        <div>
          <span className="logo" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <strong>TLEscope</strong>
          <span className="local">
            <ShieldCheck size={15} />
            {webBuild ? 'Analyzed locally' : 'Local only'}
          </span>
          <button title="Switch theme" aria-label="Switch theme" onClick={() => toggle(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          {webBuild && (
            <a
              className="download"
              href="https://microsoftedge.microsoft.com/addons/detail/tlescope/kfgdhpmhpfcnaodggipfpjjbinibpbhj"
              target="_blank"
              rel="noreferrer"
            >
              Install on Edge ↗
            </a>
          )}
        </div>
      </header>
      <main>
        {webBuild ? (
          <WebPractice workspace={(slug) => <Workspace key={slug} slug={slug} />} />
        ) : (
          <Practice key={context.tabId + '-' + context.revision} {...context} />
        )}
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
