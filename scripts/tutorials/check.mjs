// Run after npm run editor:build. Set TUTORIAL_MEDIA to the local release
// directory to also exercise real MP4 playback and all WebP captures.
import assert from 'node:assert/strict'
import { readFileSync, statSync, openSync, readSync, closeSync } from 'node:fs'
import { join, resolve, basename } from 'node:path'
import { launchEditorBrowser, serveEditor } from '../editor-cases/static-files.mjs'

const root = resolve(import.meta.dirname, '../..')
const dir = resolve(process.env.EDITOR_BUILD || join(root, 'dist/editor'))
const media = process.env.TUTORIAL_MEDIA
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const course = read(join(root, 'tutorials/science28/catalog.json'))
const { films, boards, frames, bundles } = course
assert.deepEqual(bundles.map(b => b.kind), ['practice'])
const site = 'https://figure.test'
const cdn = new URL(frames).origin
const assets = path => join(dir, 'tutorial-assets', path)
const library = read(join(dir, 'library/index.json'))
const seen = new Set()
const captures = new Map()
let steps = 0, cues = 0
for (const film of films) {
  assert.equal(film.seconds, 596)
  const list = read(assets('films/' + film.number + '.json'))
  const chapters = boards.filter(b => b.part === film.number)
  assert.equal(chapters.length, film.count)
  assert.ok(list.every((cue, i) => cue.start < cue.stop && (!i || cue.start > list[i - 1].stop)))
  assert.equal(list.at(-1).stop, film.seconds)
  cues += list.length
  for (const suffix of ['', '-small']) statSync(assets('covers/' + film.number + suffix + '.webp'))
  assert.match(readFileSync(assets(film.number + '.vtt'), 'utf8'), /^WEBVTT/)
  for (const b of chapters) {
    const lesson = read(assets('lessons/' + b.id + '.json'))
    assert(!seen.has(b.id))
    seen.add(b.id)
    const rows = library.filter(r => r.id === b.ref)
    assert.equal(rows.length, 1)
    assert.equal(rows[0].editable, true)
    const file = join(dir, 'library', b.ref)
    statSync(file + '.png')
    const drawing = read(file + '.json')
    assert.equal(drawing.marks.length, lesson.layers)
    assert.equal(drawing.typography.gothicFont, 'KoPubWorldDotumLight')
    for (const [folder, ext] of [['thumbs', 'webp'], ['png', 'png'], ['svg', 'svg'], ['proof', 'png']])
      statSync(assets(folder + '/' + b.id + '.' + ext))
    assert(lesson.ai.trim().length)
    assert.equal(b.length, lesson.steps.length)
    const actions = list.filter(c => c.board === b.id)
    assert.equal(actions.length, lesson.chapters.length)
    assert.equal(actions[0].start, b.at)
    assert.equal(lesson.chapters.at(-1).end, b.length)
    lesson.chapters.forEach((c, i) => {
      assert.equal(c.start, lesson.chapters[i - 1]?.end ?? 0)
      assert.equal(c.start + 1, actions[i].step)
      assert.equal(c.words, actions[i].words)
      assert.equal(c.at, actions[i].start)
    })
    lesson.tables.forEach((t, i) => assert.equal(lesson.steps[t.step].table, i))
    steps += b.length
    for (const s of lesson.steps) {
      for (const k of [s.before, s.after, ...(s.entry ? [s.entry] : [])]) {
        assert.match(k, /^[a-f0-9]{18}$/)
        const file = b.id + '/' + k + '.webp'
        captures.set(frames + file, file)
      }
    }
  }
}
assert.deepEqual([films.length, seen.size, cues, steps, captures.size], [3, 39, 199, 6936, 8839])
if (media) for (const path of captures.values()) statSync(join(media, 'practice/steps', path))
console.log('Verified 3 films, 199 cues, 39 editable documents, 6936 actions, 8839 capture paths.')

// Satisfy the browser's Range requests locally, including Safari's bytes=0-1 probe.
function movie(route, path) {
  const size = statSync(path).size
  const match = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/)
  const first = Number(match?.[1] || 0)
  const last = Math.min(size - 1, Number(match?.[2] || size - 1), first + 2 ** 20 - 1)
  const body = Buffer.alloc(last - first + 1)
  const file = openSync(path, 'r')
  try { readSync(file, body, 0, body.length, first) } finally { closeSync(file) }
  return route.fulfill({
    status: 206, body, contentType: 'video/mp4',
    headers: { 'Accept-Ranges': 'bytes', 'Content-Range': 'bytes ' + first + '-' + last + '/' + size,
      'Content-Length': String(body.length), 'Access-Control-Allow-Origin': '*' },
  })
}

