import { describe, expect, it } from 'vitest'
import { runJob } from '../src/analysis'
import { parseConstraints } from '../src/constraints'
import { detectedSizes } from '../src/sizes'

const run = (body: string, m?: number) =>
  runJob({
    id: 1,
    slug: 'unlisted',
    code: 'class Solution {public:\n' + body + '\n};',
    settings: { n: 10, m, cases: 1, rate: 100, seconds: 1 },
  })
const lcs =
  'int longestCommonSubsequence(string a,string b){int n=a.size();int m=b.size();vector<vector<int>> dp(n+1,vector<int>(m+1));for(int i=1;i<=n;++i)for(int j=1;j<=m;++j)dp[i][j]=a[i-1]==b[j-1]?1+dp[i-1][j-1]:max(dp[i-1][j],dp[i][j-1]);return dp[n][m];}'
const reverse =
  'ListNode* reverseList(ListNode* head){ListNode* prev=nullptr;while(head){ListNode* next=head->next;head->next=prev;prev=head;head=next;}return prev;}'
const depth =
  'int maxDepth(TreeNode* root){if(!root)return 0;return 1+max(maxDepth(root->left),maxDepth(root->right));}'
const judge =
  'int findJudge(int n,vector<vector<int>>& trust){vector<int> degree(n+1);for(auto &e:trust){degree[e[0]]--;degree[e[1]]++;}for(int i=1;i<=n;i++)if(degree[i]==n-1)return i;return -1;}'
const bfs =
  'bool validPath(int n,vector<vector<int>>& edges,int source,int destination){vector<vector<int>> adj(n);for(auto& e:edges){adj[e[0]].push_back(e[1]);adj[e[1]].push_back(e[0]);}vector<int> seen(n);queue<int> q;seen[source]=1;q.push(source);while(!q.empty()){int u=q.front();q.pop();if(u==destination)return true;for(int v:adj[u])if(!seen[v]){seen[v]=1;q.push(v);}}return false;}'

