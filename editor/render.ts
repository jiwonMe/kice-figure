import { t } from '../src/i18n/index'
import { sanitizeLayerSVG } from '../src/print/blend'
import { prepareMath } from '../src/math/prepare'
import { prepareImprints } from './print/imprint-store'
import { preparePortraits } from './diagrams/presenter/portrait-library'
import { prepareAtlas } from './maps/atlas'
import { labelRecorder, textElements, type LabelMap } from './print/text-bindings'
import type { TextSources } from '../src/print/text-source'
import type { FigureMark } from '../src/types'
import { loader } from 'vega'
import { figureView } from './vega-view'
import DOMPurify from 'dompurify'
import { compactImages, type ImageSources } from './canvas/display-images'
import { compileFigureInput, type MarkSources } from '../src/compile'
import { renderPrintView, applyTypography } from '../src/print/typography'
import { printPage } from '../src/workspace/artboard'
import { child, node, type Change, type Document, type Path, type RecordNode } from './model'

type Scene = { name?: string; marktype?: string; items: GroupItem[] }
type GroupItem = { items: Scene[]; context?: { scales: Record<string, { value: Scale }> } }
export type Scale = ((n: number) => number) & { invert?: (n: number) => number }
export type Drawing = {
  svg: string
  display?: { svg: string; sources: ImageSources }
  text?: LabelMap
  width: number
  height: number
  scales: Map<string, Scale>
  // A lowered group has an absolute origin. A primitive retains its path
  // coordinates and gets an offset relative to the last full Vega render.
  positions?: ReadonlyMap<string, { x: number; y: number; offset?: boolean }>
}

// The SVG renderer only needs a URL and dimensions for fixed-size images.
// Re-decoding each data URI in a new Image makes Vega wait for an extra
// resource poll, even when the same pixels are already on the board.
function embeddedImages(scene: Scene) {
  if (scene.marktype === 'group') {
    for (const group of scene.items) for (const mark of group.items) embeddedImages(mark)
  } else if (scene.marktype === 'image') {
    for (const item of scene.items as unknown as { url?: string; width?: number; height?: number; image?: unknown }[]) {
      const { url, width, height } = item
      if (width && height && typeof url === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(url))
        item.image = { src: url, url, width, height, complete: true }
    }
  }
}

// Annotate the evaluated scene (not the spec): names used by expressions and
// layout must stay untouched until Vega has resolved all dependencies.
function annotate(
  group: GroupItem,
  doc: Document,
  sources: MarkSources,
  scales: Drawing['scales'],
  labels: ReturnType<typeof labelRecorder>,
  lowered = '',
  id = '',
  path = 'marks',
) {
  const scope = node(doc, id)
  for (const s of scope.scales ?? []) {
    const scale = group.context?.scales[s.name]?.value
    if (scale) scales.set(id + ':' + s.name, scale)
  }
  sources.get(path)?.forEach((index, i) => {
    const scene = group.items[i + (scope.axes?.length ?? 0)]
    if (!scene) return
    const key = child(id, index)
    scene.name = `${scene.name ?? ''} kice-layer-${key}`.trim()
    const location = child(lowered, i)
    if (scope.marks[index].type === 'group') {
      for (const item of scene.items)
        annotate(item, doc, sources, scales, labels, location, key, `${path}[${index}].marks`)
    } else labels.attach(scene, key, location)
  })
}

export async function draw(doc: Document): Promise<Drawing> {
  const [math] = await Promise.all([prepareMath(doc.marks ?? []), prepareAtlas(doc.marks ?? []), preparePortraits(doc.marks ?? []), prepareImprints(doc.marks ?? [])])
  const sources: MarkSources = new Map(),
    scales: Drawing['scales'] = new Map()
  const origins: TextSources = new Map()
  const compact = compactImages(doc)
  const spec = compileFigureInput(compact?.doc ?? doc, sources, origins, math)
  const labels = labelRecorder(doc, origins)
  const local = loader()
  local.sanitize = async (uri) => {
    if (!/^data:image\/(png|jpeg|webp);base64,/i.test(uri)) throw Error(t('내장 이미지 형식만 지원합니다.'))
    return { href: uri }
  }
  const view = figureView(spec, local)
  let failure: unknown
  Object.assign(view, {
    error: (error: unknown) => {
      failure = error
      return view
    },
  })
  try {
    await view.runAsync()
    if (failure) throw failure
    const root = (view.scenegraph() as unknown as { root: Scene }).root
    embeddedImages(root)
    annotate(root.items[0], doc, sources, scales, labels)
    const output = applyTypography(await renderPrintView(view, spec), spec)
    if (failure) throw failure
    const svg = sanitizeLayerSVG(output, (value) => DOMPurify.sanitize(value, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['style', 'a'],
      FORBID_ATTR: ['style'],
      ADD_DATA_URI_TAGS: ['image'],
    }))
    const size = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
    return {
      svg: compact ? compact.inline(svg) : svg,
      display: compact && { svg, sources: compact.sources },
      text: labels.bindings,
      width: Number(size?.[1] ?? doc.page?.width),
      height: Number(size?.[2] ?? doc.page?.height),
      scales,
    }
  } finally {
    view.finalize()
  }
}

