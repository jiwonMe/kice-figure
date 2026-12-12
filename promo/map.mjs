import { useStudioFont } from './font.mjs'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'

const build = resolve(import.meta.dirname, '../dist/editor')
const out = resolve(import.meta.dirname, '../test-results/promo/map')
const file = '2027-JUN-segyeji-Q09-F01'
const viewport = { width: 1440, height: 900 }
const deviceScaleFactor = 3
const browser = await chromium.launch({ headless: true })
try {
  await mkdir(out, { recursive: true })
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor,
    locale: 'ko-KR',
    acceptDownloads: true,
  })
  await page.route('**/*', async (route) => {
    const { pathname, origin } = new URL(route.request().url())
    if (origin !== 'https://studio.test') return route.abort()
    return route.fulfill({ path: join(build, pathname === '/' ? 'index.html' : pathname) })
  })
  page.on('pageerror', (e) => console.error(e))
  await page.goto('https://studio.test/')
  await page.locator('.launch button').waitFor()
  await useStudioFont(page)
  await page.locator('.launch button').click()
  await page.locator('.search input:visible').fill(file)
  await page
    .locator('.results button')
    .filter({ has: page.locator('img[alt="' + file + '"]') })
    .click()
  const handle = page.locator('[data-handle]').filter({ hasText: 'B 위치' })
  const settle = () =>
    page.evaluate(async () => {
      await document.fonts.ready
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
  const shot = (name, clip) =>
    page.screenshot({ path: join(out, name + '.png'), clip, animations: 'disabled', caret: 'hide' })
  const center = async (el) => {
    const { x, y, width, height } = await el.boundingBox()
    return { x: x + width / 2, y: y + height / 2 }
  }
  await handle.waitFor()
  await page.locator('[role=dialog]').waitFor({ state: 'detached' })
  await settle()
  const board = await page.locator('.board').boundingBox()
  const start = await center(handle)
  const dx = 174,
    dy = 46,
    n = 60
  const clip = { x: Math.floor(start.x) - 24, y: Math.floor(start.y) - 44, width: dx + 48, height: dy + 64 }
  const frames = []
  console.log({ board, start, clip })
  await page.mouse.move(start.x, start.y)
  await settle()
  await shot('original')
  await page.mouse.down()
  for (let i = 0; i <= n; i++) {
    const x = start.x + (dx * i) / n,
      y = start.y + (dy * i) / n
    await page.mouse.move(x, y)
    await settle()
    const h = await center(handle)
    assert(Math.hypot(h.x - x, h.y - y) < 1, 'Pin is not tracking the pointer')
    const name = 'drag-' + String(i).padStart(2, '0')
    await shot(name, clip)
    frames.push({ file: name + '.png', x, y })
  }
  await page.mouse.up()
  await page.locator('button[title="실행 취소"]:enabled').waitFor()
  await settle()
  const end = await center(handle)
  assert(Math.hypot(end.x - start.x - dx, end.y - start.y - dy) < 1)
  await shot('final')
  await page.keyboard.press('Escape')
  await handle.waitFor({ state: 'detached' })
  await settle()
  await shot('deselected')
  const button = page.locator('button.export')
  const exportButton = await center(button)
  await button.click()
  const item = page.getByRole('menuitem', { name: /SVG/ })
  await item.waitFor()
  await page.waitForTimeout(300)
  const exportItem = await center(item)
  await shot('export')
  await item.hover()
  await page.waitForTimeout(250)
  await shot('hover')
  const download = page.waitForEvent('download')
  await item.click()
  await (await download).saveAs(join(out, 'map.svg'))
  const meta = { viewport, deviceScaleFactor, board, start, end, clip, frames, exportButton, exportItem }
  await writeFile(join(out, 'map.json'), JSON.stringify(meta, null, 2) + '\n')
  console.log({ end, exportButton, exportItem })
} finally {
  await browser.close()
}

// Use the downloaded vector for both the wide shot and its magnified detail.
const { Resvg } = await import('@resvg/resvg-js')
const { readFile } = await import('node:fs/promises')
const image = new Resvg(await readFile(join(out, 'map.svg')), {
  fitTo: { mode: 'zoom', value: 9 },
  font: { loadSystemFonts: true },
}).render()
await writeFile(join(out, 'print.png'), image.asPng())
