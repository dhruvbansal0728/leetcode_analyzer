import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const live = process.argv.includes('--live')
const local = live
  ? undefined
  : await preview({
      configFile: false,
      base: '/leetcode_analyzer/',
      build: { outDir: 'build/web' },
      preview: { host: '127.0.0.1', port: 0 },
    })
const url = live ? 'https://dhruvbansal0728.github.io/leetcode_analyzer/' : local.resolvedUrls.local[0]

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 980 }, colorScheme: 'light' })
  page.on('requestfailed', (request) => console.log('Failed', request.url()))
  const errors = []
  const requests = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => requests.push(req.url()))
  page.setDefaultTimeout(6000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const visible = (text) => page.getByText(text, { exact: true }).first().waitFor()
  const fits = async () =>
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const open = async (text) => {
    await button('Find problem').click()
    await page.getByLabel('Search problems').fill(text)
  }
  const response = await page.goto(url)
  assert.equal(response.status(), 200)
  await visible('250,025,002')
  await visible('High risk')
  await fits()
  await page.screenshot({ path: 'build/web-preview.png', fullPage: true })
  assert(requests.every((address) => address.startsWith(url)))
  const count = requests.length
  await page.context().setOffline(true)
  await button('Compare').click()
  await visible('650,002')
  await page.getByLabel('Maximum n').fill('5000')
  await visible('Medium risk')
  await open('169')
  await page.getByLabel('Search problems').press('Enter')
  await visible('Ordered map counting')
  await button('Hints').click()
  await button('Next hint').click()
  await visible('Hint 2')
  await open('https://leetcode.com/contest/weekly-contest-1/problems/two-sum/')
  assert.equal(await page.locator('.choices button').count(), 0)
  await page.getByLabel('Search problems').fill('https://leetcode.com/problems/single-number/description/')
  await page.getByLabel('Search problems').press('Enter')
  await visible('Ready for your C++17 code')
  await page.locator('.facts summary').click()
  await page.getByLabel('Problem constraints').fill('1 <= n <= 10^4')
  const paste = async () => {
    await page.locator('.source .cm-content').click()
    await page.keyboard.insertText('int f(vector<int>& a){int v=0;for(int x:a)v^=x;return v;}')
    await visible('Low risk')
    await visible('Linear scan')
  }
  await paste()
  await button('Custom code').click()
  assert.equal(
    await page
      .locator('.source .cm-content')
      .innerText()
      .then((s) => s.trim()),
    '',
  )
  await page.getByLabel('Maximum n').fill('10,000')
  await paste()
  await button('Try example').click()
  await visible('250,025,002')
  await button('Switch theme').click()
  await page.setViewportSize({ width: 360, height: 820 })
  await fits()
  await page.screenshot({ path: 'build/web-mobile.png', fullPage: true })
  assert.deepEqual(requests.slice(count), [])
  assert.deepEqual(errors, [])
  console.log(
    url,
    'passed desktop, mobile, offline work, risk, comparison, search, hints, custom code and privacy checks',
  )
} finally {
  await browser.close()
  if (local) await local.close()
}