export function drawingElement(svg: string, hidden: Set<string>, text?: LabelMap, locks?: Set<string>) {
  const wrapper = document.createElement('div')
  wrapper.innerHTML = svg
  textElements(wrapper, text)
  for (const el of wrapper.querySelectorAll('g[class*="kice-layer-"]')) {
    const tag = Array.from(el.classList).find((c) => /^kice-layer-\d+(\.\d+)*$/.test(c))
    if (!tag) continue
    const id = tag.slice('kice-layer-'.length)
    el.setAttribute('data-layer', id)
    el.classList.remove(tag)
    if (hidden.has(id)) el.setAttribute('display', 'none')
    if (locks?.has(id)) el.setAttribute('data-locked', '')
  }
  return wrapper.firstElementChild as SVGSVGElement
}
const literalAxis = (path: Path, axis: 'x' | 'y') =>
  path.length === 6 && path[2] === 'encode' && path[3] === 'update' && path[4] === axis && path[5] === 'value'

// A rigid move on fixed paper does not need to decode images, compile the
// untouched marks, or replace their SVG. Fall back to draw() for anything
// with dependencies, partial coordinates, or layout-changing attributes.
export function moveDrawing(source: Document, drawing: Drawing, changes: Change[]): Drawing | undefined {
  if (!printPage(source) || source.layout || !changes.length || changes.length % 2) return
  const positions = new Map(drawing.positions)
  for (let i = 0; i < changes.length; i += 2) {
    const [px, x] = changes[i], [py, y] = changes[i + 1]
    if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) return
    const index = px[1]
    if (px[0] !== 'marks' || py[0] !== 'marks' || typeof index !== 'number' || py[1] !== index) return
    const id = String(index)
    const m: RecordNode | undefined = source.marks?.[index]
    if (!m || (m.name && source.marks?.length !== 1)) return
    if (m.type === 'bitmapPlate') {
      if (px.length !== 3 || py.length !== 3 || px[2] !== 'x' || py[2] !== 'y') return
      positions.set(id, { x, y })
      continue
    }
    if (!['rect', 'symbol', 'image'].includes(m.type) || m.from || m.transform || m.clip || m.anchor || m.name) return
    if (!literalAxis(px, 'x') || !literalAxis(py, 'y')) return
    const fixed: RecordNode | undefined = m.encode?.update
    if (typeof fixed?.x?.value !== 'number' || typeof fixed.y?.value !== 'number' ||
        m.encode.enter || fixed.x2 || fixed.y2 || fixed.xc || fixed.yc ||
        !Object.values(fixed).every(v => v && Object.keys(v).length === 1 && Object.hasOwn(v, 'value'))) return
    const before = drawing.positions?.get(id)
    const dx = (before?.x ?? 0) + (x - fixed.x.value)
    const dy = (before?.y ?? 0) + (y - fixed.y.value)
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
    positions.set(id, { x: dx, y: dy, offset: true })
  }
  return { ...drawing, positions }
}

export function positionLayers(svg: SVGSVGElement, positions: Drawing['positions']) {
  const restore: Array<() => void> = []
  if (!positions?.size) return
  for (const layer of svg.querySelectorAll<SVGGElement>('[data-layer]')) {
    const position = positions.get(layer.dataset.layer!)
    if (!position) continue
    const { x, y, offset } = position
    for (const group of offset ? [layer] : layer.querySelectorAll(':scope > g')) {
      const prev = group.getAttribute('transform')
      restore.push(() => {
        if (prev === null) group.removeAttribute('transform')
        else group.setAttribute('transform', prev)
      })
      group.setAttribute('transform', `translate(${x},${y})`)
    }
  }
  return () => {
    for (const fn of restore) fn()
  }
}
export function exportSVG(drawing: Drawing, hidden: Set<string>) {
  const el = drawingElement(drawing.svg, hidden)
  positionLayers(el, drawing.positions)
  for (const group of el.querySelectorAll('[data-layer]')) {
    if (group.getAttribute('display') === 'none') group.remove()
    group.removeAttribute('data-layer')
  }
  return new XMLSerializer().serializeToString(el)
}
export async function imageDocument(id: string): Promise<Document> {
  const response = await fetch(`/library/${id}.png`)
  if (!response.ok) throw Error(t('이미지를 불러오지 못했습니다.'))
  const mark = await imageMark(await response.blob())
  const { width, height } = mark.encode.update
  return { figureVersion: 1, page: { width: width.value, height: height.value }, marks: [mark] }
}
export async function imageMark(blob: Blob, page?: Pick<Drawing, 'width' | 'height'>) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(blob.type))
    throw Error(t('지원하지 않는 이미지 형식입니다.'))
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  const img = new Image()
  img.src = url
  await img.decode()
  const scale = page ? Math.min(1, (page.width * 0.7) / img.width, (page.height * 0.7) / img.height) : 1
  const width = img.width * scale,
    height = img.height * scale
  const update = {
    url: { value: url },
    x: { value: page ? (page.width - width) / 2 : 0 },
    y: { value: page ? (page.height - height) / 2 : 0 },
    width: { value: width },
    height: { value: height },
    opacity: { value: 1 },
  }
  return { type: 'image', encode: { update } } satisfies FigureMark
}
