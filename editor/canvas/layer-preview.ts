import { syncChartEdits } from '../../src/charts/plot-links'
import { developSurveys } from '../../src/earth/isoline/open'
import type { FigureMark } from '../../src/types'
import { printPage } from '../../src/workspace/artboard'
import { apply, markPath, node, parent, type Change, type Document, type RecordNode } from '../model'
import { draw, drawingElement, type Drawing } from '../render'
import { scienceKind } from '../science-catalog'

export type Sample = { source: Document; id: string; changes: Change[]; key: string }
type Patch = { id: string; layer: SVGGElement; reuseImage: boolean }
export type Draft = Pick<Sample, 'source' | 'id'> & { doc: Document } & (
  | { kind: 'map'; moveOnly: boolean }
  | { kind: 'paper'; w: number; h: number }
  | { kind: 'layer'; patches: Patch[]; defs: SVGDefsElement | null }
  | { kind: 'page'; drawing: Drawing }
)

const simple = new Set(['rule', 'rect', 'text', 'symbol', 'image', 'path', 'arc'])
function independent(doc: Document, id: string, m: RecordNode) {
  // A facet or a layout can repeat or reposition this mark in multiple groups.
  for (let key = parent(id); key; key = parent(key)) {
    const group = node(doc, key)
    if (group.from || group.layout || group.transform) return false
  }
  if (m.from || m.anchor || m.transform || m.clip) return false
  if (m.type === 'worldMap' || m.type === 'koreaMap') return false
  if (scienceKind(m.type) || ['table', 'circuit', 'verticalText', 'fraction'].includes(m.type)) return true
  return simple.has(m.type) && Object.values(m.encode ?? {}).every((phase) =>
    Object.values(phase as RecordNode).every((q) => q && Object.hasOwn(q, 'value')),
  )
}

// A plate's own pixels are already decoded in the live SVG. Use a small
// local stand-in for layout only. It must never reach the board or an export.
const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttQAAAABJRU5ErkJggg=='
function geometry(m: RecordNode, original: RecordNode) {
  if (m.type !== original.type) return m
  if (m.type === 'bitmapPlate' && m.url === original.url) return { ...m, url: pixel }
  if (m.type !== 'image' || !m.encode) return m
  const phase = m.encode.update?.url ? 'update' : 'enter'
  const enc = m.encode[phase]
  if (!enc?.url || !enc.width || !enc.height || enc.url.value !== original.encode?.[phase]?.url?.value) return m
  return { ...m, encode: { ...m.encode, [phase]: { ...enc, url: { value: pixel } } } }
}

export async function renderSample({ source, id, changes }: Sample): Promise<Draft> {
  const next = apply(source, changes)
  if (!id && next.page && printPage(next) && changes.every(([path]) =>
    path.length === 2 && path[0] === 'page' && (path[1] === 'width' || path[1] === 'height'))) {
    return { source, doc: next, id, kind: 'paper', w: next.page.width, h: next.page.height }
  }
  const doc = developSurveys(syncChartEdits(source, next))
  const m = node(doc, id)
  const base = markPath(id)
  const draft = { source, doc, id }
  if ((m?.type === 'worldMap' || m?.type === 'koreaMap') &&
      changes.every(([path]) => base.every((field, i) => path[i] === field))) {
    if (m.width <= 0 || m.height <= 0 || m.scale <= 0 || m.stretchY <= 0) throw Error('Invalid map geometry')
    const moveOnly = changes.every(
      ([path]) => path.length === base.length + 1 && ['x', 'y'].includes(String(path.at(-1))),
    )
    return { ...draft, kind: 'map', moveOnly }
  }
  // A data edit, linked chart or a layout dependency can affect other
  // marks. Keep the complete renderer for those, with one job in flight.
  if (doc === next && printPage(doc) && !doc.layout) {
    const ids = new Set<string>()
    for (const [path] of changes) {
      const parts: number[] = []
      for (let i = 0; path[i] === 'marks' && typeof path[i + 1] === 'number'; i += 2) {
        parts.push(Number(path[i + 1]))
      }
      ids.add(parts.join('.'))
    }
    const items = [...ids].map(id => ({ id, mark: node(doc, id) }))
    if (items.every(({ id, mark }) => id && mark && node(source, id) && independent(doc, id, mark))) {
      const { page, typography, config, background } = doc
      const marks = items.map(({ id, mark }) => geometry(mark, node(source, id)) as FigureMark)
      const preview = await draw({ figureVersion: 1, page, typography, config, background, marks })
      const svg = drawingElement(preview.svg, new Set())
      const layers = svg.querySelectorAll<SVGGElement>('[data-layer]')
      if (layers.length === items.length && items.every((_, i) => layers[i].dataset.layer === String(i))) {
        const patches = items.map(({ id, mark }, i) => {
          const layer = layers[i]
          layer.dataset.layer = id
          return { id, layer, reuseImage: marks[i] !== mark }
        })
        return { ...draft, kind: 'layer', patches, defs: svg.querySelector<SVGDefsElement>(':scope > defs') }
      }
    }
  }
  return { ...draft, kind: 'page', drawing: await draw(doc) }
}

