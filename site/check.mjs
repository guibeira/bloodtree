// node check.mjs [--smooth]: buttons, links, keyboard, sizes, every scene, no missing files. --smooth also times a whole scroll.
// Needs Playwright: npm install --no-save playwright
import { chromium } from 'playwright'
import http from 'http'
import fs from 'fs'
import path from 'path'
import assert from 'assert'

const root = import.meta.dirname,
  bad = []
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' }
const server = http
  .createServer((q, r) => {
    const u = q.url.split('?')[0],
      file = path.join(root, u === '/' ? 'index.html' : u)
    fs.readFile(file, (e, data) => {
      if (e) bad.push('missing ' + u)
      r.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' })
      r.end(data)
    })
  })
  .listen(0)
const url = `http://localhost:${server.address().port}`
const gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : []
const browser = await chromium.launch({ args: gpu })
const open = async (options, before) => {
  const page = await (await browser.newContext(options)).newPage()
  page.on('pageerror', e => bad.push(String(e.message)))
  if (before) await page.addInitScript(before)
  await page.goto(url)
  await page.waitForSelector('html.on', { state: 'attached' })
  return page
}
const shows = (page, title) =>
  page.waitForFunction(t => document.querySelector('section.live :is(h1, h2)')?.textContent.startsWith(t), title, { timeout: 8000 })

async function copies() {
  const page = await open({ viewport: { width: 1440, height: 810 }, permissions: ['clipboard-read', 'clipboard-write'] })
  await page.click('#copy')
  await page.waitForFunction(() => document.querySelector('#copy').textContent === 'Copied')
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    'curl -fsSL https://sergiofilhowz.github.io/bloodtree/install.sh | sh',
  )
  for (const [id, title] of [
    ['compare', "Don't"],
    ['how', 'Not links'],
    ['agents', 'Run'],
    ['top', 'Stop'],
  ]) {
    await page.click(`nav a[href="#${id}"]`)
    await shows(page, title)
  }
}
async function noClipboard() {
  const page = await open({ viewport: { width: 1440, height: 810 } }, () =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  )
  await page.click('#copy')
  await page.waitForFunction(() => document.querySelector('#copy').textContent === 'Selected')
  await page.evaluate(() => {
    document.activeElement.blur()
    scrollTo(0, placeOf(3.4))
  })
  await shows(page, 'Skip')
  await page.evaluate(() => document.querySelector('#copy').focus({ preventScroll: true })) // focus on a hidden part brings it up
  await shows(page, 'Stop')
}
async function noScript() {
  const page = await browser.newPage({ javaScriptEnabled: false })
  await page.goto(url)
  assert(await page.locator('h2').last().isVisible(), 'without scripts the text is still there')
}
async function fits(width, height) {
  const page = await open({ viewport: { width, height }, reducedMotion: 'reduce' })
  for (let u = 0; u <= 7; u += 0.25) {
    await page.evaluate(u => scrollTo(0, placeOf(u)), u)
    await page.waitForTimeout(40)
  }
  const tight = await page.evaluate(() => [
    document.documentElement.scrollWidth - innerWidth,
    ...[...document.querySelectorAll('section')].map(s => s.scrollHeight - s.clientHeight),
  ])
  assert(
    tight.every(x => x <= 1),
    `${width}x${height}: something doesn't fit, ${tight}`,
  )
}
async function smooth(width, height, deviceScaleFactor) {
  const page = await open({ viewport: { width, height }, deviceScaleFactor })
  const ms = await page.evaluate(
    () =>
      new Promise(done => {
        const all = document.documentElement.scrollHeight - innerHeight,
          times = [],
          start = performance.now()
        let last = start
        requestAnimationFrame(function step(now) {
          times.push(now - last)
          last = now
          const k = (now - start) / 11000
          if (k < 1) {
            scrollTo(0, all * k)
            return requestAnimationFrame(step)
          }
          times.sort((a, b) => a - b)
          done([0.5, 0.95, 0.999].map(q => +times[Math.floor(times.length * q)].toFixed(1)))
        })
      }),
  )
  console.log(`${width}x${height}: ${ms[0]} ms a frame, 95% under ${ms[1]}, worst ${ms[2]}`)
}

const sizes = [
  [1920, 1000],
  [1440, 810],
  [1280, 720],
  [1024, 700],
  [768, 1024],
  [390, 844],
  [360, 740],
]
await Promise.all([copies(), noClipboard(), noScript(), ...sizes.map(s => fits(...s))])
if (process.argv.includes('--smooth')) {
  await smooth(1512, 860, 2)
  await smooth(390, 844, 3)
}
await browser.close()
server.close()
assert.deepEqual(bad, [])
console.log('the page works')
