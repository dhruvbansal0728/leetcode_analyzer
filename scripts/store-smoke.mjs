import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { unzipSync } from 'fflate'
import { attach, until } from './chrome-panel.mjs'

const version = JSON.parse(readFileSync('package.json')).version
const edge = process.argv.includes('--edge')
const zip = unzipSync(readFileSync('release/TLEscope-' + (edge ? 'Edge-' : '') + version + '.zip'))
const dist = mkdtempSync(path.join(tmpdir(), 'tlescope-check-'))
const live = process.argv.includes('--live')
const shots = process.argv.includes('--screenshots')
const manifest = JSON.parse(Buffer.from(zip['manifest.json']))
assert.deepEqual(manifest.permissions, ['activeTab', 'sidePanel'])
assert.equal(manifest.content_scripts, undefined)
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
        body: '<title>Test</title><p>Constraints: 1 ≤ n ≤ 999999</p>',
      }),
    )
    await context.setOffline(true)
  }
  const tabs = await browser.send('Target.getTargets', { filter: [{ type: 'tab' }] })
  const action = () =>
    browser.send('Extensions.triggerAction', { id, targetId: tabs.targetInfos[0].targetId })
  const trials = live ? (await import('./store-trials.mjs')).trials : []
  const url = (slug) => 'https://leetcode.com/problems/' + slug + '/description/'
  const initial = await page.goto(live ? url(trials[0][0]) : 'https://example.org/', {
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
  const visible = (text) =>
    until(() => read('document.body?.innerText.includes(' + JSON.stringify(text) + ')'), text)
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
  if (live) {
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
    console.log(
      'Store ZIP passed offline panel, narrow viewport, matrix copy, save, deletion, navigation and blocked route checks.',
    )
  }
} finally {
  await context.close()
  rmSync(dist, { recursive: true, force: true })
}