// Do not detach/reinsert the mark per sample. Besides losing the decoded
// image, structural changes invalidate styles all the way up to the editor.
// Record the first value of each attribute/text node so cancel is lossless.
function patchLayer(root: SVGElement) {
  const attributes = new Map<Element, Map<string, Attr | null>>()
  const content = new Map<Element, Node[]>()
  const text = new Map<Node, string | null>()
  function remember(el: Element, name: string) {
    let attrs = attributes.get(el)
    if (!attrs) attributes.set(el, attrs = new Map())
    if (!attrs.has(name)) {
      const current = el.getAttributeNode(name)
      attrs.set(name, current ? current.cloneNode() as Attr : null)
    }
  }
  function sync(el: Element, sample: Element, reuseImage: boolean, original = true) {
    // Keep editor annotations, including text hit targets. The remaining
    // attributes are from two sanitized SVGs produced by the same renderer.
    const keepSource = reuseImage && el.localName === 'image'
    for (const name of el.getAttributeNames()) {
      if (keepSource && (name === 'href' || name === 'xlink:href')) continue
      if (!name.startsWith('data-') && name !== 'style' && !sample.hasAttribute(name)) {
        if (original) remember(el, name)
        el.removeAttribute(name)
      }
    }
    for (const a of sample.attributes) {
      if (keepSource && a.localName === 'href') continue
      if (el.getAttribute(a.name) === a.value) continue
      if (original) remember(el, a.name)
      el.setAttributeNS(a.namespaceURI, a.name, a.value)
    }
    // A bend or label can change the topology. Keep unaffected siblings
    // mounted, and never insert the layout stand-in, even in a new subtree.
    const children = Array.from(sample.childNodes)
    if (children.length !== el.childNodes.length || children.some((n, i) => n.nodeName !== el.childNodes[i].nodeName)) {
      const image = reuseImage && sample.querySelector('image')
      if (image) {
        const live = el.querySelector('image')
        if (!live) return
        // SVG 1.1 uses xlink:href, SVG 2 uses href. Do not leave a
        // placeholder in either attribute if a note changes the subtree.
        for (const a of Array.from(image.attributes)) if (a.localName === 'href') image.removeAttributeNode(a)
        for (const a of live.attributes) if (a.localName === 'href') image.setAttributeNS(a.namespaceURI, a.name, a.value)
      }
      if (original && !content.has(el)) content.set(el, Array.from(el.childNodes))
      el.replaceChildren(...children)
      return
    }
    const keep = original && !content.has(el)
    children.forEach((child, i) => {
      const current = el.childNodes[i]
      if (current instanceof Element && child instanceof Element) sync(current, child, reuseImage, keep)
      else if (current.nodeValue !== child.nodeValue) {
        if (keep && !text.has(current)) text.set(current, current.nodeValue)
        current.nodeValue = child.nodeValue
      }
    })
  }
  return {
    show(layer: SVGElement, reuseImage = false) {
      sync(root, layer, reuseImage)
    },
    clear() {
      for (const [el, nodes] of content) el.replaceChildren(...nodes)
      for (const [el, attrs] of attributes) {
        for (const [name, old] of attrs) {
          if (old) el.setAttributeNodeNS(old)
          else el.removeAttribute(name)
        }
      }
      for (const [node, value] of text) node.nodeValue = value
      attributes.clear()
      content.clear()
      text.clear()
    },
  }
}

export function layerPreview(svg: SVGSVGElement) {
  const patches = new Map<string, ReturnType<typeof patchLayer>>()
  let roots: Map<string, SVGGElement> | undefined
  let defs: SVGDefsElement | undefined
  let definitions: ReturnType<typeof patchLayer> | undefined
  return {
    show(draft: Extract<Draft, { kind: 'layer' }>) {
      const active = new Set(draft.patches.map(item => item.id))
      for (const [id, patch] of patches) {
        if (active.has(id)) continue
        patch.clear()
        patches.delete(id)
      }
      if (draft.defs) {
        if (!defs) {
          defs = svg.appendChild(draft.defs)
          definitions = patchLayer(defs)
        } else definitions!.show(draft.defs)
      } else if (defs) {
        defs.remove()
        defs = definitions = undefined
      }
      if (!roots && active.size > 1) {
        roots = new Map()
        for (const el of svg.querySelectorAll<SVGGElement>('[data-layer]')) roots.set(el.dataset.layer!, el)
      }
      for (const { id, layer, reuseImage } of draft.patches) {
        let patch = patches.get(id)
        if (!patch) {
          const root = roots?.get(id) ?? svg.querySelector<SVGGElement>(`[data-layer="${id}"]`)
          if (!root || root.closest('[display="none"]')) continue
          patches.set(id, patch = patchLayer(root))
        }
        patch.show(layer, reuseImage)
      }
    },
    clear() {
      for (const patch of patches.values()) patch.clear()
      patches.clear()
      defs?.remove()
      defs = definitions = undefined
    },
  }
}
