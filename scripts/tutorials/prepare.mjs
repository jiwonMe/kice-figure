// Export the checked tutorial into the static web catalogue. The web build
// needs only the result. No raw captures, TTS keys, or media uploads in CI.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { copyFileSync, createReadStream, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = resolve(import.meta.dirname, '../..')
const source = resolve(process.argv[2] ?? join(root, 'promo/science28/youtube'))
const dest = join(root, 'tutorials/science28')
const cdn = 'https://2hsinyfsdno9tsjr.public.blob.vercel-storage.com/science28/'
const checks = new Map(readFileSync(join(source, 'SHA256SUMS.txt'), 'utf8').trim().split('\n').map(line => {
  const [sha, name] = line.split('  ')
  return [name, sha]
}))
async function verify(file) {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(join(source, file))) hash.update(bytes)
  const digest = hash.digest('hex')
  assert.equal(digest, checks.get(file), file)
  return cdn + digest.slice(0, 12) + '/' + file
}
function embedded(file, name) {
  const html = readFileSync(join(source, file), 'utf8')
  const tag = '<script id="' + name + '" type="application/json">'
  assert.ok(html.includes(tag))
  return JSON.parse(html.split(tag)[1].split('</script>')[0])
}
function write(file, data) {
  const to = join(dest, file)
  mkdirSync(dirname(to), { recursive: true })
  writeFileSync(to, JSON.stringify(data, null, file === 'catalog.json' ? 2 : 0) + '\n')
}
function copy(from, to) {
  const file = join(dest, to)
  mkdirSync(dirname(file), { recursive: true })
  copyFileSync(join(source, from), file)
}
function webp(from, to, resolution) {
  const file = join(dest, 'assets', to)
  mkdirSync(dirname(file), { recursive: true })
  execFileSync('cwebp', ['-quiet', '-q', '92', '-m', '6', '-sharp_yuv', '-resize', ...resolution.map(String),
    join(source, from), '-o', file])
}

await verify('index.html')
const course = embedded('index.html', 'library')
const { items, sources, full } = embedded('practice/index.html', 'contents')
assert.ok(full)
const boards = []
const films = []
const ids = new Set()
for (const film of course) {
  const { number, title, count, seconds, sections, cues, file, poster } = film
  const url = await verify(file)
  await verify(poster)
  const vtt = file.replace('.mp4', '.vtt')
  await verify(vtt)
  mkdirSync(join(dest, 'assets'), { recursive: true })
  writeFileSync(join(dest, 'assets', number + '.vtt'), readFileSync(join(source, vtt), 'utf8').trimEnd() + '\n')
  webp(poster, 'covers/' + number + '.webp', [1440, 810])
  webp(poster, 'covers/' + number + '-small.webp', [752, 423])
  const panels = sections.filter(s => items.some(i => i.id === s.id))
  assert.equal(panels.length, count)
  for (const panel of panels) {
    const item = items.find(i => i.id === panel.id)
    const { id, source: code, no, title, label, part, page, time, steps, chapters, ...detail } = item
    assert.equal(part, number)
    assert.match(id, /^[GQ][0-9]{2}B?$/)
    const guide = code === 'G'
    const ref = '2028-SAMPLE-' + (guide ? 'science_guide' : 'science_sample') +
      '-Q' + String(no).padStart(2, '0') + (id.endsWith('B') ? '-F02' : '-F01')
    assert(!ids.has(ref))
    ids.add(ref)
    const narration = cues.filter(c => c.group === sections.indexOf(panel))
    assert.equal(narration.length, chapters.length)
    const sequence = chapters.map((c, i) => {
      const cue = narration[i]
      assert.equal(cue.words, c.words)
      assert.equal(cue.href, 'practice/index.html#' + id + '/steps/' + (c.start + 1))
      return { ...c, at: cue.start }
    })
    for (const step of steps) {
      for (const key of ['before','after','entry']) {
        if (step[key]) assert.match(step[key], /^[a-f0-9]{18}$/)
      }
    }
    const doc = 'practice/boards/' + id + '.figure.json'
    const json = JSON.parse(readFileSync(join(source, doc), 'utf8'))
    assert.equal(json.marks.length, detail.layers)
    assert.equal(json.typography.gothicFont, 'KoPubWorldDotumLight')
    // Compact large arrays of editable contours, leaving all coordinates intact.
    assert.deepEqual(JSON.parse(JSON.stringify(json)), json)
    write('boards/' + id + '.figure.json', json)
    copy('practice/reference/' + id + '.png', 'reference/' + id + '.png')
    for (const [sub, ext] of [['png','png'],['proof','png'],['svg','svg']]) {
      const name = sub + '/' + id + '.' + ext
      copy('practice/' + name, 'assets/' + name)
    }
    const [width, height] = detail.size
    webp('practice/png/' + id + '.png', 'thumbs/' + id + '.webp', width / height > 1.42 ? [620,0] : [0,438])
    write('assets/lessons/' + id + '.json', { ...detail, chapters: sequence, steps })
    boards.push({ id, ref, title, label, no, part, page, time, at: panel.time, length: steps.length })
  }
  films.push({ number, title, count, seconds, url })
  write('assets/films/' + number + '.json', cues.map(({ action, words, start, stop, href, group }) => {
    const panel = sections[group]
    const entry = href.match(/#(\w+)\/steps\/(\d+)$/)
    if (entry) assert.equal(entry[1], panel.id)
    return { action, words, start, stop, board: entry?.[1], step: entry && Number(entry[2]) }
  }))
}
copy('practice/reference/rock.png', 'assets/rock.png')
const bundles = []
for (const kind of ['practice', 'steps']) {
  const file = 'FigureStudio-Science28-' + kind + '.zip'
  bundles.push({ kind, url: await verify(file), bytes: statSync(join(source, file)).size })
}
write('catalog.json', { films, boards, sources, bundles, frames: cdn + 'steps/' })
console.log('Exported', films.length, 'films,', boards.length, 'boards and', boards.reduce((a, b) => a + b.length, 0), 'actions.')
