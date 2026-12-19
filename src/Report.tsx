import { useState } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  CircleAlert,
  Clock3,
  Code2,
  GitCompareArrows,
  Lightbulb,
  ListTree,
} from 'lucide-react'
import type { Report } from './analysis'
import { entryFor } from './analysis'
import type { Strategy } from './strategies'
import type { Settings } from './inputs'
import type { Slug } from './context'
import { Editor } from './Editor'

type Solution = Report['current']
const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
const compact = (n: number) => n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 })
function duration(s: number) {
  if (s === 0) return '0 s'
  if (s < 0.000001) return number(s * 1e9) + ' ns'
  if (s < 0.001) return number(s * 1e6) + ' µs'
  return s < 1 ? number(s * 1000) + ' ms' : number(s) + ' s'
}
function Band({ result }: { result: Solution }) {
  const timing = result.timing
  if (!timing) return null
  const Icon = timing.band === 'Low' ? ArrowDownRight : ArrowUpRight
  return (
    <span className={'badge ' + timing.band}>
      <Icon size={15} />
      {timing.band} risk
    </span>
  )
}
function Chart({ result }: { result: Solution }) {
  const { points, timing, units } = result
  const max = Math.max(units, 1)
  const y = (v: number) => 83 - (75 * v) / max
  const line = points
    .map(
      (p, i) =>
        (i ? 'L' : 'M') + (points.length === 1 ? 300 : (i * 300) / (points.length - 1)) + ' ' + y(p.units),
    )
    .join(' ')
  const crossing = timing?.crossing
  const limit = timing && timing.budget <= max ? y(timing.budget) : null
  return (
    <figure>
      <div className="row">
        <strong>Work by input size</strong>
        <small>Weighted units</small>
      </div>
      <div className="plot">
        <div className="axis">
          <span>{compact(max)}</span>
          <span>{compact(max / 2)}</span>
          <span>0</span>
        </div>
        <svg
          viewBox="0 0 300 90"
          preserveAspectRatio="none"
          role="img"
          aria-label={'Work rises to ' + number(units) + ' units at n = ' + number(points.at(-1)!.n)}
        >
          <defs>
            <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".22" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {[8, 45.5, 83].map((v) => (
            <path className="grid" key={v} d={'M0 ' + v + 'h300'} />
          ))}
          <path d={line + ' L300 83 L0 83 Z'} fill="url(#fill)" />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            vectorEffect="non-scaling-stroke"
          />
          {limit != null && (
            <path d={'M0 ' + limit + 'h300'} stroke="var(--danger)" strokeDasharray="4 3" strokeWidth="1.5" />
          )}
          <circle cx="300" cy={y(units)} r="3.3" fill="currentColor" />
        </svg>
      </div>
      <div className="scale">
        <span>n = 1</span>
        <span>{number(points.at(-1)!.n)}</span>
      </div>
      {timing && (
        <figcaption>
          <span className="dash" />{' '}
          {crossing ? (
            <>
              First over budget at <b>n = {number(crossing)}</b>
            </>
          ) : (
            'No crossing in the safe integer range'
          )}
        </figcaption>
      )}
    </figure>
  )
}
function Evidence({ result }: { result: Solution }) {
  return (
    <details className="evidence">
      <summary>
        <ListTree size={16} />
        Source lines & assumptions
        <ChevronDown size={16} />
      </summary>
      <ol className="lines">
        {result.lines.map((t, i) => (
          <li key={i}>
            <code>
              L{t.line}
              {t.end !== t.line && '–' + t.end}
            </code>
            <span>{t.label}</span>
            <b>{number(t.units)}</b>
          </li>
        ))}
      </ol>
      {result.allocations.map((a, i) => (
        <p key={i}>
          L{a.line} · {a.label}
        </p>
      ))}
      <p>
        Full scans at maximum size, including early-return paths. Branch costs are added conservatively. Each
        case shares the total budget. Extra space excludes referenced input and fixed-size output.
      </p>
      <p>
        Model defaults count 1 per scalar or index setup, 5 per iteration, 20 per expected hash access, 5 per
        tree level, 3 per copied element and 8n log₂ n for sorting. Hash collisions can increase costs.
      </p>
    </details>
  )
}
function Advice({ report, compare }: { report: Report; compare?: () => void }) {
  const { recommendation, alternative } = report
  if (!recommendation) return null
  return (
    <div className="advice">
      <strong>
        <Lightbulb size={15} />
        {alternative ? 'Recommended approach' : 'Already using the recommended approach'}
      </strong>
      {alternative && (
        <>
          <h3>{alternative.method}</h3>
          <div>
            {alternative.time}
            {alternative.expected ? ' expected' : ''} time · {alternative.space} extra space
          </div>
        </>
      )}
      <p>{recommendation.why}</p>
      {compare && alternative && (
        <button onClick={compare}>
          <GitCompareArrows size={15} /> Compare approaches
        </button>
      )}
    </div>
  )
}
type Guidance = { strategy?: Strategy; settings?: Settings }

