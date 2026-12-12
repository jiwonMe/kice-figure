import { useStudioFont } from './font.mjs'
// Capture the library search and a real chart edit from the static build.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const app = resolve(import.meta.dirname, '../dist/editor')
const out = resolve(import.meta.dirname, '../test-results/promo/graph')
const id = '2027-JUN-sahoe-Q10-F01'
const viewport = { width: 1440, height: 900 }
const deviceScaleFactor = 3
const meta = { id, viewport, deviceScaleFactor }
const browser = await chromium.launch({ headless: true })
try {
  await mkdir(out, { recursive: true })
  const page = await browser.newPage({ viewport, deviceScaleFactor, locale: 'ko-KR' })
  page.setDefaultTimeout(7000)
  await page.route('**/*', (r) => {
    const { origin, pathname } = new URL(r.request().url())
    if (origin !== 'https://studio.test') return r.abort()
    return r.fulfill({ path: resolve(app, '.' + (pathname === '/' ? '/index.html' : pathname)) })
  })
  const snap = async (name, clip) => {
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const imgs = Array.from(document.querySelectorAll('.results img')).slice(0, 9)
      await Promise.all(imgs.map((el) => el.decode()))
    })
    assert.equal(await page.locator('.alert').count(), 0)
    await page.screenshot({
      path: resolve(out, name + '.png'),
      clip,
      animations: 'disabled',
      caret: 'hide',
    })
  }
  page.on('pageerror', (e) => console.error(e))
  await page.goto('https://studio.test/')
  await page.locator('.launch button').waitFor()
  await useStudioFont(page)
  await page.locator('.launch button').click()
  const input = page.locator('.search input')
  await page.locator('.results img').first().waitFor()
  await page.waitForTimeout(320)
  meta.library = await page.locator('.library').boundingBox()
  meta.search = await input.boundingBox()
  meta.count = await page.locator('.summary strong').innerText()
  await snap('all')
  await input.click()
  for (const [i, term] of [
    '사',
    '사회',
    '사회·',
    '사회·문',
    '사회·문화',
    '사회·문화 1',
    '사회·문화 10',
    '사회·문화 10번',
  ].entries()) {
    await input.fill(term)
    await snap('search-' + i)
  }
  const item = page.getByAltText(id, { exact: true })
  meta.thumb = await item.boundingBox()
  await item.hover()
  await snap('choose')
  await item.click()
  await page.locator('button.filename[title="' + id + '"]').waitFor()
  await page.locator('[role=dialog]').waitFor({ state: 'detached' })
  await page.waitForTimeout(100)
  meta.board = await page.locator('.board').boundingBox()
  const tab = page.locator('.tabs').getByText('데이터')
  meta.tab = await tab.boundingBox()
  console.log(meta)
  await snap('chart')
  await tab.click()
  const cell = page.locator('.sheet [data-cell="C6"]').first()
  await cell.waitFor()
  console.log(await page.locator('.sheet').first().innerText(), await cell.inputValue())
  assert.equal(await cell.inputValue(), '40')
  meta.cell = await cell.boundingBox()
  await snap('data')
  await cell.click()
  await snap('cell')
  for (let v of ['1', '12', '120']) {
    await cell.fill(v)
    await snap('type-' + v)
  }
  const prev = await page.locator('.drawing').innerHTML()
  await cell.press('Enter')
  await page.waitForFunction((prev) => document.querySelector('.drawing').innerHTML !== prev, prev)
  await snap('changed')
  await page.keyboard.press('Escape')
  console.log(meta)
  await writeFile(resolve(out, 'positions.json'), JSON.stringify(meta, null, 2) + '\n')
} finally {
  await browser.close()
}
