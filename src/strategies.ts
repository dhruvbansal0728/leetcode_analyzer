import type { Constraints } from './constraints'
import { band, type Band } from './model'
import type { Settings } from './inputs'
import { referenceFor } from './reference'

// Reference workloads describe an explicit implementation scenario. They are never
// used for the user's code, whose work is derived from the syntax tree.
const workloads = {
  scan: ['5n', (n: number) => 5 * n],
  twice: ['10n', (n: number) => 10 * n],
  hash: ['5n + 2 × 20n', (n: number) => 45 * n],
  log: ['5 × (1 + floor(log₂ n))', (n: number) => 5 * (1 + Math.floor(Math.log2(n)))],
  sort: ['8n log₂ n + 5n', (n: number) => 8 * n * Math.log2(n) + 5 * n],
  grid: ['5nm', (n: number, m?: number) => m && 5 * n * m],
  pairs: ['5n²', (n: number) => 5 * n * n],
  both: ['5(n + m)', (n: number, m?: number) => m && 5 * (n + m)],
} as const
type Cost = keyof typeof workloads
type Plan = [method: string, time: string, space: string, why: string, cost?: Cost]
const scan = (method: string, why: string): Plan => [method, 'O(n)', 'O(1)', why, 'scan']
const hashing = (method: string, why: string): Plan => [method, 'O(n) expected', 'O(n)', why, 'hash']
const binary = (why: string): Plan => ['Binary search', 'O(log n)', 'O(1)', why, 'log']
const stack = (method: string, why: string): Plan => [method, 'O(n)', 'O(n)', why, 'twice']
const grid = (method: string, why: string): Plan => [method, 'O(nm)', 'O(nm)', why, 'grid']
const tree = (why: string): Plan => [
  'Depth-first traversal',
  'O(n)',
  'O(h)',
  why + ' The stack follows tree height h.',
]
const topo: Plan = [
  'Topological sort',
  'O(V + E)',
  'O(V + E)',
  'Count incoming prerequisites. Remove each ready course and decrement its neighbors. A remaining cycle prevents a full order.',
]
const islands = grid(
  'Flood fill',
  'Start a traversal at each unvisited land cell. Mark cells when queued to visit each connected component once.',
)
const duplicate = hashing(
  'Hash set',
  'Check each value before inserting it. A repeated value ends the scan. A set trades memory for expected constant-time membership.',
)
const windowUnique = hashing(
  'Sliding window',
  'Track the most recent position of each character. Move the left edge past a repeat without ever moving it backwards.',
)
const kadane = scan(
  'Kadane’s algorithm',
  'At each position, extend the previous sum or start over at this value. Initialize from the first element so all-negative arrays work.',
)
const prefix = hashing(
  'Prefix sums + frequency map',
  'Seed the empty prefix with count one. For each sum S, add the number of earlier prefixes equal to S − k, then record S. Negative values are allowed.',
)
const intervals: Plan = [
  'Sort and merge',
  'O(n log n)',
  'O(n)',
  'Sort a copy by start time. Extend the last range on overlap and otherwise start a new range.',
  'sort',
]
const dijkstra: Plan = [
  'Dijkstra with a min-heap',
  'O((V + E) log V)',
  'O(V + E)',
  'For nonnegative edges, expand the least tentative distance first. Skip obsolete heap entries and relax outgoing edges.',
]
const graphBfs: Plan = [
  'Breadth-first search',
  'O(V + E)',
  'O(V + E)',
  'On a graph with equal edge costs, queue each vertex once and process one distance layer at a time.',
]
const lcs: Plan = [
  'Rolling dynamic programming',
  'O(nm)',
  'O(min(n,m))',
  'Compare prefixes. A match extends the diagonal, otherwise keep the better of dropping either last character. Retain only two rows.',
  'grid',
]
const sortedPair = scan(
  'Two pointers',
  'On a sorted array, compare the endpoints. A sum below target eliminates the left value, and a sum above target eliminates the right value.',
)
const exact: Record<string, Plan> = {
  'two-sum': hashing(
    'Complement hashing',
    'Look up target minus the current value before storing its index. This preserves original indices and avoids reusing the same element.',
  ),
  'majority-element': scan(
    'Boyer–Moore voting',
    'Cancel unequal values with a candidate and balance. Without guaranteed existence, verify the survivor with a second scan.',
  ),
  'contains-duplicate': duplicate,
  'contains-duplicate-ii': hashing(
    'Last-seen indices',
    'Store the latest position of each value. A prior position at distance at most k is a witness.',
  ),
  'maximum-subarray': kadane,
  'maximum-sum-circular-subarray': scan(
    'Dual Kadane scans',
    'Track maximum and minimum subarrays. Compare the ordinary maximum with total minus minimum, excluding the empty wrap case.',
  ),
  'maximum-product-subarray': scan(
    'Running product extremes',
    'Keep both minimum and maximum products ending here. Multiplication by a negative value swaps their roles.',
  ),
  'best-time-to-buy-and-sell-stock': scan(
    'Running minimum',
    'Track the cheapest earlier price. Compare today’s sale profit with the best seen so far, allowing zero profit.',
  ),
  'best-time-to-buy-and-sell-stock-ii': scan(
    'Greedy gains',
    'Sum positive changes between consecutive prices. With unlimited trades and no fee, every rising segment contributes its entire gain.',
  ),
  'two-sum-ii-input-array-is-sorted': sortedPair,
  '3sum': [
    'Sort + two pointers',
    'O(n²)',
    'O(n)',
    'Sort a copy. Fix one value, scan the suffix with two pointers and skip repeated values at each level. Space excludes returned triplets.',
    'pairs',
  ],
  '3sum-closest': [
    'Sort + two pointers',
    'O(n²)',
    'O(n)',
    'Sort a copy. For each first element, shrink the remaining pair interval according to the sum and keep the closest total.',
    'pairs',
  ],
  '4sum': [
    'Sort + two fixed indices',
    'O(n³)',
    'O(n)',
    'Sort a copy, fix two indices and scan the suffix with two pointers. Skip duplicates and use 64-bit sums.',
  ],
  'container-with-most-water': scan(
    'Two pointers',
    'Measure the endpoints, then discard the shorter wall. Shrinking the width while keeping the shorter wall cannot improve the area.',
  ),
  'trapping-rain-water': scan(
    'Two running maxima',
    'Move the side with the smaller boundary maximum. Its trapped water is already determined by that boundary.',
  ),
  'move-zeroes': scan(
    'Stable compaction',
    'Write each nonzero value at the next free index, then fill the suffix with zeroes. This preserves relative order.',
  ),
  'remove-duplicates-from-sorted-array': scan(
    'Read and write pointers',
    'Keep the first item in each sorted run and overwrite the next free position.',
  ),
  'remove-element': scan(
    'In-place compaction',
    'Write only values different from the target to the next free index. Return that index.',
  ),
  'sort-colors': scan(
    'Three-way partition',
    'Maintain finished zero and two regions at opposite ends. Recheck the value swapped in from the right.',
  ),
  'merge-sorted-array': [
    'Backward merge',
    'O(n + m)',
    'O(1)',
    'Fill the destination from the end using the larger remaining value. This avoids overwriting unread elements.',
  ],
  'product-of-array-except-self': [
    'Prefix and suffix products',
    'O(n)',
    'O(1) beyond output',
    'Write prefix products into the output. Multiply each by a running suffix product on the reverse pass. This handles zeroes without division.',
    'twice',
  ],
  'single-number': scan('XOR reduction', 'Equal values cancel under XOR. The one unpaired value remains.'),
  'missing-number': scan(
    'XOR indices and values',
    'XOR all values with every index from zero through n. Each present number cancels its index.',
  ),
  'longest-consecutive-sequence': hashing(
    'Hash set + sequence starts',
    'Store distinct values. Extend only from a value whose predecessor is absent so each consecutive run is scanned once.',
  ),
  'subarray-sum-equals-k': prefix,
  'continuous-subarray-sum': hashing(
    'Prefix remainders',
    'Store the earliest index for each prefix remainder. Equal remainders at least two positions apart identify a valid interval.',
  ),
  'minimum-size-subarray-sum': [
    'Sliding window',
    'O(n)',
    'O(1)',
    'Positive inputs let you shrink the left edge while the sum meets the target. Both pointers move forward.',
    'twice',
  ],
  'longest-substring-without-repeating-characters': windowUnique,
  'longest-repeating-character-replacement': [
    'Frequency window',
    'O(n)',
    'O(1)',
    'Maintain character counts for the fixed alphabet. Shrink when window length minus its largest count exceeds k.',
    'twice',
  ],
  'minimum-window-substring': [
    'Sliding frequency window',
    'O(n + m)',
    'O(alphabet size)',
    'Track missing character multiplicities. Once the window covers the target, shrink until coverage breaks.',
    'both',
  ],
  'valid-anagram': [
    'Character frequencies',
    'O(n + m)',
    'O(1)',
    'Reject unequal lengths. Increment and decrement a counter per lowercase letter and check every count is zero.',
    'both',
  ],
  'group-anagrams': [
    'Frequency signatures',
    'O(total characters) expected',
    'O(n) beyond output',
    'Use the 26 lowercase letter counts as a key. Equal signatures collect anagrams without sorting every word.',
  ],
  'valid-palindrome': scan(
    'Two pointers',
    'Skip nonalphanumeric characters at both ends. Compare the remaining characters case-insensitively while moving inward.',
  ),
  'longest-palindromic-substring': [
    'Manacher’s algorithm',
    'O(n)',
    'O(n)',
    'Reuse mirrored palindrome radii inside the rightmost known palindrome. Expand only beyond its boundary. Center expansion is simpler at small sizes.',
  ],
  'valid-parentheses': stack(
    'Stack of expected closing brackets',
    'Push each expected closer. On a closing bracket, require a matching top. Accept only with an empty stack.',
  ),
  'daily-temperatures': stack(
    'Monotonic stack',
    'Keep unresolved days in decreasing temperature order. A warmer day resolves every cooler day popped from the top.',
  ),
  'largest-rectangle-in-histogram': stack(
    'Monotonic stack',
    'Keep increasing bar indices. When a shorter bar arrives, pop taller bars and compute their maximal widths. Flush remaining bars at the end.',
  ),
  'sliding-window-maximum': [
    'Monotonic deque',
    'O(n)',
    'O(k)',
    'Discard expired indices at the front and dominated smaller values at the back. The front holds the current maximum.',
    'twice',
  ],
  'binary-search': binary(
    'Compare the middle value with the target. Discard the half that cannot contain it, using the sorted order.',
  ),
  'search-insert-position': binary(
    'Find the first element at least as large as the target using a half-open interval.',
  ),
  'find-first-and-last-position-of-element-in-sorted-array': [
    'Two binary searches',
    'O(log n)',
    'O(1)',
    'Find the first position ≥ target and the first position > target. Check the first match before returning the range.',
  ],
  'search-in-rotated-sorted-array': binary(
    'Distinct values guarantee one half is sorted. Compare the target against that half’s endpoints to choose which side to keep.',
  ),
  'find-minimum-in-rotated-sorted-array': binary(
    'Compare the middle with the right endpoint. Keep the side containing the rotation point, including the middle when it could be the minimum.',
  ),
  'find-peak-element': binary(
    'Compare the middle with its right neighbor. Moving toward the rising side retains at least one peak.',
  ),
  'koko-eating-bananas': [
    'Binary search on speed',
    'O(n log maxPile)',
    'O(1)',
    'Feasibility is monotone in speed. Sum rounded-up hours for each candidate speed and retain the smallest feasible one.',
  ],
  'merge-intervals': intervals,
  'insert-interval': scan(
    'One ordered pass',
    'Copy intervals ending before the insertion, merge the overlaps, then append the untouched suffix. Space excludes returned intervals.',
  ),
  'non-overlapping-intervals': [
    'Earliest finish first',
    'O(n log n)',
    'O(n)',
    'Sort a copy by end time. Keep each compatible interval and count rejected intervals.',
    'sort',
  ],
  'longest-common-subsequence': lcs,
  'edit-distance': [
    'Rolling edit distances',
    'O(nm)',
    'O(min(n,m))',
    'For each prefix pair choose the least cost of insert, delete and replace, carrying the diagonal on a match. Only two rows are needed.',
    'grid',
  ],
  'longest-increasing-subsequence': [
    'Minimum tails + binary search',
    'O(n log n)',
    'O(n)',
    'Keep the smallest ending value for each length. Replace the first tail ≥ the current value, or extend the list.',
  ],
  'climbing-stairs': scan(
    'Rolling recurrence',
    'Ways to reach this step equal the previous two counts added together. Retain only those two counts.',
  ),
  'house-robber': scan(
    'Rolling dynamic programming',
    'Choose between skipping this house and adding its value to the best result two houses back.',
  ),
  'coin-change': [
    'Amount dynamic programming',
    'O(n × amount)',
    'O(amount)',
    'Start with zero coins for zero amount. For each amount minimize one plus the reachable remainder over all n coins.',
  ],
  'jump-game': scan(
    'Farthest reachable index',
    'Track the farthest index reachable so far. A position beyond that frontier proves a gap.',
  ),
  'unique-paths': [
    'Rolling path counts',
    'O(nm)',
    'O(min(n,m))',
    'Sum paths from above and left. Reuse one row along the shorter dimension.',
    'grid',
  ],
  'minimum-path-sum': [
    'Rolling path costs',
    'O(nm)',
    'O(m)',
    'Add each cell to the smaller cost from above or the left, keeping one row of costs.',
    'grid',
  ],
  'number-of-islands': islands,
  'max-area-of-island': grid(
    'Flood fill + area count',
    'Traverse each land component once, count its cells and retain the largest count.',
  ),
  'rotting-oranges': grid(
    'Multi-source BFS',
    'Queue all rotten oranges at time zero. Each breadth-first layer takes one minute. Check for unreachable fresh cells.',
  ),
  'course-schedule': topo,
  'course-schedule-ii': topo,
  'network-delay-time': dijkstra,
  'maximum-depth-of-binary-tree': tree(
    'Return one plus the larger child depth. Empty children contribute zero.',
  ),
  'diameter-of-binary-tree': tree(
    'Return the height while tracking the largest sum of left and right heights. Avoid recomputing subtree depths.',
  ),
  'invert-binary-tree': tree('Swap children once per node and traverse both subtrees.'),
  'binary-tree-level-order-traversal': [
    'Level-order BFS',
    'O(n)',
    'O(max width)',
    'Process one queue layer at a time. Save the initial layer size before adding children.',
  ],
  'reverse-linked-list': scan(
    'Iterative pointer reversal',
    'Save the next node before redirecting the current link to the previous node. Advance both pointers.',
  ),
  'linked-list-cycle': scan(
    'Floyd’s cycle detection',
    'Advance one pointer once and a second twice. They meet in a cycle, or the faster pointer reaches the end.',
  ),
  'merge-two-sorted-lists': [
    'Two-way merge',
    'O(n + m)',
    'O(1)',
    'Splice the smaller head onto a growing list and attach the remaining suffix when one list runs out.',
    'both',
  ],
  'top-k-frequent-elements': [
    'Frequency buckets',
    'O(n) expected',
    'O(n)',
    'Count values, group them by frequency, and scan buckets from high to low until k values are collected.',
    'hash',
  ],
  'kth-largest-element-in-an-array': [
    'Randomized quickselect',
    'O(n) expected',
    'O(n) for a copy',
    'Partition a copy around a random pivot and keep the side containing rank n − k. Use an iterative partition loop.',
  ],
}

