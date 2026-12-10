// Records the real Lifeboat screens for the demo video, against a production build of the web app
// (`next start` on :3013, so no dev overlay shows) reading the live contracts on Aevum testnet.
//
// Each scene is captured with the Chrome DevTools screencast at device scale 2 (a 3840×2160 source,
// so the video stays sharp when the camera zooms in) and encoded to public/rec/<scene>.mp4 at 30 fps.
// Alongside it, public/rec/<scene>.json keeps what the editor needs, in seconds of recording time:
//   labels: where the picture comes from, shown in a corner chip
//   marks:  page elements worth a close-up, as rectangles in 1920×1080 viewport pixels
//
//   node scripts/record.mjs [scene ...]     (all scenes when none is named)
import { createRequire } from 'node:module'
import { execSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const require = createRequire(execSync('npm root -g', { encoding: 'utf8' }).trim() + '/')
const { chromium } = require('playwright')

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const OUT = path.join(ROOT, 'public', 'rec')
const TMP = path.join(ROOT, '.frames')
const APP = process.env.APP ?? 'http://localhost:3013'
const W = 1920
const H = 1080
const SCALE = 2

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

/** Scrolls the page by `dy` pixels over `ms` with an eased animation, like a person using a trackpad. */
async function glide(page, dy, ms) {
  await page.evaluate(
    ([dy, ms]) =>
      new Promise((done) => {
        const from = window.scrollY
        const t0 = performance.now()
        const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
        const step = (now) => {
          const t = Math.min(1, (now - t0) / ms)
          window.scrollTo(0, from + dy * ease(t))
          if (t < 1) requestAnimationFrame(step)
          else done()
        }
        requestAnimationFrame(step)
      }),
    [dy, ms],
  )
}

async function glideTo(page, locator, ms, offset = 140) {
  const box = await locator.boundingBox()
  if (box) await glide(page, box.y - offset, ms)
}

async function moveMouse(page, from, to, ms) {
  const steps = Math.max(2, Math.round(ms / 16))
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    await page.mouse.move(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t)
    await pause(ms / steps)
  }
}

async function clickLike(page, locator) {
  const box = await locator.boundingBox()
  if (box) await moveMouse(page, [W / 2, H / 2], [box.x + box.width / 2, box.y + box.height / 2], 700)
  await locator.click()
}



const SCENES = {
  async board(page, rec) {
    await page.goto(`${APP}/`)
    await page.getByRole('link', { name: /Reserve seat/ }).first().waitFor({ timeout: 60000 })
    await page.locator('.readout strong').first().filter({ hasText: /\d/ }).waitFor({ timeout: 60000 })
    await pause(800)
    await rec.start('Lifeboat web app · Departures, read from Aevum testnet')
    await pause(900)
    await glideTo(page, page.getByRole('heading', { name: 'Departures' }), 1600, 330)
    await pause(300)
    await rec.mark('board', page.locator('table.board'), 5600)
    await pause(5900)
    await rec.mark('readout', page.locator('.readout'), 4600, { wide: true })
    await pause(5200)
  },
  async relay(page, rec) {
    await page.goto(`${APP}/relay`)
    await page.locator('table.data tbody tr').nth(4).waitFor({ timeout: 60000 })
    await pause(800)
    await rec.start('Lifeboat web app · The Bitcoin light client on Aevum')
    await pause(700)
    await rec.mark('head', [page.getByRole('heading', { level: 1 }), page.locator('.lede').first()], 4200)
    await pause(4400)
    await glideTo(page, page.getByRole('heading', { name: 'Newest verified blocks' }), 1500, 120)
    await pause(300)
    await rec.mark('blocks', page.locator('table.data'), 5200)
    await pause(5600)
  },
  async pass(page, rec) {
    await page.goto(`${APP}/offer?id=2`)
    await page.getByText(/Boarding pass · seat 02/i).waitFor({ timeout: 60000 })
    await page.locator('.journey li').nth(4).waitFor({ timeout: 60000 })
    await pause(1200)
    await rec.start('Lifeboat web app · Offer 02, reserved')
    await pause(1600)
    await rec.mark('fare', page.locator('.pass-body > .ruled'), 3600)
    await pause(3700)
    await rec.mark('addr', page.getByText(/Pay to · Bitcoin/i).locator('..'), 2600)
    await pause(2800)
    await rec.mark('stub', page.locator('.stub'), 2400)
    await pause(2500)
    await rec.mark('journey', page.locator('.journey'), 3400)
    await pause(3800)
  },
  async invoice(page, rec) {
    await page.goto(`${APP}/invoice/?id=1`)
    await page.locator('section.pass.invoice').waitFor({ timeout: 60000 })
    await page.getByText('Merchant paid').waitFor({ timeout: 60000 })
    await page.locator('.journey a').first().waitFor({ timeout: 60000 })
    await pause(1200)
    await rec.start('Lifeboat web app · Invoice 01, paid in bitcoin')
    await pause(1400)
    await rec.mark('memo', [page.locator('.pass-band'), page.locator('.pass-body .memo')], 3400)
    await pause(3600)
    await rec.mark('sats', page.locator('.pass-body .fare-big'), 3200, { wide: true })
    await pause(3400)
    await rec.mark('receives', page.locator('.pass-body .fact').first(), 3000)
    await pause(3200)
    await rec.mark('journey', page.locator('ol.journey'), 5200, { below: 200 })
    await pause(5600)
  },
  async desk(page, rec) {
    await page.goto(`${APP}/desk/`)
    await page.getByText(/ERC-8004 identity #\d+/).waitFor({ timeout: 60000 })
    await page.locator('.rule-list .status').first().waitFor({ timeout: 60000 })
    await page.locator('section[aria-labelledby="audit-h"] table tbody tr').nth(5).waitFor({ timeout: 60000 })
    await pause(1200)
    await rec.start('Lifeboat web app · The agent desk, read from Purser on Aevum')
    await pause(1800)
    await glideTo(page, page.locator('section.desk-grid'), 1400, 40)
    await pause(300)
    await rec.mark('mandate', [page.locator('article.mandate .mandate-head'), page.locator('article.mandate dl.kv')], 5600)
    await pause(5900)
    await rec.mark('rules', page.locator('article.rules'), 5000)
    await pause(5300)
    await glideTo(page, page.locator('section[aria-labelledby="audit-h"]'), 1500, 60)
    await pause(300)
    const rows = page.locator('section[aria-labelledby="audit-h"] table tbody tr')
    await rec.mark('audit', [page.locator('section[aria-labelledby="audit-h"] table thead'), rows.nth(11)], 4200, { wide: true })
    await pause(4600)
  },
  async gasless(page, rec) {
    await page.goto(`${APP}/new`)
    await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 60000 })
    await pause(800)
    await glideTo(page, page.locator('section.card').first(), 0, 40)
    await pause(500)
    await rec.start('Lifeboat web app · Offer a seat')
    await pause(800)
    const fields = page.locator('input.field')
    await fields.nth(0).fill('')
    await fields.nth(0).pressSequentially('25', { delay: 120 })
    await fields.nth(1).fill('')
    await fields.nth(1).pressSequentially('30000', { delay: 110 })
    await fields.nth(2).pressSequentially('tb1q4gthcq2tuhma2ah4xezmfjkysgsa5ns5w0xjq0', { delay: 25 })
    await pause(600)
    await rec.mark('terms', page.locator('aside.card'), 4200)
    await pause(4400)
    await rec.mark('eip3009', page.getByText(/you sign one EIP-3009 message/), 4200, { wide: true })
    await pause(4600)
  },
}

