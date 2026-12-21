import type { SyntaxNode as Node } from '@lezer/common'

type Compact = (node: Node) => string

// A shared grid marked before descent bounds all calls across the outer scan.
// Each cell can expand once and each expansion makes four neighbor probes.
export function floodHelper(definition: Node, compact: Compact) {
  const signature = /^void(\w+)\(vector<vector<(char|int)>>&(\w+),int(\w+),int(\w+)\)\{/.exec(
    compact(definition),
  )
  if (!signature) return
  const [, name, type, grid, row, col] = signature
  const body = statements(definition.lastChild!).map(compact)
  if (body.length !== 6) return
  const cell = grid + '[' + row + '][' + col + ']'
  const bounds = [
    row + '<0',
    col + '<0',
    row + '>=' + grid + '.size()',
    col + '>=' + grid + '[' + row + '].size()',
  ]
  const one = type === 'char' ? "'1'" : '1'
  const zero = type === 'char' ? "'0'" : '0'
  const guard = 'if(' + bounds.join('||') + '||' + cell + '!=' + one + ')return;'
  if (body[0].replace(/[{}]/g, '') !== guard || body[1] !== cell + '=' + zero + ';') return
  const directions = [
    [row + '-1', col],
    [row + '+1', col],
    [row, col + '-1'],
    [row, col + '+1'],
  ]
  if (!directions.every(([r, c]) => body.includes(name + '(' + grid + ',' + r + ',' + c + ');'))) return
  return name
}

function statements(block: Node) {
  if (block.name !== 'CompoundStatement') return [block]
  const result: Node[] = []
  for (let child = block.firstChild; child; child = child.nextSibling) {
    if (!['{', '}', 'LineComment', 'BlockComment'].includes(child.name)) result.push(child)
  }
  return result
}

// A pass visits at most n nodes in a finite list. For Floyd's algorithm the
// first meeting is at most n iterations away, even if there is a cycle.
export function listPass(loop: Node, pointers: Set<string>, compact: Compact) {
  const condition = compact(loop.getChild('ConditionClause')!)
  const body = statements(loop.lastChild!).map(compact)
  const pair = /^\((\w+)&&\1->next\)$/.exec(condition)
  if (pair) {
    const fast = pair[1]
    const slow = /^(\w+)=\1->next;$/.exec(body[0])?.[1]
    if (
      !slow ||
      !pointers.has(slow) ||
      !pointers.has(fast) ||
      slow === fast ||
      body[1] !== fast + '=' + fast + '->next->next;'
    )
      return
    if (body.length === 2)
      return { method: 'Slow and fast pointers', label: 'Fast pointer on an acyclic list', half: true }
    const meeting = body[2]?.replace(/[{}]/g, '')
    if (
      body.length === 3 &&
      (meeting === 'if(' + slow + '==' + fast + ')returntrue;' ||
        meeting === 'if(' + fast + '==' + slow + ')returntrue;')
    )
      return { method: 'Slow and fast pointers', label: 'Slow and fast pointers until meeting', half: false }
    return
  }
  const cursor = /^\((\w+)(?:!=(?:nullptr|NULL|0))?\)$/.exec(condition)?.[1]
  if (!cursor || !pointers.has(cursor)) return
  const next = cursor + '->next'
  // Reversal must preserve the original successor before changing the link.
  const save = /^(?:ListNode\*|auto\*?)(\w+)=(\w+)->next;$/.exec(body[0])
  if (save && body.length === 4 && save[2] === cursor) {
    const prev = /^(\w+)->next=(\w+);$/.exec(body[1])?.[2]
    if (
      prev &&
      pointers.has(prev) &&
      new Set([cursor, prev, save[1]]).size === 3 &&
      body[1] === next + '=' + prev + ';' &&
      body[2] === prev + '=' + cursor + ';' &&
      body[3] === cursor + '=' + save[1] + ';'
    )
      return { method: 'Linked list reversal', label: 'Reverse links on an acyclic list', half: false }
  }
  if (body.pop() !== cursor + '=' + next + ';') return
  // Only allow scalar work before the unconditional advance.
  if (
    body.some(
      (s) =>
        s.includes('->next') ||
        /(^|[^\w)\]])\*/.test(s) ||
        /continue|break|goto/.test(s) ||
        [...pointers].some((p) => s.includes(p + '=') || s.includes(p + '++') || s.includes('++' + p)),
    )
  )
    return
  return { method: 'Linked list traversal', label: 'Forward traversal of an acyclic list', half: false }
}

