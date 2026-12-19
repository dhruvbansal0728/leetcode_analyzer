// Chrome for Testing, with an isolated temporary profile. All exercise pages are synthetic.
import assert from 'node:assert/strict'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'

const dist = path.resolve('dist')
const vs = path.resolve('node_modules/monaco-editor/min/vs')
const fixture = (slug) => JSON.parse(readFileSync(path.resolve('src/catalog', slug + '.json'), 'utf8'))
const two = fixture('two-sum')
const majority = fixture('majority-element')

function practicePage(source, description = '') {
  // The solution extends beyond Monaco's virtualized viewport. The first model is unrelated.
  const code = 'class Solution {\npublic:\n' + '// offscreen\n'.repeat(45) + source + '\n};'
  return `<!doctype html><meta charset="utf-8"><title>Offline fixture</title>
    <section data-track-load="description_content">${description}</section>
    <aside>Constraints: 1 &lt;= n &lt;= 999999999</aside>
    <div id="solution" style="width:600px;height:180px"></div>
    <script src="/vs/loader.js"></script>
    <script>
      require.config({ paths: { vs: '/vs' } });
      require(['vs/editor/editor.main'], () => {
        monaco.editor.createModel('int unrelated = 42;', 'cpp');
        window.solutionEditor = monaco.editor.create(document.getElementById('solution'), {
          value: ${JSON.stringify(code)}, language: 'cpp', minimap: {enabled:false}
        });
      });
    </script>`
}
const context = await chromium.launchPersistentContext('', {
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  headless: true,
  args: [
    '--enable-unsafe-extension-debugging',
    '--disable-extensions-except=' + dist,
    '--load-extension=' + dist,
  ],
})

async function until(check, label) {
  for (let i = 0; i < 100; i++) {
    const value = await check()
    if (value) return value
    await delay(50)
  }
  throw Error('Timed out waiting for ' + label)
}

// A side panel is a separate Chrome target, outside Playwright's ordinary tabs.
async function attach(browser, targetId) {
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: false })
  let seq = 0
  return function send(method, params = {}) {
    const id = ++seq
    return new Promise((resolve, reject) => {
      function receive(event) {
        if (event.sessionId !== sessionId) return
        const msg = JSON.parse(event.message)
        if (msg.id !== id) return
        browser.off('Target.receivedMessageFromTarget', receive)
        if (msg.error) reject(Error(msg.error.message))
        else resolve(msg.result)
      }
      browser.on('Target.receivedMessageFromTarget', receive)
      browser
        .send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) })
        .catch(reject)
    })
  }
}