async function recordScene(browser, name) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE, colorScheme: 'light', permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  const frames = []
  const labels = []
  const marks = []
  let recording = false
  let pausedAt = null
  let skipped = 0 // seconds cut out while paused, so the video jumps past page loads
  let first = null
  const now = () => (first === null ? 0 : Date.now() / 1000 - first - skipped)
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    if (recording && pausedAt === null) frames.push({ data, t: metadata.timestamp - skipped, arrived: Date.now() / 1000 })
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  const rec = {
    start: async (label) => {
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: W * SCALE, maxHeight: H * SCALE, everyNthFrame: 1 })
      recording = true
      first = Date.now() / 1000
      labels.push({ t: 0, text: label })
    },
    pause: () => {
      pausedAt = Date.now() / 1000
    },
    resume: async (label) => {
      skipped += Date.now() / 1000 - pausedAt
      pausedAt = null
      if (label) labels.push({ t: now(), text: label })
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    },
    /** A close-up on the element's box (viewport pixels) from now for `ms`; `below` grows it downwards. */
    /** A close-up on one element, or on the box around several (pass an array). */
    mark: async (id, locator, ms, { below = 0, wide = false } = {}) => {
      const boxes = await Promise.all([locator].flat().map((l) => l.boundingBox({ timeout: 5000 }).catch(() => null)))
      if (boxes.some((b) => !b)) return console.warn(`  ${name}: no box for mark ${id}`)
      const left = Math.min(...boxes.map((b) => b.x))
      const top = Math.min(...boxes.map((b) => b.y))
      const box = { x: left, y: top, width: Math.max(...boxes.map((b) => b.x + b.width)) - left, height: Math.max(...boxes.map((b) => b.y + b.height)) - top }
      const x = wide ? Math.max(0, box.x - 40) : box.x
      const w = wide ? Math.min(W - x, Math.max(box.width, 1100)) : box.width
      marks.push({ id, t: now(), until: now() + ms / 1000, x, y: box.y, w, h: box.height + below })
    },
  }
  await SCENES[name](page, rec)
  recording = false
  const last = frames.at(-1)
  const endFrameTime = last ? last.t + (Date.now() / 1000 - last.arrived) : 0
  await cdp.send('Page.stopScreencast').catch(() => {})
  await context.close()

  // Frames arrive only when the page repaints: resample them to a steady 30 fps by their timestamps.
  const dir = path.join(TMP, name)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const sources = frames.map((f, i) => {
    const file = path.join(dir, `src-${String(i).padStart(5, '0')}.jpg`)
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'))
    return { file, t: f.t }
  })
  const t0 = sources[0].t
  const count = Math.round(Math.max(0.5, endFrameTime - t0) * 30)
  let k = 0
  for (let n = 0; n < count; n++) {
    const t = t0 + n / 30
    while (k + 1 < sources.length && sources[k + 1].t <= t) k++
    fs.linkSync(sources[k].file, path.join(dir, `out-${String(n).padStart(6, '0')}.jpg`))
  }
  const out = path.join(OUT, `${name}.mp4`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, 'out-%06d.jpg'),
    '-vf', `scale=${W * SCALE}:${H * SCALE}:flags=lanczos,format=yuv420p`,
    '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-r', '30', out])
  const seconds = count / 30
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ seconds, labels, marks }, null, 1))
  console.log(`${name}: ${frames.length} frames, ${seconds.toFixed(1)} s, ${marks.length} marks -> ${path.relative(ROOT, out)}`)
}

fs.mkdirSync(OUT, { recursive: true })
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES)
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--mute-audio', '--hide-scrollbars'] })
try {
  for (const name of wanted) await recordScene(browser, name)
} finally {
  await browser.close()
}
