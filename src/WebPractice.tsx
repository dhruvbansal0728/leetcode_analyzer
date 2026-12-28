import { useRef, useState, type ReactNode } from 'react'
import { ChevronDown, FileCode2, Search, X } from 'lucide-react'
import rows from 'virtual:practice-db'
import { entryFor } from './analysis'
import { identify } from './context'

const examples = ['two-sum', 'majority-element']
const scratch = 'custom-code'

function title(slug: string) {
  if (slug === scratch) return 'Custom code'
  const id = Object.hasOwn(rows, slug) ? rows[slug][0] : undefined
  const label =
    entryFor(slug)?.name ??
    slug
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  return (id ? id + '. ' : '') + label
}

function matches(query: string) {
  const text = query.toLowerCase().trim()
  if (!text) return [...examples, scratch, 'binary-search', 'climbing-stairs', 'number-of-islands']
  if (text.startsWith('https://')) {
    const mode = identify(text)
    return ['blocked', 'inactive', 'standalone'].includes(mode) ? [] : [mode]
  }
  const slug = text.replace(/[\s_]+/g, '-')
  const keys = Object.keys(rows)
  if (/^\d+$/.test(slug)) return keys.filter((key) => rows[key][0] === Number(slug))
  const results = keys.filter((key) => key !== slug && key.includes(slug))
  if (Object.hasOwn(rows, slug) || slug === scratch) results.unshift(slug)
  return results.slice(0, 60)
}

export function WebPractice({ workspace }: { workspace: (slug: string) => ReactNode }) {
  const [slug, choose] = useState('two-sum')
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [query, search] = useState('')
  const list = matches(query)
  const open = () => {
    dialog.current?.showModal()
    field.current?.focus()
  }
  const pick = (value: string) => {
    choose(value)
    dialog.current?.close()
    search('')
  }
  return (
    <>
      <div className="problem-bar">
        <div>
          <div className="eyebrow">C++17 complexity analyzer</div>
          <h1>
            <button onClick={open} aria-label={'Choose problem, ' + title(slug)}>
              {title(slug)} <ChevronDown size={22} />
            </button>
          </h1>
        </div>
        <div className="actions">
          <button onClick={open}>
            <Search size={16} /> Find problem
          </button>
          {slug === scratch ? (
            <button onClick={() => pick('two-sum')}>
              <FileCode2 size={16} /> Try example
            </button>
          ) : (
            <button onClick={() => pick(scratch)}>
              <FileCode2 size={16} /> Custom code
            </button>
          )}
        </div>
      </div>
      <dialog ref={dialog} aria-label="Choose problem" onClose={() => search('')}>
        <div className="row">
          <h2>Choose a practice problem</h2>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </div>
        <input
          ref={field}
          type="search"
          aria-label="Search problems"
          value={query}
          autoComplete="off"
          placeholder="Name, number or LeetCode practice URL"
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && list.length) {
              e.preventDefault()
              pick(list[0])
            }
          }}
        />
        <p>Changing problems clears the current draft.</p>
        <div className="choices">
          {list.map((value) => (
            <button key={value} onClick={() => pick(value)}>
              {title(value)} {examples.includes(value) && <small>Guided example</small>}
            </button>
          ))}
          {!list.length && <p>No match. Try another name or use Custom code for your own exercise.</p>}
        </div>
      </dialog>
      <div className="desk">{workspace(slug)}</div>
      <div className="site-info">
        <span>Code stays in this tab. Use only for permitted practice.</span>
        <a
          href="https://github.com/dhruvbansal0728/leetcode_analyzer/releases/latest"
          target="_blank"
          rel="noreferrer"
        >
          Extension ZIP
        </a>
        <a
          href="https://github.com/dhruvbansal0728/leetcode_analyzer/blob/main/PRIVACY.md"
          target="_blank"
          rel="noreferrer"
        >
          Privacy
        </a>
        <a href="https://github.com/dhruvbansal0728/leetcode_analyzer" target="_blank" rel="noreferrer">
          Source
        </a>
        <a href="./THIRD-PARTY-NOTICES.txt" target="_blank" rel="noreferrer">
          Licenses
        </a>
        <a href="./LeetCode-Solutions-LICENSE.txt" target="_blank" rel="noreferrer">
          Index credits
        </a>
      </div>
    </>
  )
}