try {
  const worker =
    context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 8000 }))
  const page = context.pages()[0]
  const browser = await context.browser().newBrowserCDPSession()
  const id = new URL(worker.url()).host
  const unexpected = []
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === 'https://leetcode.com' && url.pathname.startsWith('/vs/')) {
      const file = path.resolve(vs, url.pathname.slice(4))
      assert.ok(file.startsWith(vs + path.sep))
      return route.fulfill({ path: file })
    }
    if (!route.request().isNavigationRequest()) {
      unexpected.push(route.request().url())
      return route.abort()
    }
    if (url.pathname.includes('/contains-duplicate/')) {
      return route.fulfill({
        contentType: 'text/html',
        body: practicePage(
          'bool containsDuplicate(vector<int>& a) { for(int i=0;i<a.size();++i) for(int j=i+1;j<a.size();++j) if(a[i]==a[j]) return true; return false; }',
          '<p>Check for repeated values.</p><p><strong>Constraints:</strong></p><ul><li><code>1 &lt;= nums.length &lt;= 10<sup>5</sup></code></li><li>-10<sup>9</sup> ≤ nums[i] ≤ 10<sup>9</sup></li></ul>',
        ),
      })
    }
    if (url.pathname.includes('/binary-subarrays-with-sum/')) {
      return route.fulfill({
        contentType: 'text/html',
        body: practicePage(
          'int count(vector<int>& a, int goal){int total=0; for(int i=0;i<a.size();i++){int sum=0;for(int j=i;j<a.size();j++){sum+=a[j];if(sum==goal)total++;}}return total;}',
          url.pathname.endsWith('description/')
            ? '<p>Constraints:</p><ul><li>1 ≤ a.length ≤ 18000</li></ul>'
            : '',
        ),
      })
    }
    if (url.pathname.includes('/new-exercise-123/')) {
      return route.fulfill({
        contentType: 'text/html',
        body: practicePage(
          'int search(vector<int>& a, int target){for(int i=0;i<a.size();++i) if(a[i]==target) return i;return -1;}',
          '<p>Find the index of a target in a sorted array.</p><p>Constraints:</p><ul><li>-100 ≤ target ≤ 100</li></ul>',
        ),
      })
    }
    const body = url.pathname.startsWith('/problems/')
      ? practicePage(url.pathname.includes('majority-element') ? majority.example : two.example)
      : '<title>Offline fixture</title>'
    return route.fulfill({ body, contentType: 'text/html' })
  })
  await context.setOffline(true)
  const cached = (slug) =>
    worker.evaluate(async (slug) => {
      const key = 'tlescope.auto.v1.' + slug
      return (await chrome.storage.local.get(key))[key]
    }, slug)
  const binarySlug = 'binary-subarrays-with-sum'
  // No toolbar click or side panel yet.
  await page.goto('https://leetcode.com/problems/binary-subarrays-with-sum/description/')
  await until(
    async () => (await cached(binarySlug)) === JSON.stringify({ n: 18000 }),
    'closed-panel auto-save',
  )
  await page.evaluate(() => history.pushState(null, '', '/problems/some-other-exercise/'))
  await delay(1600)
  assert.equal(await cached('some-other-exercise'), undefined)
  await page.goto('https://leetcode.com/problems/binary-subarrays-with-sum/solutions/')
  await delay(1500)
  assert.equal(await cached(binarySlug), JSON.stringify({ n: 18000 }))
  await page.goto('https://leetcode.com/problems/two-sum/')
  const tabs = await browser.send('Target.getTargets', { filter: [{ type: 'tab' }] })
  const clickAction = () =>
    browser.send('Extensions.triggerAction', { id, targetId: tabs.targetInfos[0].targetId })
  await clickAction()
  const panel = await until(
    async () =>
      (await browser.send('Target.getTargets')).targetInfos.find(
        (t) => t.url === 'chrome-extension://' + id + '/index.html',
      ),
    'side panel',
  )
  const send = await attach(browser, panel.targetId)
  await send('Network.enable')
  await send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  })
  await send('Page.reload')
  await delay(250)
  async function read(expression) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true })
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception.description)
    return r.result.value
  }
  const visible = async (text) => {
    try {
      await until(() => read('document.body.innerText.includes(' + JSON.stringify(text) + ')'), text)
    } catch (error) {
      console.error(await read('document.body.innerText.slice(-1600)'))
      throw error
    }
  }
  const click = (selector) => read('document.querySelector(' + JSON.stringify(selector) + ').click()')
  const noEstimate = async () => assert.equal(await read('!!document.querySelector(".runtime")'), false)
  await visible('250,025,002')
  await visible('6,325')
  await visible('Live · Read only')
  await visible('Recommended approach')
  await visible('Complement hashing')
  assert.equal(await read('document.querySelector(".cm-content").isContentEditable'), false)
  assert.equal(await read('navigator.onLine'), false)
  await click('.advice button')
  await visible('650,002')
  await click('nav button:nth-child(3)')
  for (const label of ['Hint 2', 'Dry run', 'Complement hashing']) {
    await click('.primary')
    await visible(label)
  }
  await click('header button')
  await send('Emulation.setDeviceMetricsOverride', {
    width: 300,
    height: 680,
    mobile: false,
    deviceScaleFactor: 1,
  })
  assert.equal(await read('document.documentElement.scrollWidth <= innerWidth'), true)
  await read('document.querySelector("select").focus()')
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
  assert.equal(await read('document.activeElement.tagName'), 'SUMMARY')
  const changeCode = (code) => page.evaluate((value) => window.solutionEditor.setValue(value), code)
  const changeLanguage = (lang) =>
    page.evaluate((id) => window.monaco.editor.setModelLanguage(window.solutionEditor.getModel(), id), lang)
  const hash = `class Solution {
    public:
    vector<int> twoSum(vector<int>& nums, int target) {
      unordered_map<int,int> m;
      for(int i=0;i<nums.size();i++){
        int rem = target-nums[i];
        if(m.find(rem)!=m.end()) return {m[rem],i};
        m[nums[i]]=i;
      }
      return {};
    }
  };`
  await changeCode(hash)
  await visible('Already using the recommended approach')
  await visible('660,001')
  await page.evaluate(() => {
    const extra = document.createElement('div')
    extra.style.cssText = 'width:300px;height:140px'
    document.body.appendChild(extra)
    window.extraEditor = window.monaco.editor.create(extra, { language: 'cpp', value: 'int x = 1;' })
    window.solutionEditor.getDomNode().ownerDocument.activeElement.blur()
  })
  await visible('More than one editor')
  await noEstimate()
  await page.evaluate(() => window.extraEditor.updateOptions({ readOnly: true }))
  await visible('660,001')
  await page.evaluate(() => {
    window.extraEditor.dispose()
    window.monacoApi = window.monaco
    window.monaco = undefined
  })
  await visible('Waiting for the LeetCode editor')
  await noEstimate()
  await page.evaluate(() => {
    window.monaco = { editor: { getModels: () => window.monacoApi.editor.getModels() } }
  })
  await visible('660,001')
  await page.evaluate(() => {
    window.monaco = window.monacoApi
  })
  await changeLanguage('python')
  await visible('Select C++')
  await noEstimate()
  await changeLanguage('cpp')
  await visible('660,001')
  await changeCode('')
  await visible('Start writing C++')
  await noEstimate()
  await changeCode(hash)
  await visible('660,001')
  await click('.source-mode button:last-child')
  await visible('User entry')
  await visible('660,001')
  await click('button[aria-label="Clear draft"]')
  await read('document.querySelector(".cm-content").focus()')
  await send('Input.insertText', { text: 'for(int i=0;i<n;++i) helper(i);' })
  await visible('Unknown call')
  await noEstimate()
  assert.equal(await page.evaluate(() => window.solutionEditor.getValue()), hash)
  await click('.source-mode button:first-child')
  await visible('660,001')
  await click('.source-mode button:last-child')
  await visible('Unknown call')
  await click('button[aria-label="Restore example"]')
  await visible('250,025,002')
  await click('.settings summary')
  async function input(label, value) {
    await read(`(() => {
      const el = document.querySelector('input[aria-label="${label}"]')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '${value}')
      el.dispatchEvent(new Event('input', {bubbles: true}))
    })()`)
  }
  await input('Cases', '0')
  await visible('positive whole')
  await noEstimate()
  await input('Cases', '1')
  await input('Budget (s)', '')
  await visible('Work only.')
  await noEstimate()
  await input('Budget (s)', '1')
  await input('Maximum n', '1e3')
  await visible('Low risk')
  await input('Maximum n', '5000')
  await noEstimate()
  await visible('Medium risk')
  await page.goto('https://leetcode.com/problems/majority-element/')
  await visible('Ordered map counting')
  await visible('Boyer–Moore voting')
  await visible('4,250,000')
  assert.equal(await read('document.documentElement.scrollWidth <= innerWidth'), true)
  await click('.facts summary')
  await click('.facts input')
  await visible('Ordered map counting')
  await click('nav button:nth-child(2)')
  await visible('second pass')
  await page.goto('https://leetcode.com/problems/contains-duplicate/description/?envType=study-plan')
  await visible('n = 100,000')
  await visible('Triangular loop')
  await visible('High risk')
  await visible('Hash set')
  await visible('Low TLE risk')
  await click('.facts summary')
  await visible('nums.length <= 10^5')
  await click('.settings summary')
  await input('Maximum n', '100')
  await visible('Low risk')
  await page.evaluate(() => (document.querySelector('li code').textContent = '1 ≤ nums.length ≤ 20000'))
  await visible('nums.length <= 20000')
  await until(
    async () => (await cached('contains-duplicate')) === JSON.stringify({ n: 20000 }),
    'page size wins over manual scenario',
  )
  assert.equal(await read('document.querySelector("input").value'), '100')
  await click('.reset')
  await visible('n = 20,000')
  await visible('High risk')
  await changeCode(
    'bool f(vector<int>& a){unordered_set<int> seen;for(int x:a) if(!seen.insert(x).second)return true;return false;}',
  )
  await visible('500,000')
  await visible('Low risk')
  await page.goto('https://leetcode.com/problems/binary-subarrays-with-sum/description/')
  await visible('Solution reference · #930')
  await visible('Sliding Window')
  await visible('O(n) time · O(1) reported space')
  await visible('n = 18,000')
  await visible('High risk')
  await click('.settings summary')
  await visible('Auto-saved locally · n = 18,000')
  await page.evaluate(() => (document.querySelector('li').textContent = '1 ≤ a.length ≤ 50'))
  await visible('Auto-saved locally · n = 50')
  await visible('Low risk')
  await page.goto('https://leetcode.com/problems/binary-subarrays-with-sum/')
  await visible('n = 50 (saved)')
  await visible('Low risk')
  await click('.settings summary')
  await click('.forget')
  await visible('Maximum n unknown')
  await noEstimate()
  await visible('Solution reference · #930')
  await page.goto('https://leetcode.com/problems/binary-subarrays-with-sum/description/')
  await visible('n = 18,000')
  await click('.settings summary')
  await visible('Auto-save paused')
  await delay(1600)
  assert.equal(await cached(binarySlug), false)
  await click('.resume')
  await visible('Auto-saved locally · n = 18,000')
  await input('Maximum n', '888')
  await click('.save')
  await visible('Saved manually · n = 888')
  await page.goto('https://leetcode.com/problems/binary-subarrays-with-sum/')
  await visible('n = 888 (saved)')
  await page.goto('https://leetcode.com/problems/new-exercise-123/')
  await visible('Maximum n unknown')
  await visible('Linear scan')
  await visible('Binary search')
  await noEstimate()
  await page.evaluate(() => (document.querySelector('li').textContent = '1 ≤ a.length ≤ 3 × 10⁴'))
  await visible('n = 30,000')
  await visible('150,001')
  await until(
    async () => (await cached('new-exercise-123')) === JSON.stringify({ n: 30000 }),
    'unknown slug auto-save',
  )
  await click('.source-mode button:last-child')
  await visible('User entry')
  assert.equal(await read(`!!document.querySelector('[aria-label="Restore example"]')`), false)
  await page.goto('https://leetcode.com/contest/weekly/')
  await visible('Practice only')
  assert.equal(await read('!!document.querySelector(".editor")'), false)
  await page.goto('https://example.org/')
  await clickAction()
  await visible('STANDALONE PRACTICE')
  await visible('250,025,002')
  const other = await context.newPage()
  await other.bringToFront()
  await visible('Start a practice session')
  await noEstimate()
  assert.deepEqual(unexpected, [])
  console.log(
    'Offline Chrome side panel passed with Monaco, live edits, manual drafts, recommendations, database references, saved sizes, keyboard, navigation and tab reset.',
  )
} finally {
  await context.close()
}