// For unfamiliar titles these are conditional techniques, not claims of optimality.
function infer(prompt: string): Plan | undefined {
  if (
    /fixed (?:size|length)|(?:length|size) k\b/.test(prompt) &&
    /subarray|contiguous/.test(prompt) &&
    /sum|average/.test(prompt)
  )
    return [
      'Fixed-size sliding window',
      'O(n)',
      'O(1)',
      'For a contiguous window with fixed length, add the incoming value and subtract the outgoing one. Compute the first sum once.',
      'twice',
    ]
  if (
    /range sum|sum of (?:the )?(?:elements|values) between/.test(prompt) &&
    /quer(?:ies|y)/.test(prompt) &&
    !/update|mutable|modify/.test(prompt)
  )
    return [
      'Prefix sums',
      'O(n + q)',
      'O(n)',
      'If the sequence never changes, preprocess a leading zero and cumulative totals. Each of q inclusive queries uses prefix[r + 1] − prefix[l].',
    ]
  if (/next greater|next smaller|nearest greater|nearest smaller/.test(prompt))
    return stack(
      'Monotonic stack',
      'If each item needs its first qualifying neighbor, store unresolved indices and pop them as soon as a qualifying value arrives. Each index enters and leaves once.',
    )
  if (/top k|kth (?:largest|smallest)|k most frequent/.test(prompt))
    return [
      'Bounded heap',
      'O(n log(k + 1))',
      'O(k)',
      'For n independently scored candidates, retain the best k in a heap with the worst retained item at the root. Include any cost of computing scores separately.',
    ]
  if (/shortest path|minimum number of (?:steps|moves)/.test(prompt) && /grid|matrix/.test(prompt))
    return grid(
      'Grid BFS',
      'If all moves cost one and the cell fully describes a state, mark cells on enqueue and explore by distance. Extra state such as collected keys increases both bounds.',
    )
  if (/prerequisite|dependenc/.test(prompt) && /order|finish|cycle/.test(prompt))
    return [
      'Topological sort',
      'O(V + E)',
      'O(V + E)',
      'For directed prerequisites, start with zero-indegree vertices and remove their outgoing edges. Processing fewer than V vertices exposes a cycle.',
    ]
  if (/undirected graph/.test(prompt) && /component|connected|path exists/.test(prompt))
    return [
      'Adjacency lists + DFS',
      'O(V + E)',
      'O(V + E)',
      'If only reachability matters, visit each vertex and its incident edges once. Restart at unvisited vertices to count components.',
    ]
  if (/all (?:the )?(?:subsets|possible subsets)|power set/.test(prompt))
    return [
      'Include/exclude backtracking',
      'O(n × 2ⁿ)',
      'O(n) beyond output',
      'For distinct elements with all subsets required, branch on including each element. Copying the answers dominates the work.',
    ]
  if (/all (?:the )?(?:possible )?permutations/.test(prompt))
    return [
      'Backtracking',
      'O(n × n!)',
      'O(n) beyond output',
      'For distinct values, choose one unused value per position and undo the choice on return. Repeated values require duplicate suppression.',
    ]
  if (/sorted (?:arrays|lists|sequences)/.test(prompt) && /merge|intersection|common/.test(prompt))
    return [
      'Two-way scan',
      'O(n + m)',
      'O(1) beyond output',
      'For two sequences sorted in the same order, advance the smaller head. Handle equal values according to the required duplicate policy.',
      'both',
    ]
  if (/binary search tree/.test(prompt) && /search|lookup|find the value/.test(prompt))
    return [
      'Ordered tree descent',
      'O(h)',
      'O(1)',
      'If the key determines which child can contain the answer, descend iteratively. Height h can reach n on an unbalanced tree.',
    ]
  if (/linked list/.test(prompt) && /middle|cycle/.test(prompt))
    return scan(
      'Slow and fast pointers',
      'For a middle-node query on an acyclic list, advance one pointer twice as fast. For cycle detection, test whether the two pointers meet before reaching the end.',
    )
  if (
    /palindrome/.test(prompt) &&
    /whether|return true|check/.test(prompt) &&
    !/delete|remov|change|rearrang/.test(prompt)
  )
    return scan(
      'Inward pointers',
      'If characters must match in their original order, compare opposite ends and stop at the first mismatch. Apply only normalization allowed by the task.',
    )
  if (/subarray/.test(prompt) && /sum/.test(prompt) && /equal/.test(prompt) && /count|number of/.test(prompt))
    return prefix
  if (
    /longest (?:contiguous )?substring/.test(prompt) &&
    /without repeat|no repeat|unique characters/.test(prompt)
  )
    return windowUnique
  if (
    /maximum (?:subarray )?sum|largest sum/.test(prompt) &&
    /subarray/.test(prompt) &&
    !/exactly|at most|length k|circular/.test(prompt)
  )
    return kadane
  if (
    /sorted|non-decreasing/.test(prompt) &&
    !/unsorted|rotated|not sorted/.test(prompt) &&
    /target/.test(prompt)
  ) {
    if (/two (?:numbers|elements|integers)/.test(prompt) && /sum|add up/.test(prompt)) return sortedPair
    if (/index|position|search/.test(prompt))
      return binary(
        'For a sorted, random-access sequence, compare the target with the midpoint and discard the impossible half.',
      )
  }
  if (/overlapping intervals|overlap/.test(prompt) && /merge/.test(prompt)) return intervals
  if (/duplicate|appears (?:at least )?twice/.test(prompt) && /return true|whether/.test(prompt))
    return duplicate
  if (/\bgrid\b/.test(prompt) && /islands|connected components/.test(prompt)) return islands
  if (/shortest (?:path|distance)/.test(prompt) && /unweighted|unit (?:cost|weight)/.test(prompt))
    return graphBfs
  if (/shortest (?:path|distance)/.test(prompt) && /non-?negative (?:edge )?weights?/.test(prompt))
    return dijkstra
  if (/longest common subsequence/.test(prompt)) return lcs
  if (/binary tree/.test(prompt))
    return tree(
      'If each node can be processed in constant time, carry the needed state through a single traversal.',
    )
}

