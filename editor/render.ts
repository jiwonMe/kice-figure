import { prepareMath } from '../src/math/prepare'
import { prepareImprints } from './print/imprint-store'
import { preparePortraits } from './diagrams/presenter/portrait-library'
import { prepareAtlas } from './maps/atlas'
import { labelRecorder, textElements, type LabelMap } from './print/text-bindings'
import type { TextSources } from '../src/print/text-source'
import type { FigureMark } from '../src/types'
import { loader, parse, View } from 'vega'
import DOMPurify from 'dompurify'
import { compileFigureInput, type MarkSources } from '../src/compile'
import { renderPrintView, applyTypography } from '../src/print/typography'
import { child, node, type Document } from './model'

type Scene = { name?: string; items: GroupItem[] }
type GroupItem = { items: Scene[]; context?: { scales: Record<string, { value: Scale }> } }
export type Scale = ((n: number) => number) & { invert?: (n: number) => number }
export type Drawing = {
  svg: string
  text?: LabelMap
  width: number
  height: number
  scales: Map<string, Scale>
  // Absolute coordinates for map moves since the last Vega render. Frames
  // share the immutable SVG string; undo only needs the previous positions.
  positions?: ReadonlyMap<string, { x: number; y: number }>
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
  const spec = compileFigureInput(doc, sources, origins, math)
  const labels = labelRecorder(doc, origins)
  const local = loader()
  local.sanitize = async (uri) => {
    if (!/^data:image\/(png|jpeg|webp);base64,/i.test(uri)) throw Error('내장 이미지 형식만 지원합니다.')
    return { href: uri }
  }
  const view = new View(parse(spec), { renderer: 'none', loader: local })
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
    annotate(root.items[0], doc, sources, scales, labels)
    const output = applyTypography(await renderPrintView(view, spec), spec)
    if (failure) throw failure
    const svg = DOMPurify.sanitize(output, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['style', 'a'],
      FORBID_ATTR: ['style'],
      ADD_DATA_URI_TAGS: ['image'],
    })
    const size = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
    return {
      svg,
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
export function positionMaps(svg: SVGSVGElement, positions: Drawing['positions']) {
  const restore: Array<() => void> = []
  if (!positions) return
  for (const [id, { x, y }] of positions) {
    for (const group of svg.querySelectorAll(`[data-layer="${id}"] > g`)) {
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
  positionMaps(el, drawing.positions)
  for (const group of el.querySelectorAll('[data-layer]')) {
    if (group.getAttribute('display') === 'none') group.remove()
    group.removeAttribute('data-layer')
  }
  return new XMLSerializer().serializeToString(el)
}
export async function imageDocument(id: string): Promise<Document> {
  const response = await fetch(`/library/${id}.png`)
  if (!response.ok) throw Error('이미지를 불러오지 못했습니다.')
  const mark = await imageMark(await response.blob())
  const { width, height } = mark.encode.update
  return { figureVersion: 1, page: { width: width.value, height: height.value }, marks: [mark] }
}
export async function imageMark(blob: Blob, page?: Pick<Drawing, 'width' | 'height'>) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(blob.type))
    throw Error('지원하지 않는 이미지 형식입니다.')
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
