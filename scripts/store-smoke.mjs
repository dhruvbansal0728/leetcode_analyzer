import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { unzipSync } from 'fflate'
import { attach, until } from './chrome-panel.mjs'
import { practicePage, serveMonaco } from './practice-page.mjs'

const version = JSON.parse(readFileSync('package.json')).version
const edge = process.argv.includes('--edge')
const zip = unzipSync(readFileSync('release/TLEscope-' + (edge ? 'Edge-' : '') + version + '.zip'))
const dist = mkdtempSync(path.join(tmpdir(), 'tlescope-check-'))
const liveEditor = edge && process.argv.includes('--live-editor')
const live = liveEditor || process.argv.includes('--live')
const shots = process.argv.includes('--screenshots')
const manifest = JSON.parse(Buffer.from(zip['manifest.json']))
assert.deepEqual(manifest.permissions, edge ? ['activeTab', 'sidePanel', 'scripting'] : ['activeTab', 'sidePanel'])
assert.equal(manifest.content_scripts, undefined)
assert.equal(manifest.host_permissions, undefined)
const two = JSON.parse(readFileSync('src/catalog/two-sum.json'))
for (const [name, bytes] of Object.entries(zip)) {
  const file = path.resolve(dist, name)
  assert(file.startsWith(dist + path.sep))
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, bytes)
}
const context = await chromium.launchPersistentContext('', {
  ...(edge
    ? { channel: 'msedge' }
    : { executablePath: process.env.CHROME_PATH || chromium.executablePath() }),
  headless: !live,
  args: [
    '--enable-unsafe-extension-debugging',
    '--disable-extensions-except=' + dist,
    '--load-extension=' + dist,
  ],
})
try {
  const worker =
    context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 8000 }))
  const id = new URL(worker.url()).host
  const page = context.pages()[0]
  const browser = await context.browser().newBrowserCDPSession()
  if (!live) {
    await context.route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: edge && new URL(route.request().url()).pathname === '/problems/two-sum/description/'
          ? practicePage(two.example, `<p>Constraints:</p>
              <ul><li><code>2 ≤ nums.length ≤ 2 × 10<sup>3</sup></code></li>
              <li><code>-10<sup>9</sup> ≤ nums[i] ≤ 10<sup>9</sup></code></li></ul>
              <p id="invalid">1 ≤ target ≤ 999999</p><p id="other">n ≤ 3333</p>`)
          : '<title>Test</title><p>Constraints: 1 ≤ n ≤ 999999</p>',
      }),
    )
    if (edge) await serveMonaco(context)
    await context.setOffline(true)
  }
  const tabs = await browser.send('Target.getTargets', { filter: [{ type: 'tab' }] })
  const action = () =>
    browser.send('Extensions.triggerAction', { id, targetId: tabs.targetInfos[0].targetId })
  const trials = live ? (await import('./store-trials.mjs')).trials : []
  const url = (slug) => 'https://leetcode.com/problems/' + slug + '/description/'
  const initial = await page.goto(liveEditor ? url('two-sum') : live ? url(trials[0][0]) : 'https://example.org/', {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  })
  assert.equal(initial.status(), 200)
  await action()
  const panel = await until(
    async () =>
      (await browser.send('Target.getTargets')).targetInfos.find(
        (t) => t.url === 'chrome-extension://' + id + '/index.html',
      ),
    'side panel',
  )
  const send = await attach(browser, panel.targetId)
  const read = async (expression) => {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true })
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception.description)
    return response.result.value
  }
  const click = (selector) => read('document.querySelector(' + JSON.stringify(selector) + ').click()')
  const visible = async (text) => {
    try {
      await until(() => read('document.body?.innerText.includes(' + JSON.stringify(text) + ')'), text)
    } catch (error) {
      console.error(await read('document.body?.innerText.slice(0, 1400)'))
      throw error
    }
  }
  const type = async (selector, text) => {
    await read('document.querySelector(' + JSON.stringify(selector) + ').focus()')
    await send('Input.insertText', { text })
  }
  const checkProblem = async (slug, code, limits, expected) => {
    await action()
    await until(() => read('document.querySelector("select")?.value===' + JSON.stringify(slug)), slug)
    await visible('Paste your solution')
    await click('.facts summary')
    await type('textarea', limits)
    await click('.facts summary')
    await type('.cm-content', code)
    await until(
      () =>
        read(
          '!!document.querySelector(".badge") || !!document.querySelector(".notice") && !document.querySelector(".notice").textContent.includes("Analyzing")',
        ),
      'analysis',
    )
    const result = await read(
      '(' +
        function () {
          const text = (selector) => document.querySelector(selector)?.textContent
          return {
            slug: document.querySelector('select').value,
            sizes: [...document.querySelectorAll('.fields input')]
              .slice(0, 2)
              .map((i) => Number(i.value.replaceAll(',', ''))),
            band: text('.badge'),
            time: text('.metrics b'),
            space: text('.metrics div:nth-child(2) b'),
            method: text('.card h2'),
            error: text('.notice'),
          }
        }.toString() +
        ')()',
    )
    assert.equal(result.slug, slug)
    assert.deepEqual(result.sizes, expected)
    return result
  }
  const resize = (width, height, deviceScaleFactor = 1) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, mobile: false, deviceScaleFactor })
  async function checkEditor() {
    await visible('Connect editor')
    await visible('Paste your solution')
    assert.equal(await read('document.querySelector(".cm-content").textContent'), '')
    await click('.source-mode button:first-child')
    await visible('Live · Read only')
    await visible('250,025,002')
    assert.equal(await read('document.querySelector(".cm-content").isContentEditable'), false)
    await replaceSolution(two.solution)
    await visible('650,002')
    await visible('Already using the recommended approach')
    assert.equal(await read('JSON.stringify(localStorage)'), '{"tlescope.connectEditor":"on"}')
    await send('Page.reload')
    await visible('Live · Read only')
    await visible('650,002')
    await click('.source-mode button:last-child')
    await visible('User entry')
    await replaceSolution(two.example)
    await delay(1000)
    await visible('650,002')
    assert.equal(await read('localStorage.length'), 0)
    await send('Page.reload')
    await visible('Paste your solution')
    console.log('Edge editor passed opt-in, full C++ read, live changes, reconnect and Manual disconnect.')
  }
  async function replaceSolution(source) {
    if (!liveEditor) return page.evaluate((code) => window.solutionEditor.setValue(code), source)
    // Disposable signed-out profile. Type only the local example, without running or submitting it.
    await page.locator('.monaco-editor:not(.readonly) .view-lines:visible').click({ timeout: 15000 })
    await page.keyboard.press('Control+a')
    // Multiline keyboard input triggers Monaco's automatic closing braces.
    await page.keyboard.insertText('class Solution { public: ' + source.replace(/\s+/g, ' ') + ' };')
  }
  async function checkHighlights() {
    const select = (selector) => page.locator(selector).evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
    })
    const saved = () => read('localStorage.getItem("tlescope.auto.v1.two-sum")')
    await select('#other')
    await delay(1100)
    assert.equal(await saved(), null)
    await click('.highlight-limits input')
    await visible('Highlight the constraint lines')
    await delay(1100)
    assert.equal(await saved(), null, 'ignore pre-existing selections')
    await select('#invalid')
    await visible('No clear sizes found')
    assert.equal(await saved(), null)
    // Drag across the rendered lines, including the superscript in the first line.
    const first = await page.locator('section li code').first().boundingBox()
    const last = await page.locator('section li code').last().boundingBox()
    await page.mouse.move(first.x, first.y + first.height / 2)
    await page.mouse.down()
    await page.mouse.move(last.x + last.width + 2, last.y + last.height / 2, { steps: 12 })
    await page.mouse.up()
    await visible('2,000 (saved)')
    await visible('Low risk')
    assert.deepEqual(JSON.parse(await saved()), { n: 2000 })
    await select('#other')
    await delay(1200)
    assert.deepEqual(JSON.parse(await saved()), { n: 2000 })
    await send('Page.reload')
    await visible('2,000 (saved)')
    await visible('Using saved sizes')
    await click('.settings summary')
    await click('.forget')
    await visible('Highlight the constraint lines')
    await delay(1200)
    assert.equal(await saved(), null, 'forget must not recapture the old selection')
    await visible('250,025,002')
    await type('input[aria-label="Maximum n"]', '5')
    await visible('Selection paused')
    await select('section ul')
    await delay(1200)
    assert.equal(await saved(), null, 'a field override must pause capture')
    await click('.reset')
    await visible('Highlight the constraint lines')
    await click('.highlight-limits input')
    await select('#other')
    await delay(1100)
    assert.equal(await saved(), null)
    console.log('Edge selection passed opt-in, superscripts, risk changes, persistence, forget and opt-out.')
  }
  if (liveEditor) {
    await replaceSolution(two.example)
    await checkEditor()
  } else if (live) {
    let passed = 0
    for (const [slug, code, limits, sizes, time, space, band] of trials) {
      try {
        const response =
          slug === trials[0][0]
            ? initial
            : await page.goto(url(slug), { waitUntil: 'domcontentloaded', timeout: 25000 })
        if ([403, 429].includes(response.status())) {
          console.log('Site unavailable', response.status())
          break
        }
        assert.equal(response.status(), 200)
        await page.waitForFunction(
          () => document.title.includes('LeetCode') && !!document.querySelector('.monaco-editor'),
          null,
          { timeout: 15000 },
        )
        const result = await checkProblem(slug, code, limits, sizes)
        console.log(await page.title(), JSON.stringify(result))
        assert.deepEqual([result.time, result.space, result.band], [time, space, band + ' risk'])
        passed++
      } catch (e) {
        console.log(slug, e.message.slice(0, 230))
        if (page.isClosed()) break
      }
    }
    console.log(passed, '/', trials.length, 'live checks passed')
    assert.equal(passed, trials.length)
  } else {
    await visible('250,025,002')
    await resize(300, 680)
    assert(await read('document.documentElement.scrollWidth<=innerWidth'))
    if (shots) {
      mkdirSync('build/shots', { recursive: true })
      const shot = async (name, scrollTo) => {
        await resize(470, 720, 2)
        if (scrollTo) {
          const top = await read(
            'Math.floor(document.querySelector(' +
              JSON.stringify(scrollTo) +
              ').getBoundingClientRect().top + scrollY) - 8',
          )
          const bottom = await read(
            'Math.ceil(document.querySelector("footer").getBoundingClientRect().bottom + scrollY)',
          )
          await resize(470, bottom - top + 14, 2)
          await read('window.scrollTo(0,' + top + ')')
        }
        await delay(450)
        const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
        writeFileSync('build/shots/' + name + '.png', Buffer.from(data, 'base64'))
      }
      if (!(await read('!!document.querySelector(".dark")'))) await click('header button')
      await shot('analysis')
      await shot('chart', 'nav')
      await click('nav button:nth-child(2)')
      await shot('compare', '.settings')
      await click('header button')
      await read(
        "const chooser=document.querySelector('select');chooser.value='majority-element';chooser.dispatchEvent(new Event('change',{bubbles:true}))",
      )
      await visible('Ordered map counting')
      await click('nav button:nth-child(3)')
      await click('.primary')
      await click('.primary')
      await shot('hints', 'nav')
    }
    await page.goto('https://leetcode.com/problems/matrix-check/description/')
    const code =
      'int firstColumn(vector<vector<int>>& grid){int sum=0;for(auto row:grid)sum+=row[0];return sum;}'
    const result = await checkProblem('matrix-check', code, '1 <= n <= 100000\n1 <= m <= 500', [100000, 500])
    assert.deepEqual([result.band, result.time, result.space], ['High risk', 'O(n m)', 'O(m)'])
    await click('.settings summary')
    await click('.save')
    await visible('Saved manually')
    await page.goto('https://leetcode.com/contest/weekly/')
    await action()
    await visible('Practice only')
    await page.goto('https://leetcode.com/problems/matrix-check/')
    await action()
    await visible('100,000 (saved)')
    assert.equal(await read('document.querySelector(".cm-content").textContent'), '')
    await click('.facts summary')
    await type('textarea', 'no clear maximum')
    await visible('Maximum n unknown')
    await click('.facts summary')
    await click('.settings summary')
    await click('.forget')
    await visible('Maximum n unknown')
    assert.equal(await read('localStorage.length'), 0)
    if (edge) {
      await page.goto(url('two-sum'))
      await page.waitForFunction(() => !!window.solutionEditor)
      await action()
      await checkEditor()
      await click('.source-mode button:first-child')
      await visible('250,025,002')
      await checkHighlights()
      await page.evaluate(() => window.monaco.editor.setModelLanguage(window.solutionEditor.getModel(), 'python'))
      await visible('Select C++')
      assert.equal(await read('!!document.querySelector(".badge")'), false)
      await page.goto('https://leetcode.com/contest/weekly/')
      await visible('Practice only')
      assert.equal(await read('!!document.querySelector(".source-mode")'), false)
    }
    console.log(
      'Store ZIP passed offline panel, narrow viewport, matrix copy, save, deletion, navigation and blocked route checks.',
    )
  }
} finally {
  await context.close()
  rmSync(dist, { recursive: true, force: true })
}
