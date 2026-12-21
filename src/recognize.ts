import { parser } from '@lezer/cpp'
import type { SyntaxNode as Node } from '@lezer/common'
import type { Work } from './model'
import { breadthFirst, floodHelper, listPass, treeWalk } from './traversals'

type Dim = 'n' | 'm'
type Bound = { dim?: Dim; size: Work }
type Loop = Bound & {
  index: string
  limit?: string
  triangular?: boolean
  diagonal?: boolean
  range?: boolean
  logarithmic?: boolean
  shortened?: Bound
}
type Factor = Dim | 'log n' | 'log m'
type Term = { label: string; line: number; end: number; factors: Factor[]; work: Work }
type Table = { hash: boolean; set?: boolean; dim?: Dim }
const one = () => 1
const dimensions: Record<Dim, Bound> = {
  n: { dim: 'n', size: (n) => n },
  m: { dim: 'm', size: (_, m) => m! },
}

function order(terms: Factor[][]) {
  const names: Factor[] = ['n', 'm', 'log n', 'log m']
  const powers = terms.map((term) => names.map((name) => term.filter((f) => f === name).length))
  // A higher polynomial degree dominates any logarithm of the same dimension.
  const maximal = powers.filter(
    (a, i) =>
      !powers.some(
        (b, j) =>
          [0, 1].every((k) => b[k] > a[k] || (b[k] === a[k] && b[k + 2] >= a[k + 2])) &&
          (j < i || b.some((degree, k) => degree > a[k])),
      ),
  )
  const parts = maximal.map((row) =>
    row
      .map((d, i) => (!d ? '' : d === 1 ? names[i] : names[i] + (d === 2 ? '²' : '^' + d)))
      .filter(Boolean)
      .join(' '),
  )
  return 'O(' + (parts.join(' + ') || '1') + ')'
}

function children(node: Node) {
  const out: Node[] = []
  for (let child = node.firstChild; child; child = child.nextSibling) out.push(child)
  return out
}

