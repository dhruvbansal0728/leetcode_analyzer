import { lookup } from './database'
import type { Strategy } from './strategies'
import type { Settings } from './inputs'

// Original coaching prompts. The index supplies topics and reported complexity only.
const byId = new Map([
  [
    930,
    'For binary values, count windows with sum at most goal and subtract those with sum at most goal − 1. A negative limit contributes zero. Moving the left end only forward handles runs of zeros.',
  ],
  [
    974,
    'Count earlier prefixes with the same remainder modulo k. Seed remainder zero once and normalize negative remainders. Their difference is divisible by k.',
  ],
  [
    28,
    'Build a prefix table for the pattern. On a mismatch, fall back to the longest matching prefix instead of restarting the text scan.',
  ],
  [
    46,
    'Choose one unused value per depth and undo the choice on return. Copying each complete permutation already costs n operations per output.',
  ],
  [
    45,
    'Track the farthest reachable index in the current jump range. At its boundary, count one jump and extend the next range to that farthest index.',
  ],
])
const hints: [RegExp, string][] = [
  [
    /Sliding Window/i,
    'Maintain the current interval as its right edge grows. Check that shrinking from the left restores the required condition without losing valid answers.',
  ],
  [
    /Prefix Sum/i,
    'Store cumulative totals. A range sum becomes the difference between two prefixes, avoiding a new scan for every interval.',
  ],
  [
    /Mono(?:tonic)? Stack/i,
    'Keep unresolved indices in value order. Pop an index when the incoming value settles its answer. Each index enters and leaves at most once.',
  ],
  [
    /Union Find/i,
    'Represent each component by a root. Merge roots by size and compress the paths during lookup to avoid repeated traversals.',
  ],
  [
    /Binary Search/i,
    'Identify a monotone condition and prove which half can be discarded. Include the cost of checking the condition at each midpoint.',
  ],
  [
    /Two Pointers/i,
    'State which candidates each pointer movement rules out. If both pointers only move forward, their total movement is linear.',
  ],
  [
    /Backtracking/i,
    'Extend a partial answer and undo each choice on return. Prune only when no completion of the current prefix can be valid.',
  ],
  [
    /\bDP\b|Dynamic Programming/i,
    'Define a state for each distinct subproblem. Count states and transitions separately. Retain only earlier states needed by future transitions.',
  ],
  [
    /Greedy/i,
    'Identify the local choice and try exchanging it into an optimal answer without worsening that answer. Check ties and boundary cases.',
  ],
  [
    /Hash Table|Freq Table/i,
    'Index previously seen values or counts by key. Check the maximum number of distinct keys when estimating memory.',
  ],
  [
    /Dijkstra/i,
    'For nonnegative edge costs, relax outgoing edges in order of smallest known distance. Skip stale entries in the priority queue.',
  ],
  [
    /\bBFS\b|Breadth-First/i,
    'Process a queue one layer at a time. Mark each full state when enqueuing it to avoid duplicate work.',
  ],
  [
    /\bDFS\b|Depth-First/i,
    'Track the state needed as you descend and the result returned by each child. Account for the deepest path in stack space.',
  ],
  [
    /Heap|Priority Queue/i,
    'Keep candidates in a heap so the next extreme is available without sorting the entire collection after each change.',
  ],
  [
    /\bSort(?:ing)?\b/i,
    'Look for an ordering that makes related items adjacent. Preserve original indices if required and account for any copy needed to protect the input.',
  ],
  [
    /Fenwick Tree|Binary Indexed Tree/i,
    'Use a Fenwick tree for prefix queries and point updates. Compress sparse coordinates first if their order is all that matters.',
  ],
  [
    /Trie/i,
    'Share matching prefixes in a trie. Track the number of distinct prefix nodes to estimate storage.',
  ],
]

// A break-even allowance, never a runtime derived from a complexity class.
function allowance(time: string, settings?: Settings) {
  if (!settings?.seconds || !settings.rate || settings.m) return
  const { n, rate, seconds, cases } = settings
  if (n < 2) return
  const scales = new Map([
    ['O(n)', n],
    ['O(n^2)', n * n],
    ['O(n^3)', n ** 3],
    ['O(n log n)', n * Math.log2(n)],
    ['O(log n)', Math.log2(n)],
  ])
  const scale = scales.get(time)
  if (!scale) return
  const units = (seconds * rate * 1e6) / cases / scale
  if (!Number.isFinite(units) || units <= 0) return
  return { units, term: time.slice(2, -1).replace('log ', 'log₂ ') }
}

export function referenceFor(slug: string, settings?: Settings): Strategy | undefined {
  const row = lookup(slug)
  if (!row) return
  const { id, methods, category, time, space } = row
  const method = methods || category
  const why =
    byId.get(id) ??
    hints.find(([pattern]) => pattern.test(method + ', ' + category))?.[1] ??
    'The index gives a topic and complexity bounds only. Check the required output, allowed mutations and meaning of each variable before comparing with your code.'
  return {
    method,
    time,
    space,
    why,
    conditional: false,
    reference: { id, allowance: allowance(time, settings) },
  }
}
