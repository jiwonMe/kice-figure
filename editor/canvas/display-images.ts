import type { FigureMark, FigureSpec } from '../../src/types'
import { apply } from '../../src/workspace/apply'
import type { Change, Path, RecordNode } from '../../src/workspace/figure-path'

// A multi-megabyte base64 href on an SVG image can cost tens of milliseconds
// per transform in WebKit, even if the pixels are already decoded. Keep the
// original bytes, and shorten only the href on the mounted editor surface.
// Drawing.svg, the document, print previews and exports stay self-contained.
const images = new Map<string, { url: string; token?: string; users: number }>()
// A layout effect may mount the same node again. Remember its source weakly
// instead of writing megabytes back into an SVG that is about to go away.
const mounted = new WeakMap<SVGImageElement, { url: string; data: string }>()
// Several photos may share one page. Leave small icons and layout probes
// inline so that they need no extra URL, buffer, or lifetime management.
const large = 256 * 1024

export type ImageSources = ReadonlyMap<string, string>

// A fixed-size image does not need another decode for layout. Reuse only a
// checked, mounted source. Fresh files and intrinsic sizes take the full path.
export function compactImages(doc: FigureSpec) {
  if (!images.size || !doc.marks) return
  const sources = new Map<string, string>()
  const changes: Change[] = []
  function bind(data: unknown, path: Path) {
    if (typeof data !== 'string' || data.length < large) return
    const token = images.get(data)?.token
    if (token) {
      sources.set(token, data)
      changes.push([path, token])
    }
  }
  function visit(marks: FigureMark[], path: Path) {
    for (const [i, m] of marks.entries()) {
      if (m.type === 'bitmapPlate') {
        bind(m.url, [...path, i, 'url'])
      } else if (m.type === 'image' && !m.name && !m.from && !m.transform && !m.encode?.enter) {
        const enc: RecordNode | undefined = m.encode?.update
        if (!enc || ![enc.width, enc.height].every(q =>
          typeof q?.value === 'number' && q.value > 0 && Object.keys(q).length === 1)) continue
        if (enc.url && Object.keys(enc.url).length === 1)
          bind(enc.url.value, [...path, i, 'encode', 'update', 'url', 'value'])
      } else if (m.type === 'group' && m.marks) visit(m.marks, [...path, i, 'marks'])
    }
  }
  visit(doc.marks, ['marks'])
  if (!changes.length) return

  // Only internally created tokens and strictly checked base64 are substituted.
  // Splice from the small, sanitized string once, even with multiple photos.
  function inline(svg: string) {
    let result = '', offset = 0
    for (const match of svg.matchAll(/href="(data:image\/png;base64,[A-Za-z0-9+/]+={0,2})"/g)) {
      const data = sources.get(match[1])
      if (!data) continue
      result += svg.slice(offset, match.index) + 'href="' + data + '"'
      offset = match.index + match[0].length
    }
    return result + svg.slice(offset)
  }
  return { doc: apply(doc, changes), sources, inline }
}

function localURL(data: string) {
  const prefix = /^data:(image\/(?:png|jpeg|webp));base64,/i.exec(data)
  if (!prefix) return
  const base64 = data.slice(prefix[0].length)
  const bytes = Uint8Array as typeof Uint8Array & { fromBase64?(s: string): Uint8Array<ArrayBuffer> }
  try {
    let content: Uint8Array<ArrayBuffer>
    if (bytes.fromBase64) content = bytes.fromBase64(base64)
    else {
      const decoded = atob(base64)
      content = new Uint8Array(decoded.length)
      for (let i = 0; i < decoded.length; i++) content[i] = decoded.charCodeAt(i)
    }
    return URL.createObjectURL(new Blob([content], { type: prefix[1] }))
  } catch {
    // Keep the original source when the browser cannot create an object URL.
    return
  }
}

export function displayImages(root: SVGSVGElement, sources?: ImageSources) {
  const release: (() => void)[] = []
  for (const image of root.querySelectorAll('image')) {
    const link = image.getAttributeNode('href') ?? image.getAttributeNodeNS('http://www.w3.org/1999/xlink', 'href')
    if (!link) continue
    const original = link.value
    const prior = mounted.get(image)
    const data = prior?.url === original ? prior.data : sources?.get(original) ?? original
    if (prior && prior.url !== original) mounted.delete(image)
    if (data.length < large) continue
    let entry = images.get(data)
    if (!entry) {
      const url = localURL(data)
      if (!url) {
        if (data !== original) link.value = data
        continue
      }
      // Match the plate schema before reusing a URL, even when it was
      // mounted by a native image mark with different validation rules.
      const token = data.length <= 16_000_000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)
        ? 'data:image/png;base64,' + btoa(url) : undefined
      images.set(data, entry = { url, token, users: 0 })
    }
    entry.users++
    mounted.set(image, { url: entry.url, data })
    if (original !== entry.url) link.value = entry.url
    release.push(() => {
      if (--entry.users) return
      // A replacement SVG usually mounts in this same layout pass. Reuse
      // its decoded pixels across edits, but never retain closed documents.
      queueMicrotask(() => {
        if (!entry.users && images.get(data) === entry) {
          images.delete(data)
          URL.revokeObjectURL(entry.url)
        }
      })
    })
  }
  return () => { for (const unlink of release) unlink() }
}