// Accept one null-guarded recursion per child. No aliases, rewiring, or
// other unbounded calls may change the set of subtrees visited.
export function treeWalk(body: Node, root: string, fn: string, compact: Compact) {
  const [guard, ...rest] = statements(body)
  if (guard?.name !== 'IfStatement' || !rest.length) return
  const condition = compact(guard.getChild('ConditionClause')!)
  if (
    !['(!' + root + ')', '(' + root + '==nullptr)', '(' + root + '==NULL)', '(' + root + '==0)'].includes(
      condition,
    )
  )
    return
  const base = statements(guard.lastChild!)
  if (
    base.length !== 1 ||
    !/^return(?:0|1|true|false|nullptr|NULL)?;$/.test(compact(base[0])) ||
    guard.getChild('else')
  )
    return
  const branches = new Set<string>()
  let locals = 0
  let valid = true
  body.cursor().iterate((ref) => {
    const node = ref.node
    if (
      /^(ForStatement|ForRangeLoop|WhileStatement|UpdateExpression|GotoStatement|ContinueStatement|BreakStatement)$/.test(
        node.name,
      )
    )
      valid = false
    if (node.name === 'AssignmentExpression') {
      const lhs = compact(node.firstChild!)
      if (![root + '->val', root + '->left->val', root + '->right->val'].includes(lhs)) valid = false
    }
    if (node.name === 'Declaration') {
      if (!/^(?:int|bool|longlong)\w+=/.test(compact(node))) valid = false
      locals += node.getChildren('InitDeclarator').length
    }
    if (node.name !== 'CallExpression') return
    const call = compact(node.firstChild!)
    if (call === fn) {
      const arg = compact(node.getChild('ArgumentList')!)
      if (!['(' + root + '->left)', '(' + root + '->right)'].includes(arg) || branches.has(arg)) valid = false
      branches.add(arg)
    } else if (call === 'swap') {
      // Exchanging siblings before either descent still visits disjoint subtrees.
      if (
        node.parent?.from !== rest[0].from ||
        compact(node) !== 'swap(' + root + '->left,' + root + '->right)'
      )
        valid = false
    } else if (!['min', 'max', 'abs'].includes(call)) valid = false
  })
  if (valid && branches.size === 2) return { locals }
}

// Prove the queue bound by matching a single seed and a visited mark before
// every enqueue. Each adjacency entry is then examined at most once.
export function breadthFirst(loop: Node, compact: Compact) {
  const condition = compact(loop.getChild('ConditionClause')!)
  const queue = /^\(!(\w+)\.empty\(\)\)$/.exec(condition)?.[1]
  if (!queue || loop.parent?.name !== 'CompoundStatement') return
  const before = statements(loop.parent)
    .filter((s) => s.to <= loop.from)
    .map(compact)
  const push = /^(\w+)\.push\((\w+)\);$/.exec(before.at(-1) ?? '')
  const mark = /^(\w+)\[(\w+)\]=(1|true);$/.exec(before.at(-2) ?? '')
  if (!push || !mark || push[1] !== queue || push[2] !== mark[2]) return
  const seen = mark[1]
  const nodes = statements(loop.lastChild!)
  const body = nodes.map(compact)
  const front = /^(?:int|auto)(\w+)=(\w+)\.front\(\);$/.exec(body[0])
  if (!front || front[2] !== queue || body[1] !== queue + '.pop();') return
  const u = front[1]
  if (body.length === 4 && !new RegExp('^if\\(' + u + '==\\w+\\)\\{?returntrue;\\}?$').test(body[2])) return
  if (body.length !== 3 && body.length !== 4) return
  const scan = nodes.at(-1)!
  if (scan.name !== 'ForRangeLoop') return
  const neighbor = /^for\((?:int|auto)(\w+):(\w+)\[(\w+)\]\)/.exec(compact(scan))
  if (!neighbor || neighbor[3] !== u) return
  const v = neighbor[1]
  const flag = seen + '[' + v + ']'
  const guarded = statements(scan.lastChild!)
  if (guarded.length !== 1 || guarded[0].name !== 'IfStatement') return
  if (
    compact(guarded[0]) !==
    'if(!' + flag + '){' + flag + '=' + mark[3] + ';' + queue + '.push(' + v + ');}'
  )
    return
  return { queue, seen, adjacency: neighbor[2] }
}
