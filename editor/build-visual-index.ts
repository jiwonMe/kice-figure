import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import { imageDescriptor } from '../src/assistant/visual.ts'

export function buildImageIndex(files: Map<string, string>, repo: string) {
  const dir = resolve(repo, 'node_modules/.vite')
  const path = resolve(dir, 'figure-ink-v1.json')
  let known: Record<string, string> = {}
  try {
    known = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    /* cold build */
  }
  const cache: Record<string, string> = {}
  const packed: Record<string, string> = {}
  for (const [file, source] of files) {
    if (!file.endsWith('.png')) continue
    const png = readFileSync(source)
    const key = createHash('sha256').update(png).digest('hex')
    let value = known[key]
    if (value === undefined) {
      const ink = imageDescriptor(PNG.sync.read(png))
      value = ink ? Buffer.from(ink).toString('base64') : ''
    }
    cache[key] = value
    if (value) packed[file.slice(0, -4)] = value
  }
  try {
    mkdirSync(dir, { recursive: true })
    writeFileSync(path, JSON.stringify(cache))
  } catch {
    /* The cache is optional. */
  }
  return JSON.stringify(packed)
}