export function StrategyCard({ strategy, settings }: Guidance) {
  if (!strategy) {
    const budget =
      settings?.rate && settings.seconds
        ? (settings.rate * 1e6 * settings.seconds) / settings.cases
        : undefined
    const scan = settings && 5 * settings.n
    const pairs = settings && 2 + 5 * settings.n + (5 * settings.n * (settings.n - 1)) / 2
    return (
      <section className="advice">
        <strong>
          <Lightbulb size={15} />
          Complexity target
        </strong>
        {scan && budget && pairs !== undefined ? (
          <>
            <h3>
              {scan > budget
                ? 'Even a full scan exceeds the budget'
                : pairs > budget
                  ? 'Avoid a full pair search'
                  : 'A pair search fits this scenario'}
            </h3>
            <p>
              {scan > budget
                ? 'If the input is ordered and each decision can discard half the search range, binary search takes O(log n) time and O(1) space.'
                : pairs > budget
                  ? 'If the inner loop only checks whether a value appeared before, a hash set trades O(n) space for O(n) expected time.'
                  : 'If the task requires checking every distinct pair, two index loops take O(n²) time and O(1) extra space for constant-time checks.'}
            </p>
            <p>
              One scan costs about {number(scan)} units per case. A full pair loop costs {number(pairs)}. The
              scenario allows {number(budget)} per case.
            </p>
          </>
        ) : null}
        <p>No specific solution has been verified for this objective.</p>
      </section>
    )
  }
  return (
    <section className="advice">
      <strong>
        <Lightbulb size={15} />
        {strategy.reference
          ? 'Solution reference · #' + strategy.reference.id
          : strategy.conditional
            ? 'Candidate from the problem wording'
            : 'Recommended approach'}
      </strong>
      <h3>{strategy.method}</h3>
      <div>
        {strategy.time} time · {strategy.space} {strategy.reference ? 'reported space' : 'extra space'}
      </div>
      <p>{strategy.why}</p>
      {strategy.reference && (
        <>
          {strategy.reference.allowance && (
            <p className="reference">
              If work scales as c × {strategy.reference.allowance.term}, this budget allows c up to{' '}
              <b>
                {strategy.reference.allowance.units.toLocaleString('en-US', { maximumSignificantDigits: 3 })}
              </b>{' '}
              weighted units at your n. Actual cost depends on the implementation.
            </p>
          )}
          <p>Topics and bounds from kamyu104 · MIT. Optimality unverified.</p>
        </>
      )}
      {strategy.conditional && (
        <p>Check the conditions above against the full problem before using this method.</p>
      )}
      {strategy.scenario && (
        <p className="reference">
          <b>{strategy.scenario.risk} TLE risk</b> · {duration(strategy.scenario.seconds)} for a reference
          workload of {strategy.scenario.formula} units per case. Uncalibrated estimate.
        </p>
      )}
    </section>
  )
}
function Overview({
  report,
  compare,
  strategy,
  settings,
}: { report: Report; compare: () => void } & Guidance) {
  const result = report.current
  const { method, timing, time, space, expected, units } = result
  return (
    <section className="card">
      <div className="row">
        <h2>{method}</h2>
        <Band result={result} />
      </div>
      <div className="metrics">
        <div>
          <small>Time{expected && ' · expected'}</small>
          <b>{time}</b>
        </div>
        <div>
          <small>Extra space</small>
          <b>{space}</b>
        </div>
        <div>
          <small>Weighted units</small>
          <b title={number(units)} aria-label={number(units)}>
            {units >= 1e9 ? compact(units) : number(units)}
          </b>
        </div>
      </div>
      {timing ? (
        <div className="runtime">
          <div className="row">
            <span>
              <Clock3 size={15} /> Your estimated runtime
            </span>
            <b>{duration(timing.runtime)}</b>
          </div>
          <div className={'track ' + timing.band}>
            <div style={{ width: Math.min(100, timing.ratio * 100) + '%' }} />
          </div>
          <small>{number(timing.ratio * 100)}% of the shared budget</small>
        </div>
      ) : (
        <p>Work only. Enter seconds and a processing rate for a risk band.</p>
      )}
      {!report.recommendation ? (
        <StrategyCard strategy={strategy} settings={settings} />
      ) : (
        <Advice report={report} compare={compare} />
      )}
      <Chart result={result} />
      <Evidence result={result} />
    </section>
  )
}
function Compare(report: Report) {
  const { current, alternative } = report
  if (!alternative)
    return report.recommendation ? (
      <Advice report={report} />
    ) : (
      <p>No reviewed comparison matches this code and problem contract.</p>
    )
  return (
    <section className="card comparison">
      <h2>{alternative.method}</h2>
      <p>{alternative.why} The input stays unchanged.</p>
      <table>
        <thead>
          <tr>
            <th />
            <th>{current.method}</th>
            <th>{alternative.method}</th>
          </tr>
        </thead>
        <tbody>
          {['Time', 'Extra space', 'Units', ...(current.timing ? ['Runtime', 'Risk'] : [])].map((name, i) => (
            <tr key={name}>
              <th>{name}</th>
              {[current, alternative].map((s, j) => (
                <td key={j}>
                  {
                    [
                      s.time + (s.expected ? ' expected' : ''),
                      s.space,
                      number(s.units),
                      s.timing && duration(s.timing.runtime),
                      s.timing?.band,
                    ][i]
                  }
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Evidence result={alternative} />
    </section>
  )
}
function Learn({ slug, option }: { slug: Slug; option: Report['recommendation'] }) {
  const [step, setStep] = useState(1)
  if (!option)
    return (
      <p>
        Load the original example for guided hints. This draft does not match a reviewed starting approach.
      </p>
    )
  const entry = entryFor(slug)
  if (!entry) return null
  return (
    <section className="card learn">
      {entry.hints.slice(0, step).map((hint, i) => (
        <div key={hint}>
          <strong>Hint {i + 1}</strong>
          <p>{hint}</p>
        </div>
      ))}
      {step >= 3 && (
        <>
          <h2>Dry run</h2>
          <ol>
            {entry.trace.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p>
            <b>Counterexample</b> · {entry.counter}
          </p>
        </>
      )}
      {step === 4 ? (
        <>
          <h2>{option.method}</h2>
          <p>{option.why}</p>
          <p>
            Required headers ·{' '}
            <code>
              &lt;vector&gt;
              {slug === 'two-sum'
                ? ' <unordered_map>'
                : option.code.includes('optional')
                  ? ' <optional>'
                  : ''}
            </code>
          </p>
          <Editor code={option.code} />
        </>
      ) : (
        <button className="primary" onClick={() => setStep(step + 1)}>
          <Code2 size={16} />
          {['', 'Next hint', 'Show dry run', 'Reveal solution'][step]}
        </button>
      )}
    </section>
  )
}
export function Results({ report, slug, strategy, settings }: { report: Report; slug: Slug } & Guidance) {
  const [tab, select] = useState(0)
  if (!entryFor(slug))
    return (
      <>
        <Overview report={report} strategy={strategy} settings={settings} compare={() => select(1)} />
        <footer>
          <CircleAlert size={15} />
          <span>Uncalibrated model. Risk describes budget use only. Actual judge times can vary.</span>
        </footer>
      </>
    )
  return (
    <>
      <nav aria-label="Analysis views">
        {['Analysis', 'Compare', 'Hints'].map((name, i) => {
          const Icon = [Activity, GitCompareArrows, Lightbulb][i]
          return (
            <button key={name} aria-pressed={i === tab} onClick={() => select(i)}>
              <Icon size={16} />
              {name}
            </button>
          )
        })}
      </nav>
      {tab === 0 ? (
        <Overview report={report} compare={() => select(1)} />
      ) : tab === 1 ? (
        <Compare {...report} />
      ) : (
        <Learn slug={slug} option={report.recommendation} />
      )}
      <footer>
        <CircleAlert size={15} />
        <span>Uncalibrated model. Risk describes budget use only. Actual judge times can vary.</span>
      </footer>
    </>
  )
}