export type Strategy = {
  method: string
  time: string
  space: string
  why: string
  conditional: boolean
  reference?: { id: number; allowance?: { units: number; term: string } }
  scenario?: { formula: string; risk: Band; seconds: number }
}

export function strategyFor(
  slug: string,
  page: Constraints,
  settings?: Settings,
  guarantee = true,
): Strategy | undefined {
  const known = Object.hasOwn(exact, slug)
  if (!known) {
    const reference = referenceFor(slug, page.warning ? undefined : settings)
    if (reference) return reference
  }
  const plan = known
    ? exact[slug]
    : infer([slug.replaceAll('-', ' '), page.objective, ...page.rows].join(' ').toLowerCase())
  if (!plan) return
  const [method, time, space, why, cost] = plan
  const result: Strategy = { method, time, space, why, conditional: !known }
  if (cost && settings?.rate && settings.seconds && !page.warning) {
    const [formula, work] = workloads[slug === 'majority-element' && !guarantee ? 'twice' : cost]
    const units = work(settings.n, settings.m)
    if (units !== undefined) {
      const seconds = (units * settings.cases) / (settings.rate * 1e6)
      if (Number.isFinite(seconds))
        result.scenario = { formula, seconds, risk: band(seconds / settings.seconds) }
    }
  }
  return result
}
