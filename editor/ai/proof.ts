import { t } from '../../src/i18n/index'
import type { MathDiagramMark } from '../../src/math/types'
import { peekMath } from '../math/math-runtime'
import { mathFocus, bindChoices } from './mathFocus'
import { node, markPath, child, type Document } from '../model'
import { containsLayer, hiddenLayer, layerLocks } from '../../src/workspace/layer-selection'
import type { EditScope } from '../../src/assistant/patch'
import { currentSelection, locateSelection, focusCrop, type CurrentSelection } from './selectionContext'
import type { Frame } from '../workspace/useDocuments'
import type { FocusContext } from '../../src/assistant/protocol'
import { drawingElement, positionLayers, type Drawing } from '../render'
import type { RenderCheck } from '../../src/assistant/engine'

type Box = { x: number; y: number; w: number; h: number; label: string; index: string }
function warnings(root: SVGSVGElement, width: number, height: number) {
  const notes: string[] = []
  const outlines: Box[] = []
  const frame = root.getBoundingClientRect()
  if (!frame.width || !frame.height) return []
  const rx = width / frame.width,
    ry = height / frame.height
  const labels = new Map<string, Box>()
  for (const el of root.querySelectorAll('text')) {
    const label = el.textContent?.trim()
    if (!label || el.closest('defs,[display="none"]') || labels.size > 700) continue
    const bounds = el.getBoundingClientRect()
    if (!bounds.width || !bounds.height) continue
    const index = el.getAttribute('data-label-index') ?? ''
    const x = (bounds.left - frame.left) * rx,
      y = (bounds.top - frame.top) * ry
    const end = x + bounds.width * rx,
      bottom = y + bounds.height * ry
    const key = index || [Math.round(x), Math.round(y), label].join(':')
    const prev = labels.get(key)
    const a = Math.min(x, prev?.x ?? x),
      b = Math.min(y, prev?.y ?? y)
    labels.set(key, {
      x: a,
      y: b,
      w: Math.max(prev ? prev.x + prev.w : 0, end) - a,
      h: Math.max(prev ? prev.y + prev.h : 0, bottom) - b,
      label: (prev?.label === label ? label : (prev?.label ?? '') + label).slice(0, 40),
      index,
    })
  }
  for (const box of labels.values()) {
    const { x, y, w, h, label } = box
    if (x < -0.75 || y < -1.4 || x + w > width + 0.75 || y + h > height + 1.4)
      notes.push(t('글자가 도판 바깥으로 나갈 수 있음 · {0}', label))
    for (const q of outlines) {
      const cross = Math.min(x + w, q.x + q.w) - Math.max(x, q.x)
      const overlap = Math.min(y + h, q.y + q.h) - Math.max(y, q.y)
      if (cross <= 1 || overlap <= 1 || q.label === label) continue
      if (cross * overlap > 0.28 * Math.min(w * h, q.w * q.h))
        notes.push(t('글자가 겹칠 수 있음 · {0} / {1}', label, q.label))
      if (notes.length >= 7) break
    }
    outlines.push(box)
    if (notes.length >= 7) break
  }
  return [...new Set(notes)]
}
async function raster(source: string, limit: number, signal: AbortSignal) {
  signal.throwIfAborted()
  const img = new Image()
  img.src = source
  try {
    await img.decode()
  } catch {
    throw Error(t('도판 이미지를 준비하지 못했습니다.'))
  }
  signal.throwIfAborted()
  const w = img.naturalWidth,
    h = img.naturalHeight
  if (!w || !h) throw Error(t('도판 크기를 측정할 수 없습니다.'))
  const scale = Math.min(2.5, limit / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error(t('브라우저에서 이미지를 만들 수 없습니다.'))
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return { canvas, ctx }
}
const encode = (canvas: HTMLCanvasElement) => {
  const png = canvas.toDataURL('image/png')
  return png.length > 3200000 ? canvas.toDataURL('image/jpeg', 0.92) : png
}
export async function sampleImage(src: string, signal: AbortSignal, side = 560) {
  if (!src.startsWith('blob:') && !src.startsWith('/library/') && !src.startsWith('data:image/'))
    throw Error(t('지원하지 않는 참조 이미지입니다.'))
  return encode((await raster(src, side, signal)).canvas)
}
function paper(drawing: Drawing, hidden: Set<string>) {
  const svg = drawingElement(drawing.svg, hidden, drawing.text)
  positionLayers(svg, drawing.positions)
  svg.querySelectorAll('[data-layer][display="none"]').forEach((el) => el.remove())
  svg.setAttribute('width', String(drawing.width))
  svg.setAttribute('height', String(drawing.height))
  const holder = document.createElement('div')
  holder.setAttribute('aria-hidden', 'true')
  holder.style.cssText =
    'position:fixed;pointer-events:none;left:-20000px;top:0;opacity:0;width:max-content;height:max-content;contain:layout style'
  holder.append(svg)
  document.body.append(holder)
  return { svg, holder }
}

export async function selectionArtwork(frame: Frame, signal: AbortSignal) {
  const selected = currentSelection(frame)
  if (selected) return (await sampleSelection(frame, selected, signal, 'artwork')).image
}

export async function sampleSelection(
  frame: Frame,
  selected: CurrentSelection,
  signal: AbortSignal,
  purpose: 'context' | 'artwork' = 'context',
): Promise<FocusContext> {
  signal.throwIfAborted()
  const mark =
    purpose === 'context' && selected.math.length && selected.editable.length === 1
      ? node(frame.doc, selected.editable[0])
      : undefined
  const measurement =
    mark?.type === 'mathDiagram'
      ? await mathFocus(mark as MathDiagramMark, selected.math, selected.drives, signal)
      : undefined
  const { svg, holder } = paper(frame.drawing, frame.hidden)
  try {
    await document.fonts.ready
    signal.throwIfAborted()
    const area = locateSelection(svg, frame, selected, measurement?.grips)
    const focus: FocusContext = { info: area.info }
    if (measurement && mark) {
      const path = '/' + markPath(selected.editable[0]).join('/') + '/dsl'
      bindChoices(focus, mark as MathDiagramMark, path, measurement.choices, selected.drives)
    }
    const crop = focusCrop(svg, area, frame, purpose === 'artwork' ? selected.ids : undefined)
    if (!crop) return focus
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(crop)], { type: 'image/svg+xml' }),
    )
    try {
      focus.image = await sampleImage(url, signal, purpose === 'artwork' ? 1200 : 820)
      return focus
    } finally {
      URL.revokeObjectURL(url)
    }
  } finally {
    holder.remove()
  }
}
function eachMath(doc: Document, scope: EditScope, read: (m: MathDiagramMark, id: string) => void) {
  const fixed = new Set([...(scope.hidden ?? []), ...layerLocks(doc)])
  function visit(marks: NonNullable<Document['marks']>, prefix = '') {
    for (const [i, m] of marks.entries()) {
      const id = child(prefix, i)
      if (hiddenLayer(id, fixed)) continue
      if (m.type === 'group') visit(m.marks ?? [], id)
      if (
        m.type !== 'mathDiagram' ||
        (scope.selected?.length && !scope.selected.some((k) => containsLayer(k, id)))
      )
        continue
      read(m, id)
    }
  }
  visit(doc.marks ?? [])
}