describe('structured C++ traversals', () => {
  it('accepts scalar arithmetic during pointer walks but rejects pointer rewiring', () => {
    const scan = 'int f(ListNode* p){int x=0;while(p){x=2*x+p->val;p=p->next;}return x;}'
    expect(run(scan).report?.current.time).toBe('O(n)')
    expect(run(scan.replace('x=2*x+p->val;', '*p=*p;')).report).toBeUndefined()
    const update = depth.replace('return 1+', 'if(root->left)root->left->val+=2*root->val;return 1+')
    expect(run(update).report?.current.space).toBe('O(h)')
    expect(run(update.replace('root->left->val+=2*root->val', 'root->left=root')).report).toBeUndefined()
  })
  it('maps node-count wording and the number of edges in a tree', () => {
    expect(detectedSizes(parseConstraints('Constraints:\nThe number of the nodes is in [0, 10^4].'))).toEqual(
      { n: 10000 },
    )
    expect(
      detectedSizes(
        parseConstraints('Constraints:\n3 <= n <= 10^5\nedges.length == n - 1\nedges[i].length == 2'),
      ),
    ).toEqual({ n: 100000, m: 99999 })
    expect(
      detectedSizes(
        parseConstraints(
          'Constraints:\n1 <= n <= 2 * 10^5\n0 <= edges.length <= min(n * (n - 1) / 2, 2 * 10^5)\nedges[i].length == 2',
        ),
      ),
    ).toEqual({ n: 200000, m: 200000 })
  })
  it('charges flood fill over the whole grid only when visited cells are marked before descent', () => {
    const code = `int numIslands(vector<vector<char>>& grid){int total=0;for(int i=0;i<grid.size();i++)for(int j=0;j<grid[i].size();j++)if(grid[i][j]=='1'){++total;flood(grid,i,j);}return total;} void flood(vector<vector<char>>& grid,int r,int c){if(r<0||c<0||r>=grid.size()||c>=grid[r].size()||grid[r][c]!='1')return;grid[r][c]='0';flood(grid,r-1,c);flood(grid,r+1,c);flood(grid,r,c-1);flood(grid,r,c+1);}`
    const result = run(code, 20).report?.current
    expect(result).toMatchObject({ method: 'Grid flood fill', time: 'O(n m)', space: 'O(n m)' })
    expect(result?.lines.find((line) => line.label.startsWith('Mark once'))?.units).toBe(1800)
    expect(run(code.replace("grid[r][c]='0';", ''), 20).report).toBeUndefined()
  })
  it('counts padded table cells, temporary row, input copies and both loops once', () => {
    const result = run(lcs, 20).report?.current
    expect(result).toMatchObject({ time: 'O(n m)', space: 'O(n m)', units: 1900 })
    expect(result?.lines.find((line) => line.label.startsWith('Table initialization'))?.units).toBe(
      3 * 12 * 21,
    )
    expect(run(lcs).symbolic?.time).toBe('O(n m)')
    expect(run(lcs).report).toBeUndefined()
  })
  it('requires a saved successor before reversal', () => {
    expect(run(reverse).report?.current).toMatchObject({ time: 'O(n)', space: 'O(1)', units: 61 })
    expect(run(reverse.replace('head=next', 'head=prev')).error).toMatch(/progress/)
  })
  it('recognizes a half scan and bounds cycle detection by a full pass', () => {
    expect(
      run(
        'ListNode* middleNode(ListNode* head){ListNode* slow=head;ListNode* fast=head;while(fast && fast->next){slow=slow->next;fast=fast->next->next;}return slow;}',
      ).report?.current.units,
    ).toBe(27)
    expect(
      run(
        'bool hasCycle(ListNode* head){ListNode *slow=head;ListNode *fast=head;while(fast && fast->next){slow=slow->next;fast=fast->next->next;if(slow==fast)return true;}return false;}',
      ).report?.current.units,
    ).toBe(52)
  })
  it('models stack height separately from the number of nodes', () => {
    expect(run(depth).report?.current).toMatchObject({ time: 'O(n)', space: 'O(h)', units: 61 })
    expect(
      run(
        'int minDepth(TreeNode* root){if(!root)return 0;int l=minDepth(root->left);int r=minDepth(root->right);if(!l||!r)return 1+l+r;return 1+min(l,r);}',
      ).report?.current.units,
    ).toBe(81)
    expect(
      run(
        'TreeNode* invertTree(TreeNode* root){if(!root)return nullptr;swap(root->left,root->right);invertTree(root->left);invertTree(root->right);return root;}',
      ).report?.current.space,
    ).toBe('O(h)')
  })
  it.each([
    depth.replace('root->left', 'root'),
    depth.replace('root->left', 'root->right'),
    depth.replace('if(!root)return 0;', ''),
    depth.replace('max(', 'helper('),
    depth.replace('return 1+', 'root->left=root;return 1+'),
  ])('rejects an unproven tree walk', (code) => {
    expect(run(code).error).toMatch(/recursion/)
  })
  it('maps edge pairs to m and counts each vertex and edge once', () => {
    const page = parseConstraints(
      'Constraints:\n1 <= n <= 1000\n0 <= trust.length <= 10^4\ntrust[i].length == 2',
    )
    expect(detectedSizes(page)).toMatchObject({ n: 1000, m: 10000 })
    expect(run(judge, 20).report?.current).toMatchObject({ time: 'O(n + m)', space: 'O(n)', units: 184 })
    expect(run(judge).report).toBeUndefined()
  })
  it('counts the two adjacency entries per undirected edge and requires visited marking', () => {
    const result = run(bfs, 20).report?.current
    expect(result).toMatchObject({ time: 'O(n + m)', space: 'O(n + m)' })
    expect(result?.lines.find((line) => line.label.includes('neighbor scans'))?.units).toBe(200)
    expect(run(bfs.replace('seen[v]=1;', ''), 20).report).toBeUndefined()
    expect(run(bfs.replace('{seen[v]=1;q.push(v);}', 'seen[v]=1;q.push(v);'), 20).report).toBeUndefined()
  })
})