const browser = await launchEditorBrowser()
try {
  const ctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const errors = [], requests = []
  await serveEditor(ctx, dir)
  await ctx.route(cdn + '/**', route => {
    const url = route.request().url()
    requests.push(url)
    if (captures.has(url)) {
      const path = media ? join(media, 'practice/steps', captures.get(url)) : assets('thumbs/Q01.webp')
      return route.fulfill({ path, contentType: 'image/webp' })
    }
    if (media && films.some(f => f.url === url)) return movie(route, join(media, basename(url)))
    errors.push('Unexpected request ' + url)
    return route.abort()
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(15000)
  p.on('pageerror', e => errors.push(e.message))
  await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async text => { window.copied = text } },
  }))
  const $ = s => p.locator(s)
  const goto = async path => p.goto(site + path, { waitUntil: 'domcontentloaded' })
  const button = name => p.getByRole('button', { name, exact: true })
  const href = locator => locator.getAttribute('href')
  const next = async () => button('다음').click()
  const noNative = async () => assert.equal(await $('video[controls],input,select').count(), 0)
  const checkWidth = async () => {
    await p.evaluate(() => document.fonts.ready)
    assert.deepEqual(await p.evaluate(() => Array.from(document.querySelectorAll(
      '.learn a, .learn button, .learn [role=slider], .home-header a',
    )).flatMap(el => {
      const r = el.getBoundingClientRect()
      return r.width && (r.left < -1 || r.right > innerWidth + 1) ? [el.innerText.slice(0, 20)] : []
    })), [], 'Visible controls must fit the viewport')
  }
  await goto('/')
  await $('#home-nav a[href="#tutorials"]').click()
  assert.equal(await $('.tutorial-cover').count(), films.length)
  assert.equal(await $('video').count(), 0)
  assert.equal(requests.length, 0)
  await $('.tutorial-cover').first().click()
  await $('.movie').waitFor()
  await noNative()
  assert.equal(await $('.playlist-scroll a').count(), films[0].count + 2)
  assert.equal(await $('video').getAttribute('src'), films[0].url)
  assert.equal(await $('video').getAttribute('preload'), 'none')
  await button('0.75×').click()
  assert.equal(await $('video').evaluate(v => v.playbackRate), 0.75)
  await button('1×').click()
  await button('음소거').click()
  await button('음소거 해제').click()
  if (media) {
    await button('설명마다 멈춤').click()
    await button('영상 재생').click()
    await p.waitForFunction(() => document.querySelector('video').currentTime > .15)
    await $('video').evaluate(v => { v.currentTime = 10.05 })
    await $('.pace[data-waiting=true]').waitFor()
    assert(await $('video').evaluate(v => v.paused))
    assert.equal(await $('.watch-note h2').innerText(), '시작하기')
    await p.keyboard.press('Space')
    await p.waitForFunction(() => document.querySelector('video').currentTime > 10.6)
    await button('일시 정지').click()
    assert.equal(await href($('.explain-links a')), '/tutorial/practice?board=Q01&step=1')
    await p.keyboard.press('ArrowRight')
    assert.equal(await href($('.explain-links a')), '/tutorial/practice?board=Q01&step=8')
    await button('이전 설명').click()
    assert.equal(await href($('.explain-links a')), '/tutorial/practice?board=Q01&step=1')
    await $('.playlist-scroll a').nth(6).click()
    await p.waitForFunction(() => document.querySelector('video').currentTime > 170)
    assert.equal(await $('.playlist-scroll [aria-current] b').innerText(), boards[5].title)
    await button('일시 정지').click()
    await $('.scrub').press('Home')
    assert.equal(await $('.watch-note h2').innerText(), '시작하기')
    for (const f of films.slice(1)) {
      const b = boards.filter(b => b.part === f.number).at(-1)
      await goto('/tutorial?part=' + f.number + '&t=' + b.at)
      await p.waitForFunction(t => {
        const v = document.querySelector('video')
        return v?.readyState >= 2 && Math.abs(v.currentTime - t) < .05 && v.paused
      }, b.at)
      assert.equal(await $('.playlist-scroll [aria-current] b').innerText(), b.title)
      await button('재생').click()
      await p.waitForFunction(t => document.querySelector('video').currentTime > t + .15, b.at)
      await button('일시 정지').click()
    }
    console.log('Verified playback, pace, cue jumps, chapter seek, and all video sources.')
  }
  for (const width of [1440, 921, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 807 })
    await checkWidth()
  }
  await goto('/tutorial/practice')
  await $('.board-tray').waitFor()
  await checkWidth()
  assert.equal(await $('.gallery-tile').count(), 39)
  assert.deepEqual(await $('.bundle-list a').evaluateAll(els => els.map(el => el.href)), bundles.map(b => b.url + '?download=1'))
  for (const f of films) {
    await $('.gallery-filters a').nth(f.number).click()
    await $('.board-tray').waitFor()
    assert.equal(await $('.gallery-tile').count(), f.count)
    assert.equal(await href($('.gallery-tile').first()), '/tutorial/practice?board=' + boards.find(b => b.part === f.number).id + '&step=1')
  }
  for (const b of boards) {
    await goto('/tutorial/practice?board=' + b.id)
    await $('.step-capture img').waitFor()
    await $('.step-capture img').evaluate(img => img.decode())
    assert.equal(await $('h1').innerText(), b.title)
    assert.equal(await href($('.book-heading a').nth(1)), '/editor?figure=' + b.ref)
    assert.equal(await href($('.book-heading a').nth(2)), '/editor?recreate=' + b.ref)
    assert.equal(await href($('.book-heading a').first()), '/tutorial?part=' + b.part + '&t=' + b.at)
    await noNative()
    await checkWidth()
  }
  console.log('Verified the gallery, editor actions, and every board on a 320 px screen.')
  await goto('/tutorial/practice?board=Q01')
  await next()
  await button('결과').waitFor()
  assert.equal(await button('결과').getAttribute('aria-pressed'), 'true')
  await p.keyboard.press('Space')
  assert.equal(await button('조작 전').getAttribute('aria-pressed'), 'true')
  await p.keyboard.press('ArrowLeft')
  await $('.action-guide').waitFor()
  await button('크게 보기').click()
  await $('.zoomed').waitFor()
  await p.keyboard.press('Escape')
  await $('.zoomed').waitFor({ state: 'detached' })
  await button('단계 목록').click()
  await $('dialog[open] .step-group button').nth(28).click()
  assert.equal(await $('.step-counter strong').innerText(), '29')
  assert.equal(await button('입력 중').getAttribute('aria-pressed'), 'true')
  await button('문단 복사').click()
  const q = read(assets('lessons/Q01.json'))
  const clipboard = () => p.evaluate(() => window.copied)
  assert.equal(await clipboard(), q.steps[28].value)
  assert((await clipboard()).includes('\n'))
  for (const width of [390, 768, 921, 1024, 1366, 1440]) {
    await p.setViewportSize({ width, height: 768 })
    await checkWidth()
    if (width >= 921) assert((await button('다음').boundingBox()).y < 700)
  }
  await button('입력 자료').click()
  await $('.copy-grid .copy').first().click()
  assert.equal(await clipboard(), q.tables[0].text)
  await $('.copy-grid .quiet-button').first().click()
  assert.equal(await $('.step-counter strong').innerText(), String(q.tables[0].step + 1))
  await button('AI로 읽기').click()
  await button('요청문 복사').click()
  assert.equal(await clipboard(), q.ai)
  await button('원문 비교').click()
  await button('그림 확대').click()
  await button('겹쳐 보기').click()
  assert.equal(await $('.zoom-label').innerText(), '150%')
  assert.equal(await $('.compare-area img:visible').getAttribute('src'), '/tutorial-assets/proof/Q01.png')
  await p.keyboard.press('ArrowLeft')
  assert.equal(await $('.compare-area img:visible').getAttribute('src'), '/library/' + boards[0].ref + '.png')
  assert.deepEqual(errors, [])
  console.log('Verified step navigation, multiline and TSV copy, AI instructions, and image comparison.')
} finally {
  await browser.close()
}
