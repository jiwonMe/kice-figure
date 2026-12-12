import { useStudioFont } from './font.mjs'
// Capture the real editor's wire palette, live previews, and export menu offline.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = resolve(import.meta.dirname, '..')
const dest = resolve(root, 'test-results/promo/circuit')
const app = resolve(root, 'dist/editor')
const id = '2027-CSAT-physics1-Q15-F01'
const viewport = { width: 1440, height: 900 }
const deviceScaleFactor = 3
const meta = { viewport, deviceScaleFactor, id, targets: {}, bounds: {} }
const browser = await chromium.launch({ headless: true })
try {
  await mkdir(dest, { recursive: true })
  const page = await browser.newPage({ viewport, deviceScaleFactor, locale: 'ko-KR' })
  page.setDefaultTimeout(8000)
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== 'https://figure.test') return route.abort()
    return route.fulfill({
      path: resolve(app, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)),
    })
  })
  const waitFrames = () =>
    page.evaluate(async () => {
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    })
  const snap = async (name) => {
    await waitFrames()
    assert.equal(await page.locator('.alert').count(), 0)
    await page.screenshot({ path: resolve(dest, name + '.png'), animations: 'disabled', caret: 'hide' })
  }
  const center = async (name, locator) => {
    const box = await locator.boundingBox()
    assert(box)
    meta.bounds[name] = box
    return (meta.targets[name] = [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)])
  }
  await page.goto('https://figure.test/')
  await page.locator('.launch button').waitFor()
  await useStudioFont(page)
  await page.locator('.left').getByText('기출 라이브러리').click()
  await page.locator('.search input').fill(id)
  await page.getByAltText(id, { exact: true }).click()
  await page.locator('button.filename[title="' + id + '"]').waitFor()
  await page.locator('[role=dialog]').waitFor({ state: 'detached' })
  await waitFrames()

  const board = (meta.bounds.board = await page.locator('.board').boundingBox())
  const d2 = (meta.targets.wire = [
    Math.round(board.x + (board.width * 112.81) / 396),
    Math.round(board.y + (board.height * (16.21 + (158.18 - 16.21) * 0.6343591615)) / 318),
  ])
  const drawn = page.locator('.drawing')
  const labels = () => drawn.textContent()
  const before = await labels()
  await page.mouse.click(...d2)
  await waitFrames()
  await page.keyboard.press('Delete')
  await waitFrames()
  const missing = await labels()
  assert(before.length > missing.length && missing.length > 0, 'D2 deletion failed')
  await snap('start')

  await page.mouse.click(...d2, { button: 'right' })
  const menu = page.locator('.wire-menu')
  await menu.locator('.wire-symbol[style*="background-image"]').first().waitFor()
  await waitFrames()
  meta.bounds.menu = await menu.boundingBox()
  await snap('menu')
  for (const [name, label] of [
    ['resistor', '저항'],
    ['capacitor', '축전기'],
    ['diode', '다이오드'],
  ]) {
    const previous = await drawn.innerHTML()
    const xy = await center(name, menu.getByRole('menuitem', { name: label, exact: true }))
    await page.mouse.move(...xy)
    await page.waitForFunction((html) => document.querySelector('.drawing').innerHTML !== html, previous)
    await snap(name)
  }
  assert.equal(await labels(), before)
  await page.mouse.click(...meta.targets.diode)
  await menu.waitFor({ state: 'detached' })
  await snap('inserted')
  await page.mouse.click(...(meta.targets.deselect = [board.x + 22, board.y + 22]))
  await snap('clean')
  assert.equal(await labels(), before)
  assert.equal(await page.locator('.gizmo rect[data-handle][rx="4"]').count(), 0)
  const button = await center('export', page.locator('.export'))
  await page.mouse.click(...button)
  const svg = page.getByRole('menuitem', { name: /SVG/ })
  await svg.waitFor()
  await page.evaluate(() => Promise.all(document.getAnimations().map((anim) => anim.finished)))
  meta.bounds.exportMenu = await page.locator('[role=menu]').boundingBox()
  await snap('export')
  await page.mouse.move(...(await center('svg', svg)))
  await snap('svg')
  const [download] = await Promise.all([page.waitForEvent('download'), svg.click()])
  await download.saveAs(resolve(dest, 'circuit.svg'))
  console.log(meta)
  await writeFile(resolve(dest, 'positions.json'), JSON.stringify(meta, null, 2) + '\n')
} finally {
  await browser.close()
}
