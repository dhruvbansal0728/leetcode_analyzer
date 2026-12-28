import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { zipSync } from 'fflate'

const edge = process.argv.includes('--edge')
const output = edge ? 'release/edge/' : 'release/'
const images = [
  [
    'analysis',
    'Estimate your',
    'timeout risk',
    'Paste C++17 code and set a time budget. See how much of it your solution could use.',
  ],
  [
    'compare',
    'Compare two',
    'approaches',
    'See how a hash table changes the time and space costs of Two Sum.',
  ],
  [
    'chart',
    'Find the first',
    'size over budget',
    'Follow the cost curve as the input grows. Adjust the rate and case count to test another scenario.',
  ],
  [
    'hints',
    'Reveal one hint',
    'at a time',
    'Walk through Majority Element, test a counterexample and reveal the C++ solution when you’re ready.',
  ],
]
const data = (path) => 'data:image/png;base64,' + readFileSync(path).toString('base64')
const browser = await chromium.launch({
  ...(edge ? { channel: 'msedge' } : { executablePath: process.env.CHROME_PATH || chromium.executablePath() }),
})
const page = await browser.newPage()
mkdirSync(output + 'screenshots', { recursive: true })
const style = `<style>
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 85% 35%,#264258 0%,transparent 60%),#0d1628;color:white;font-family:"Segoe UI",sans-serif;overflow:hidden}
aside{position:absolute;left:80px;top:83px;width:545px}
header{display:flex;align-items:center;font-size:33px;letter-spacing:-1px;font-weight:700;gap:14px}
header img{width:48px}
h1{margin:94px 0 26px;font-size:68px;line-height:1.09;letter-spacing:-2.8px;font-weight:700}
em{font-style:normal;color:#ff8b54}
p{margin:0;font-size:26px;line-height:1.45;color:#c5d3e9;max-width:465px}
main{position:absolute;top:0;bottom:0;right:56px;width:585px;display:grid;place-items:center}
main img{border-radius:18px;max-width:100%;max-height:728px;box-shadow:0 28px 80px #0007,0 0 0 1px #aec7f23d}
canvas{position:absolute;inset:0}
</style>`
async function background(width, height) {
  await page.setViewportSize({ width, height })
  await page.setContent(style + '<canvas width="' + width + '" height="' + height + '"></canvas>')
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const ctx = canvas.getContext('2d')
    ctx.scale(canvas.width / 1280, canvas.height / 800)
    const fade = ctx.createLinearGradient(0, 540, 0, 790)
    fade.addColorStop(0, '#9bdcff00')
    fade.addColorStop(1, '#9bdcff26')
    ctx.strokeStyle = fade
    for (let x = 0; x < 1280; x += 52) ctx.strokeRect(x, 540, 52, 260)
    for (let y = 540; y <= 800; y += 52) ctx.strokeRect(0, y, 1280, 52)
    const curve = (x) => 777 - 0.00000073 * x * x * x
    for (const [color, f] of [
      ['#4cdbc6', (x) => 714 - x * 0.116],
      ['#ff803b', curve],
    ]) {
      ctx.strokeStyle = color
      ctx.lineWidth = 4
      ctx.beginPath()
      for (let x = 0; x < 1280; x++) ctx.lineTo(x, f(x))
      ctx.stroke()
      for (const x of [164, 380, 568]) {
        ctx.beginPath()
        ctx.arc(x, f(x), 6, 0, Math.PI * 2)
        ctx.fillStyle = '#101b2b'
        ctx.fill()
        ctx.stroke()
      }
    }
  })
}
try {
  for (const [name, first, second, caption] of images) {
    await background(1280, 800)
    const html = `<aside><header><img src="${data('public/icon-48.png')}">TLEscope</header>
      <h1>${first}<br><em>${second}</em></h1><p>${caption}</p></aside>
      <main><img src="${data('build/shots/' + name + '.png')}"></main>`
    await page.evaluate(async (html) => {
      document.body.insertAdjacentHTML('beforeend', html)
      await Promise.all(Array.from(document.images, (i) => i.decode()))
      await document.fonts.ready
    }, html)
    await page.screenshot({ path: output + 'screenshots/' + name + '.png' })
  }
  await background(440, 280)
  await page.evaluate(async (src) => {
    const logo = new Image()
    logo.src = src
    logo.style = 'position:absolute;width:184px;top:36px;left:128px;filter:drop-shadow(0 16px 20px #0006)'
    document.body.append(logo)
    await logo.decode()
  }, data('public/icon-128.png'))
  await page.screenshot({ path: output + 'promo-440x280.png' })
  const listing = edge ? 'EDGE-LISTING.md' : 'STORE-LISTING.md'
  const kit = {
    [listing]: readFileSync('release/' + listing),
    'PRIVACY.md': readFileSync('PRIVACY.md'),
    'icon-128.png': readFileSync('public/icon-128.png'),
    'promo-440x280.png': readFileSync(output + 'promo-440x280.png'),
  }
  for (const [name] of images) {
    const file = 'screenshots/' + name + '.png'
    kit[file] = readFileSync(output + file)
  }
  writeFileSync(edge ? 'release/TLEscope-Edge-kit.zip' : 'release/TLEscope-store-kit.zip', zipSync(kit))
} finally {
  await browser.close()
}