/** The engine owns this new draft. Retain the worker's solved coordinates
 * in this version before visual review or any follow-up patch. */
export function resolveProposedMath(doc: Document, before: Document, scope: EditScope) {
  eachMath(doc, scope, (m, id) => {
    if (!m.dsl.includes('---constraints---') || node(before, id)?.dsl === m.dsl) return
    const out = peekMath(m)
    if (out?.solvedDsl) m.dsl = out.dsl
  })
}

// Typeset labels are paths in the SVG. The construction engine also sees
// their boxes and can identify an overlapping label by its source ID.
export function mathWarnings(doc: Document, scope: EditScope) {
  const notes: string[] = []
  eachMath(doc, scope, (m, id) => {
    const result = peekMath(m)
    const path = '/' + markPath(id).join('/') + '/dsl'
    for (const w of result?.scene.warnings ?? []) {
      if (notes.length >= 6) break
      notes.push([path, w.code, w.objectId, w.message.slice(0, 150)].filter(Boolean).join(' '))
    }
  })
  return notes
}
/** Use the sanitized, evaluated scene at its print dimensions. The feedback
 * image excludes all handles, guides, selection boxes and hidden layers. */
export async function inspectRender(
  drawing: Drawing,
  hidden: Set<string>,
  signal: AbortSignal,
): Promise<RenderCheck<Drawing>> {
  signal.throwIfAborted()
  const { width, height } = drawing
  if (!width || !height || width > 8192 || height > 8192)
    throw Error(t('AI 미리보기에서는 한 변이 8192 이하인 아트보드를 사용할 수 있습니다.'))
  const { svg, holder } = paper(drawing, hidden)
  const source = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }),
  )
  try {
    await document.fonts.ready
    const notes = warnings(svg, width, height)
    const { canvas, ctx } = await raster(source, 1180, signal)
    const w = canvas.width,
      h = canvas.height
    const pixels = ctx.getImageData(0, 0, w, h).data
    let left = w,
      right = -1,
      top = h,
      bottom = -1
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const at = (j * w + i) * 4
        if ((pixels[at] + pixels[at + 1] + pixels[at + 2]) / 3 > 237) continue
        if (i < left) left = i
        if (i > right) right = i
        if (j < top) top = j
        if (j > bottom) bottom = j
      }
    if (right < 0) notes.push(t('표시되는 요소가 없습니다.'))
    else if (left === 0 || right === w - 1 || top === 0 || bottom === h - 1)
      notes.push(t('도형이 도판 끝에 닿습니다. 의도한 여백인지 확인'))
    return { drawing, image: encode(canvas), notes }
  } finally {
    holder.remove()
    URL.revokeObjectURL(source)
  }
}