export function recognize(source: string, m?: number, symbolic = false) {
  if (!source.trim()) throw Error('Paste a C++17 function or loop to begin.')
  if (source.length > 30000) throw Error('Use one snippet under 30,000 characters.')
  const tree = parser.parse(source)
  const text = (node: Node) => source.slice(node.from, node.to)
  const compact = (node: Node) => text(node).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|\s+|std::/g, '')
  const line = (pos: number) => source.slice(0, pos).split('\n').length
  function fail(node: Node, message: string): never {
    throw Error('Line ' + line(node.from) + ' · ' + message)
  }
  let fn = ''
  let helper: { name: string; node: Node } | undefined
  tree.iterate({
    enter(ref) {
      const node = ref.node
      if (ref.type.isError) fail(node, 'Could not parse this C++17 snippet.')
      if (node.name === 'FunctionDefinition') {
        const flood = floodHelper(node, compact)
        if (flood && !helper) {
          helper = { name: flood, node }
          return
        }
        if (fn) fail(node, 'Analyze one function at a time.')
        const declarator = node.getChild('PointerDeclarator') ?? node
        const name = declarator.getChild('FunctionDeclarator')?.firstChild
        if (!name) fail(node, 'Unsupported function signature.')
        fn = compact(name)
      }
      if (
        /^(DoStatement|GotoStatement|SwitchStatement|LambdaExpression|TryStatement|NewExpression|DeleteExpression|ThrowStatement|FieldDeclaration|ArrayDeclarator)$/.test(
          node.name,
        )
      )
        fail(
          node,
          'Unsupported ' +
            node.name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase() +
            '. Use bounded for loops and simple values.',
        )
      if (/^Preproc/.test(node.name) && !/^#\s*include\s*</.test(text(node)))
        fail(node, 'Macros and conditional compilation are unsupported.')
    },
  })

  const terms: Term[] = []
  const allocations: { label: string; factors: Factor[]; line: number }[] = []
  const bounds = new Map<string, Bound>(Object.entries(dimensions))
  const vectors = new Map<string, Bound>()
  const tables = new Map<string, Table>()
  const buffers = new Map<string, string>()
  const matrices = new Set<string>()
  const widths = new Map<string, Bound>()
  const pointers = new Set<string>()
  let treeRoot: string | undefined
  let listMethod: string | undefined
  let tableScan = false
  let edgeList = false
  let vertexCount = false
  const adjacency = new Map<string, number>()
  let bfs = false
  let floodScan = false
  const ends = new Map<string, Bound>()
  let binary = false
  const loops: Loop[] = []
  let pair = false,
    counting = false,
    complement = false,
    sorting = false,
    triangle = false,
    voting = false
  let firstArray: string | undefined
  function arraySize(name: string, node: Node) {
    if (vectors.has(name)) return vectors.get(name)!
    if (tables.has(name)) fail(node, 'A map size depends on distinct keys.')
    if (!firstArray) firstArray = name
    if (name !== firstArray) fail(node, 'Ambiguous array length. Use explicit n and m bounds.')
    return dimensions.n
  }
  function resolve(raw: string, node: Node): Bound {
    const alias = bounds.get(raw)
    if (alias) return alias
    const width = /^(?:\(int\))?(\w+)\[\w+\]\.size\(\)$/.exec(raw)
    if (width && matrices.has(width[1])) return widths.get(width[1]) ?? dimensions.m
    const length = /^(?:\(int\))?(\w+)\.(?:size|length)\(\)$/.exec(raw)
    if (length) return arraySize(length[1], node)
    if (/^\d+$/.test(raw) && Number.isSafeInteger(Number(raw))) return { size: () => Number(raw) }
    fail(node, 'Unresolved bound “' + raw.slice(0, 50) + '”. Use n, m or an input size.')
  }
  function extent(raw: string, node: Node): Bound {
    const base = resolve(raw.replace(/\+1$/, ''), node)
    if (!raw.endsWith('+1')) return base
    return { dim: base.dim, size: (n, m) => base.size(n, m) + 1 }
  }
  function add(node: Node, label: string, weight: Work, extra: Factor[] = [], setup = false) {
    // A dependent inner loop replaces the two independent iteration factors.
    const active = setup ? [] : [...loops]
    const factors: Factor[] = [...extra]
    for (const loop of active)
      if (loop.dim) factors.push(loop.logarithmic ? (loop.dim === 'n' ? 'log n' : 'log m') : loop.dim)
    if (!symbolic && factors.some((f) => f.endsWith('m')) && !m)
      fail(node, 'Enter a maximum m for this bound.')
    terms.push({
      label,
      line: line(node.from),
      end: line(node.to),
      factors,
      work: (n, m) => {
        let total = weight(n, m)
        for (let i = 0; i < active.length; i++) {
          const size = active[i].size(n, m)
          if (active[i + 1]?.triangular) {
            const inner = active[i + 1]
            const full = inner.size(n, m)
            total *= (full * (full + (inner.diagonal ? 1 : -1))) / 2
            i++
          } else total *= size
        }
        return total
      },
    })
  }
  function allocate(node: Node, label: string, factors: Factor[]) {
    allocations.push({ line: line(node.from), label, factors })
  }
  // Check that the same table supplies an earlier index before saving this one.
  // LeetCode solutions often assign target - nums[i] to a local such as rem.
  function complementScan(body: Node, index: string) {
    const scan = compact(body)
    for (const [name, table] of tables) {
      if (!table.hash) continue
      const insert = new RegExp('\\b' + name + '\\[(\\w+)\\[' + index + '\\]\\]=' + index + ';').exec(scan)
      if (!insert) continue
      const before = scan.slice(0, insert.index)
      const value = insert[1] + '[' + index + ']'
      const keys = new Set<string>()
      for (const match of before.matchAll(/(\w+)-(\w+\[\w+\])/g)) {
        if (match[2] !== value) continue
        keys.add(match[0])
        const alias = /(?:int|longlong|auto)(\w+)=$/.exec(before.slice(0, match.index))
        if (alias) keys.add(alias[1])
      }
      for (const key of keys) {
        const found =
          before.includes('if(' + name + '.count(' + key + '))') ||
          before.includes('if(' + name + '.find(' + key + ')!=' + name + '.end())')
        const previous = name + '[' + key + ']'
        if (
          found &&
          (before.includes('return{' + previous + ',' + index + '};') ||
            before.includes('return{' + index + ',' + previous + '};'))
        )
          return true
      }
    }
    return false
  }
  function visitBinarySearch(node: Node) {
    const condition = /^[(](\w+)<=(\w+)[)]$/.exec(compact(node.getChild('ConditionClause')!))
    const reject = () =>
      fail(node, 'Unsupported while loop. Use a bounded for loop or an inclusive binary search.')
    if (!condition || loops.length) return reject()
    const [, left, right] = condition
    const bound = ends.get(right)
    if (!bound?.dim || bounds.get(left)?.size(1, 1) !== 0) return reject()
    const body = node.lastChild!
    const raw = compact(body).replace(/[{}]/g, '')
    const init = /^(?:int|auto|longlong)(\w+)=([^;]+);/.exec(raw)
    if (!init) return reject()
    const [, mid, formula] = init
    if (![left + '+(' + right + '-' + left + ')/2', '(' + left + '+' + right + ')/2'].includes(formula))
      return reject()
    const low = left + '=' + mid + '+1;'
    const high = right + '=' + mid + '-1;'
    // Both continuing branches must shrink the interval. Allow one early return.
    const branch = raw
      .slice(init[0].length)
      .replace(/if\([\w[\]<>=!]+\)return\w+;(?:else)?/, '')
      .replace(/^if\([\w[\]<>=!]+\)/, '')
      .replace(/elseif\([\w[\]<>=!]+\)/g, 'else')
      .replace(/elsereturn\w+;$/, '')
    if (branch !== low + 'else' + high && branch !== high + 'else' + low) return reject()
    const size: Work = (n, m) => Math.floor(Math.log2(bound.size(n, m))) + 1
    loops.push({ index: mid, dim: bound.dim, logarithmic: true, size })
    add(node, 'Binary search steps', () => 5)
    visit(body)
    loops.pop()
    binary = true
  }
  function visitLoop(node: Node) {
    const body = node.lastChild!
    const header = compact(node).slice(0, compact(node).length - compact(body).length)
    let loop: Loop
    let rowWidth: Bound | undefined
    let copiesRow = false
    const reverse = /^for\((?:int|longlong)(\w+)=([^;]+)-1;\1>=0;(?:--\1|\1--)\)$/.exec(header)
    if (reverse) {
      const bound = resolve(reverse[2], node)
      loop = { index: reverse[1], limit: reverse[2], ...bound }
      add(node, 'Index setup', one, [], true)
    } else if (node.name === 'ForRangeLoop') {
      const range =
        /^for\((?:const)?(?:int|char|auto|longlong|vector<(?:int|char|bool|longlong)>)(?:const)?(&&?)?(\w+):(\w+)\)$/.exec(
          header,
        )
      if (!range) fail(node, 'Unresolved range. Use a single input vector.')
      const [, reference, index, input] = range
      loop = { index, range: true, ...arraySize(input, node) }
      if (matrices.has(input)) {
        rowWidth = widths.get(input) ?? dimensions.m
        copiesRow = !reference
      }
      if (adjacency.size && loop.dim === 'm' && !loops.length) {
        const links = compact(body).replace(/[{}]/g, '').split(';').filter(Boolean)
        const graph = /^(\w+)\[/.exec(links[0])?.[1]
        if (graph && adjacency.has(graph)) {
          const edge = loop.index
          const forward = graph + '[' + edge + '[0]].push_back(' + edge + '[1])'
          const backward = graph + '[' + edge + '[1]].push_back(' + edge + '[0])'
          if (links.length > 2 || !links.every((link) => link === forward || link === backward))
            fail(node, 'Unresolved adjacency construction.')
          adjacency.set(graph, adjacency.get(graph)! + links.length)
          allocate(node, 'Adjacency entries', ['m'])
          add(node, 'Build adjacency lists from m edges', (_, m) => 5 * m!, ['m'])
          return
        }
      }
      const cancellation = /if\((\w+)==0\)(\w+)=(\w+);\1\+=\(\3==\2\)\?1:-1;/.exec(compact(body))
      if (cancellation?.[3] === loop.index) voting = true
    } else {
      const parts =
        /^for\((?:int|size_t|longlong|auto)?([a-zA-Z_]\w*)=([^;]+);\1<([^;]+);(?:\+\+\1|\1\+\+|\1\+=1)\)$/.exec(
          header,
        )
      if (!parts) fail(node, 'Unresolved loop. Use an exclusive upper bound and increment by one.')
      const [, index, start, limit] = parts
      const inclusive = limit.startsWith('=')
      const rawEnd = inclusive ? limit.slice(1) : limit
      const end = rawEnd.replace(/-1$/, '')
      const bound = resolve(end, node)
      const outer = loops.at(-1)
      const offset = Number(inclusive) - Number(rawEnd !== end)
      if (start === '0' && !offset) loop = { index, limit: end, ...bound }
      else if (/^\d+$/.test(start) && Number.isSafeInteger(+start)) {
        loop = {
          index,
          limit: end,
          dim: bound.dim,
          size: (n, m) => Math.max(0, bound.size(n, m) + offset - +start),
          shortened: start === '0' && offset === -1 ? bound : undefined,
        }
      } else if (
        !offset &&
        outer &&
        !outer.range &&
        !outer.triangular &&
        !outer.logarithmic &&
        ((start === outer.index + '+1' &&
          (bound.size === outer.size || bound.size === outer.shortened?.size)) ||
          (start === outer.index && bound.size === outer.size))
      ) {
        loop = { index, limit: end, ...bound, triangular: true, diagonal: start === outer.index }
        triangle = true
      } else fail(node, 'Unresolved start. Use zero or the outer index + 1 with a matching bound.')
      // Charge each syntactic induction setup once. Repeated loop control is in the iteration weight.
      add(node, 'Index setup', one, [], true)
    }
    if (loops.some((l) => l.index === loop.index)) fail(node, 'Use distinct loop indices.')
    if (!loops.length && !loop.range && loop.dim === 'n' && complementScan(body, loop.index))
      complement = true
    loops.push(loop)
    add(
      node,
      loop.diagonal
        ? 'Intervals including singletons'
        : loop.triangular
          ? 'Distinct pairs'
          : 'Loop iterations',
      () => 5,
    )
    const previous = vectors.get(loop.index)
    if (rowWidth) {
      vectors.set(loop.index, rowWidth)
      if (copiesRow) {
        const width = rowWidth
        const factors = width.dim ? [width.dim] : []
        allocate(node, 'One temporary row at a time', factors)
        add(
          node,
          'Row copied by value · use const auto& for read-only access',
          (n, m) => 3 * width.size(n, m),
          factors,
        )
      }
    }
    visit(body)
    if (rowWidth) {
      if (previous) vectors.set(loop.index, previous)
      else vectors.delete(loop.index)
    }
    loops.pop()
  }

  function declaration(node: Node) {
    const raw = compact(node)
    const graph = /^vector<vector<int>>(\w+)\((\w+)\);$/.exec(raw)
    if (graph && edgeList && !loops.length && bounds.get(graph[2]) === dimensions.n) {
      adjacency.set(graph[1], 0)
      allocate(node, 'One neighbor list per vertex', ['n'])
      add(node, 'Initialize adjacency lists', (n) => 3 * n, ['n'])
      return true
    }
    if (pointers.size && /^(?:ListNode\*|auto\*?)/.test(raw)) {
      const initializers = raw
        .replace(/^(?:ListNode\*|auto\*?)/, '')
        .slice(0, -1)
        .split(',')
      const bindings = initializers.map((expr) => /^\*?(\w+)=(\w+)(?:->next)?$/.exec(expr))
      if (
        bindings.every(
          (binding) => binding && (pointers.has(binding[2]) || ['nullptr', 'NULL'].includes(binding[2])),
        )
      ) {
        for (const binding of bindings) pointers.add(binding![1])
        add(node, 'Pointer setup', () => bindings.length)
        return
      }
    }
    const grid =
      /^vector<vector<(int|bool|char|longlong)>>(\w+)\((\w+(?:\.(?:size|length)\(\))?(?:\+1)?),vector<\1>\((\w+(?:\.(?:size|length)\(\))?(?:\+1)?)(?:,-?\d+|,false|,true)?\)\);$/.exec(
        raw,
      )
    if (grid) {
      const [, , name, height, width] = grid
      const rows = extent(height, node)
      const cols = extent(width, node)
      vectors.set(name, rows)
      matrices.add(name)
      widths.set(name, cols)
      const factors = [rows.dim, cols.dim].filter((d): d is Dim => !!d)
      allocate(node, 'Table ' + name + ' and its temporary row', factors)
      add(
        node,
        'Table initialization including the temporary row',
        (n, m) => 3 * (rows.size(n, m) + 1) * cols.size(n, m),
        factors,
      )
      tableScan = true
      return true
    }
    const buffer = /^(stack|queue|deque|vector)<(?:int|char|longlong)>(\w+);$/.exec(raw)
    if (buffer) {
      if (loops.length) fail(node, 'Nested buffer lifetime is unsupported.')
      buffers.set(buffer[2], buffer[1])
      return
    }
    const table =
      /^(unordered_map|map|unordered_set|set)<(?:int|char|longlong)(?:,(?:int|longlong|size_t))?>(\w+);$/.exec(
        raw,
      )
    if (table) {
      if (loops.length) fail(node, 'Nested map lifetime is unsupported.')
      tables.set(table[2], { hash: table[1].startsWith('unordered_'), set: table[1].endsWith('set') })
      return
    }
    const vector =
      /^(?:const)?vector<(?:int|char|bool|longlong)>(\w+)(?:=(\w+)|\((\w+(?:\.(?:size|length)\(\))?(?:\+1)?)(?:,-?\d+|,false|,true)?\));$/.exec(
        raw,
      )
    if (vector) {
      const [, name, copy, arg] = vector
      const bound = copy ? arraySize(copy, node) : (vectors.get(arg) ?? extent(arg, node))
      vectors.set(name, bound)
      const factors = bound.dim ? [bound.dim] : []
      allocate(node, 'Extra vector ' + name, factors)
      add(node, 'Vector initialization', (n, m) => 3 * bound.size(n, m), factors)
      return true
    }
    if (
      !/^(?:const\s+)?(?:unsigned\s+)?(?:int|long(?:\s+long)?|size_t|bool|double|float|char|auto)\s+/.test(
        text(node),
      )
    )
      fail(node, 'Unsupported declaration. Use scalars, sized vectors or integer maps.')
    for (const child of children(node)) {
      if (!['Identifier', 'InitDeclarator'].includes(child.name)) continue
      const [name, value] = compact(child).split('=')
      if (value && /^(?:\(int\))?\w+(?:\[\w+\])?\.(?:size|length)\(\)$|^\d+$/.test(value))
        bounds.set(name, resolve(value, child))
      else if (
        value &&
        value.endsWith('-1') &&
        !bounds.has(name) &&
        /^(?:\(int\))?\w+(?:\.(?:size|length)\(\))?-1$/.test(value)
      ) {
        const last = value.slice(0, -2)
        if (last.endsWith('()') || bounds.has(last)) ends.set(name, resolve(last, child))
      } else if (bounds.has(name)) fail(child, 'Unresolved value of ' + name + '.')
      if (value && vectors.has(value)) fail(child, 'Use an explicit vector type for copies.')
      add(child, 'Scalar setup', one)
    }
  }
  function access(node: Node, name: string, table: Table) {
    const dim = loops.at(-1)?.dim
    if (!dim || loops.length !== 1 || (table.dim && table.dim !== dim))
      fail(node, 'Map size requires one independent input scan.')
    if (!table.dim) allocate(node, 'Up to one key per element in ' + name, [dim])
    table.dim = dim
    if (table.hash) add(node, 'Hash access', () => 20)
    else
      add(
        node,
        'Ordered lookup',
        (n, m) => 5 * Math.max(1, Math.ceil(Math.log2(dimensions[dim].size(n, m)))),
        [dim === 'n' ? 'log n' : 'log m'],
      )
    const parent = compact(node.parent!)
    if (node.name === 'SubscriptExpression' && /^(?:\+\+)|(?:\+\+|\+=1)$/.test(parent)) {
      const key = compact(node).slice(name.length + 1, -1)
      const input = loops[0]
      const indexed = /^\w+\[(\w+)\]$/.exec(key)
      if (dim === 'n' && (input.range ? key === input.index : indexed?.[1] === input.index)) counting = true
    }
  }

  function visit(node: Node) {
    const kind = node.name
    if (kind === 'FunctionDefinition' && node.from === helper?.node.from) return
    if (kind === 'WhileStatement') {
      if (adjacency.size && !loops.length) {
        const walk = breadthFirst(node, compact)
        const entries = walk && adjacency.get(walk.adjacency)
        if (
          !walk ||
          !entries ||
          buffers.get(walk.queue) !== 'queue' ||
          vectors.get(walk.seen) !== dimensions.n
        )
          fail(node, 'Cannot verify a single enqueue per vertex.')
        bfs = true
        allocate(node, 'Queue with at most n marked vertices', ['n'])
        add(node, 'BFS visits and vertex setup', (n) => 6 * n, ['n'])
        add(node, 'BFS neighbor scans', (_, m) => 5 * entries * m!, ['m'])
        return
      }
      if (!pointers.size) return visitBinarySearch(node)
      const pass = listPass(node, pointers, compact)
      if (!pass || loops.length)
        fail(node, 'Cannot establish bounded list traversal. Check pointer progress.')
      listMethod = pass.method
      loops.push({ index: '', dim: 'n', size: pass.half ? (n) => Math.floor(n / 2) : dimensions.n.size })
      add(node, pass.label, () => 5)
      visit(node.lastChild!)
      loops.pop()
      return
    }
    if (kind === 'CompoundStatement') {
      if (treeRoot && node.parent?.name === 'FunctionDefinition') {
        const walk = treeWalk(node, treeRoot, fn, compact)
        if (!walk) fail(node, 'Unsupported tree recursion. Expected a null guard and one visit per child.')
        allocate(node, 'Call stack follows tree height h, up to n frames on a skewed tree.', ['n'])
        add(node, 'Depth-first traversal · n nodes and n + 1 null checks', (n) => 5 * n + n + 1, ['n'])
        if (walk.locals) add(node, 'Local setup per visited node', (n) => walk.locals * n, ['n'])
        return
      }
      let returned = false
      for (const child of children(node)) {
        if (['{', '}', 'LineComment', 'BlockComment'].includes(child.name)) continue
        if (returned) fail(child, 'Unreachable code after return. Keep one approach in the function.')
        visit(child)
        if (child.name === 'ReturnStatement') returned = true
      }
      return
    }
    if (kind === 'ForStatement' || kind === 'ForRangeLoop') return visitLoop(node)
    if (kind === 'ParameterDeclaration') {
      const pointer = /^(?:const)?(ListNode|TreeNode)\*(\w+)$/.exec(compact(node))
      if (pointer) {
        if (node.parent!.getChildren('ParameterDeclaration').length !== 1)
          fail(node, 'Expected one input list or tree.')
        if (pointer[1] === 'TreeNode') treeRoot = pointer[2]
        else pointers.add(pointer[2])
        return
      }
      if (/^(?:int|size_t)\s+(?:n|numCourses|numNodes|vertices)$/.test(text(node).trim())) {
        vertexCount = true
        bounds.set(compact(node).replace(/^(int|size_t)/, ''), dimensions.n)
      }
      const matrix = /^(?:const)?vector<vector<(?:int|char|longlong)>>(&?)(\w+)$/.exec(compact(node))
      if (matrix) {
        if (vectors.size) fail(node, 'A matrix needs both input dimensions.')
        if (
          vertexCount &&
          /^(trust|edges|roads|prerequisites|connections|dislikes|relations)$/i.test(matrix[2])
        ) {
          edgeList = true
          vectors.set(matrix[2], dimensions.m)
          if (!matrix[1]) {
            allocate(node, 'Copied edge pairs', ['m'])
            add(node, 'Edge pair copy', (_, m) => 6 * m!, ['m'])
          }
          return
        }
        matrices.add(matrix[2])
        vectors.set(matrix[2], dimensions.n)
        if (!matrix[1]) {
          allocate(node, 'Matrix copied by value', ['n', 'm'])
          add(node, 'Matrix copy', (n, m) => 3 * n * m!, ['n', 'm'])
        }
        return
      }
      const match = /^(?:const)?(?:string|vector<(?:int|longlong|char|bool)>)(&?)(\w+)$/.exec(compact(node))
      if (match) {
        if (vectors.size >= 2) fail(node, 'Only two independent input sizes are supported.')
        const bound = vectors.size === 0 ? dimensions.n : dimensions.m
        vectors.set(match[2], bound)
        if (!match[1]) {
          allocate(node, 'Input copied by value', [bound.dim!])
          add(node, 'Parameter copy', (n, m) => 3 * bound.size(n, m), [bound.dim!])
        }
      } else if (!/^(?:const\s+)?(?:int|long|size_t|bool|double|float|char)\b/.test(text(node)))
        fail(node, 'Unsupported parameter type.')
    }
    if (kind === 'Declaration' && declaration(node)) return
    if (kind === 'CallExpression') {
      const call = compact(node.firstChild!)
      const [name, method] = call.split('.')
      const table = tables.get(name)
      if (call === fn) fail(node, 'Recursion requires a recurrence. No runtime estimate.')
      if (helper && call === helper.name) {
        const args = /^\((\w+),(\w+),(\w+)\)$/.exec(compact(node.getChild('ArgumentList')!))
        if (
          !args ||
          !matrices.has(args[1]) ||
          loops.length !== 2 ||
          loops[0].index !== args[2] ||
          loops[1].index !== args[3] ||
          floodScan ||
          loops[0].dim !== 'n' ||
          loops[1].dim !== 'm'
        )
          fail(node, 'Expected a single flood fill site inside a rectangular grid scan.')
        floodScan = true
        add(
          helper.node,
          'Mark once per cell and check four neighbors',
          (n, m) => 9 * n * m!,
          ['n', 'm'],
          true,
        )
        allocate(helper.node, 'Recursive flood fill may follow a path through the whole grid', ['n', 'm'])
        return
      }
      if (['accumulate', 'min_element', 'max_element', 'reverse'].includes(call)) {
        const scan = /^\w+\((\w+)\.begin\(\),\1\.end\(\)(?:,\w+)?\)$/.exec(compact(node))
        if (!scan) fail(node, 'Only full sequence scans are supported.')
        const bound = arraySize(scan[1], node)
        add(node, call, (n, m) => 3 * bound.size(n, m), bound.dim ? [bound.dim] : [])
      } else if (call === 'sort') {
        const match = /^sort\((\w+)\.begin\(\),\1\.end\(\)\)$/.exec(compact(node))
        if (!match) fail(node, 'Only comparison sort over a full vector is modeled.')
        const bound = arraySize(match[1], node)
        const d = bound.dim
        sorting = true
        allocate(node, 'Typical sort stack', d ? [d === 'n' ? 'log n' : 'log m'] : [])
        add(
          node,
          'Comparison sort',
          (n, m) => {
            const size = bound.size(n, m)
            return size <= 1 ? 0 : 8 * size * Math.log2(size)
          },
          d ? [d, d === 'n' ? 'log n' : 'log m'] : [],
        )
      } else if (table && ['count', 'find', 'insert', 'erase'].includes(method)) access(node, name, table)
      else if (
        buffers.has(name) &&
        [
          'push',
          'push_back',
          'push_front',
          'pop',
          'pop_back',
          'pop_front',
          'top',
          'front',
          'back',
          'empty',
        ].includes(method)
      ) {
        if (method.startsWith('push')) {
          const factors = loops.flatMap((loop) => (loop.dim ? [loop.dim] : []))
          allocate(node, buffers.get(name) + ' ' + name, factors)
        }
        if (!loops.length) add(node, 'Buffer operation', one)
      } else if (
        !/^\w+(?:\[\w+\])?\.(?:begin|end|size|length|empty)\(\)$/.test(compact(node)) &&
        !['min', 'max', 'abs', 'swap', 'tolower', 'toupper', 'isalnum', 'isdigit'].includes(call)
      )
        fail(node, 'Unknown call “' + call.slice(0, 40) + '”. Inline its work.')
    }
    if (kind === 'SubscriptExpression') {
      const name = compact(node.firstChild!)
      const table = tables.get(name)
      if (table) access(node, name, table)
    }
    if (kind === 'AssignmentExpression' || kind === 'UpdateExpression') {
      const lhs = compact(node)
        .replace(/^(\+\+|--)/, '')
        .match(/^(\w+)(?![\w\[])/)?.[1]
      if (lhs && (loops.some((l) => l.index === lhs || l.limit === lhs) || vectors.has(lhs)))
        fail(node, 'A bound, input or loop index changes during analysis.')
      if (lhs) {
        bounds.delete(lhs)
        ends.delete(lhs)
      }
    }
    if (
      kind === 'IfStatement' &&
      loops.length === 2 &&
      loops[1].triangular &&
      !loops[1].diagonal &&
      loops[1].dim === 'n'
    ) {
      const [i, j] = loops.map((l) => l.index)
      const condition = compact(node.getChild('ConditionClause')!)
      const match = /^\((\w+)\[(\w+)\]\+\1\[(\w+)\]==\w+\)$/.exec(condition)
      if (match && match[2] === i && match[3] === j && compact(node).includes('return{' + i + ',' + j + '};'))
        pair = true
    }
    for (const child of children(node)) visit(child)
  }
  visit(tree.topNode)
  if (!terms.length) throw Error('No modeled work found. Include the loop or function body.')
  const hash = [...tables.values()].some((t) => t.hash && t.dim)
  function identifyMethod() {
    if (floodScan) return 'Grid flood fill'
    if (treeRoot) return 'Depth-first tree traversal'
    if (listMethod) return listMethod
    if (bfs) return 'Breadth-first graph traversal'
    if (edgeList) return 'Graph edge list'
    if (tableScan) return '2D table'
    if (binary) return 'Binary search'
    if (sorting) return 'Comparison sort'
    if (pair && !tables.size) return 'Pair search'
    if (complement) return 'Complement hashing'
    if (voting) return 'Boyer–Moore voting'
    if (counting && tables.size === 1) return hash ? 'Hash counting' : 'Ordered map counting'
    if (triangle) return 'Triangular loop'
    if ([...tables.values()].some((t) => t.set)) return hash ? 'Hash set' : 'Ordered set'
    if (tables.size) return 'Map operations'
    if (buffers.size) return 'Buffer scan'
    if (matrices.size) return 'Matrix traversal'
    if (terms.some((t) => t.label === 'Loop iterations'))
      return order(terms.map((t) => t.factors)) === 'O(n)' ? 'Linear scan' : 'Bounded loops'
    return 'Bounded work'
  }
  return {
    method: identifyMethod(),
    expected: hash,
    terms,
    allocations,
    time: order(terms.map((t) => t.factors)),
    space: treeRoot ? 'O(h)' : order(allocations.map((a) => a.factors)),
  }
}
