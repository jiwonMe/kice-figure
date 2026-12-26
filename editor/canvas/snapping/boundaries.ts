import { t as tr } from '../../../src/i18n/index'
import { mapBoundaries } from '../../../src/maps/point-snap'
import svgpath from 'svgpath'
import { drawingSurfaces } from '../../../src/drawing/snap-surfaces'
import type { RulerGuide } from '../../../src/drawing/ruler-guides'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { outlineEdges } from '../../../src/graphics/snap/outline'
import { edgePath } from '../../../src/graphics/snap/edges'
import type { Boundary } from '../../../src/graphics/snap/pick'
import { readSource } from '../../../src/math/source'
import { mathBoundaries, sheetBorder } from '../../../src/math/snapping/boundaries'
import type { FigureMark } from '../../../src/types'
import { peekMath } from '../../math/math-runtime'
import { node, names, type Document } from '../../model'

type Board = {
  width: number
  height: number
  rulers: RulerGuide[]
  skip?: string
  moving?: ReadonlySet<string>
  mapDetail?: number
  origin?: Point
}
const matrixValues = ({ a, b, c, d, e, f }: DOMMatrix) =>
  [a, b, c, d, e, f].map((n) => (Math.abs(n - Math.round(n)) < 1e-7 ? Math.round(n) : n))
const pathOnBoard = (d: string, m: DOMMatrix) => svgpath(d).matrix(matrixValues(m)).toString()

function transformed(q: Boundary, m: DOMMatrix, z: number): Boundary {
  const [a, b, c, d, e, f] = matrixValues(m)
  const point = (p: Point) => ({ x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f })
  const path = q.path ? pathOnBoard(q.path, m) : undefined
  // ClassGeo and native groups normally add a translation only. Preserve
  // exact arcs and endpoints, including the support of a dashed line.
  const edges =
    a === 1 && b === 0 && c === 0 && d === 1
      ? q.edges.map(({ a, b, arc }) => ({
          a: point(a),
          b: point(b),
          ...(arc && { arc: { ...arc, center: point(arc.center) } }),
        }))
      : outlineEdges(pathOnBoard(q.edges.map(edgePath).join(''), m), 0.012 / z)
  return { ...q, edges, vertices: q.vertices?.map(point), path }
}

const invisible = '[display="none"],[visibility="hidden"],[opacity="0"],defs,clipPath,mask,pattern,marker,symbol'
const skipGlyphs = new Set([
  'text',
  'verticalText',
  'fraction',
  'footnotes',
  'arrowhead',
  'swatchLegend',
  'plotGuide',
])
const primitive = new Set(['rect', 'rule', 'symbol', 'path', 'line', 'area', 'arc', 'image'])
const transparent = (color: string) =>
  !color || color === 'none' || color === 'transparent' || color === 'rgba(0, 0, 0, 0)'

/** Vega emits paths even for rects and symbols. Read the actual lowered
 * geometry so nested translations, data scales, corner radii and custom
 * SVG shapes agree with the ink the author sees. */
function ink(el: SVGGraphicsElement, m: DOMMatrix, type: string, label: string, z: number): Boundary | undefined {
  if (el.closest(invisible)) return
  if (el instanceof SVGImageElement) {
    const { x, y, width, height } = el.getBBox()
    return transformed({ ...sheetBorder(width, height, { x, y }), label: tr('이미지 가장자리') }, m, z)
  }
  const style = getComputedStyle(el)
  const stroke =
    !transparent(style.stroke) && parseFloat(style.strokeOpacity) > 0 && parseFloat(style.strokeWidth) > 0
  if (style.visibility === 'hidden' || style.display === 'none' || parseFloat(style.opacity) === 0) return
  if (!stroke && (transparent(style.fill) || parseFloat(style.fillOpacity) === 0)) return
  const isShape = primitive.has(type)
  if (!isShape) {
    const r = el.getBoundingClientRect()
    if (Math.max(r.width, r.height) < 9 || (!stroke && Math.min(r.width, r.height) < 4)) return
  }
  if (el instanceof SVGLineElement) {
    if (!stroke) return
    const a = { x: el.x1.baseVal.value, y: el.y1.baseVal.value },
      b = { x: el.x2.baseVal.value, y: el.y2.baseVal.value }
    return transformed({ id: '', label, kind: 'line', edges: [{ a, b }], vertices: [a, b] }, m, z)
  }
  let d = ''
  if (el instanceof SVGPathElement) d = el.getAttribute('d') ?? ''
  else if (el instanceof SVGRectElement) {
    const { x, y, width, height } = el.getBBox()
    const rx = Math.min(el.rx.baseVal.value || el.ry.baseVal.value, width / 2),
      ry = Math.min(el.ry.baseVal.value || el.rx.baseVal.value, height / 2)
    const turn = (u: number, v: number) => 'a' + rx + ' ' + ry + ' 0 0 1 ' + u + ' ' + v
    d =
      rx && ry
        ? 'M' +
          (x + rx) +
          ' ' +
          y +
          'h' +
          (width - 2 * rx) +
          turn(rx, ry) +
          'v' +
          (height - 2 * ry) +
          turn(-rx, ry) +
          'h' +
          (2 * rx - width) +
          turn(-rx, -ry) +
          'v' +
          (2 * ry - height) +
          turn(rx, -ry) +
          'Z'
        : 'M' + x + ' ' + y + 'h' + width + 'v' + height + 'h' + -width + 'Z'
  } else if (el instanceof SVGCircleElement || el instanceof SVGEllipseElement) {
    const x = el.cx.baseVal.value,
      y = el.cy.baseVal.value
    const [rx, ry] =
      el instanceof SVGCircleElement
        ? [el.r.baseVal.value, el.r.baseVal.value]
        : [el.rx.baseVal.value, el.ry.baseVal.value]
    const arc = 'a' + rx + ' ' + ry + ' 0 1 0 '
    d = 'M' + (x - rx) + ' ' + y + arc + 2 * rx + ' 0' + arc + -2 * rx + ' 0'
  } else if (el instanceof SVGPolylineElement || el instanceof SVGPolygonElement) {
    d = 'M' + (el.getAttribute('points') ?? '') + (el instanceof SVGPolygonElement ? 'Z' : '')
  }
  if (!d || d.length > 500000) return
  const path = pathOnBoard(d, m)
  const edges = outlineEdges(path, 0.012 / z)
  if (!edges.length) return
  const closed =
    /z\s*$/i.test(d) ||
    type === 'symbol' ||
    type === 'rect' ||
    type === 'area' ||
    type === 'arc' ||
    el instanceof SVGCircleElement ||
    el instanceof SVGEllipseElement
  const corners = !/[aqcst]/i.test(d) && edges.length <= 48 && (isShape || edges.length <= 6)
  const vertices = corners ? [...edges.map((e) => e.a), ...(closed ? [] : [edges.at(-1)!.b])] : undefined
  return {
    id: '',
    kind: closed ? 'shape' : 'line',
    label: type === 'symbol' && edges.every((e) => e.arc) ? tr('원') : label,
    vertices,
    edges,
    path: edges.length > 600 ? undefined : path,
  }
}

export function boardBoundaries(svg: SVGSVGElement, doc: Document, z: number, opts: Board): Boundary[] {
  const { width, height, rulers, origin, skip, moving } = opts
  const x = -(origin?.x ?? 0),
    y = -(origin?.y ?? 0)
  const targets: Boundary[] = [
    { ...sheetBorder(width, height, { x, y }), id: '@board', label: tr('아트보드 가장자리') },
  ]
  for (const [i, line] of rulers.entries()) {
    const vertical = line.axis === 'x'
    const a = vertical ? { x: x + line.at, y } : { x, y: y + line.at }
    const b = vertical ? { ...a, y: y + height } : { ...a, x: x + width }
    targets.push({
      id: '@ruler:' + i,
      kind: 'guide',
      label: vertical ? tr('세로 안내선') : tr('가로 안내선'),
      edges: [{ a, b }],
    })
  }
  const root = svg.getScreenCTM()?.inverse()
  if (!root || !Number.isFinite(root.a)) return targets
  const frame = new DOMMatrix().translate(x, y).multiply(root)
  const seen = new Set<string>()
  let count = 0
  for (const layer of svg.querySelectorAll<SVGGElement>('[data-layer]')) {
    const id = layer.dataset.layer!
    if (
      (skip && (id.startsWith(skip + '.') || (skip === id && !moving?.size))) ||
      layer.closest(invisible) ||
      !layer.getClientRects().length
    )
      continue
    const m = node(doc, id) as FigureMark
    if (!m || m.type === 'group' || skipGlyphs.has(m.type)) continue
    const local = layer.getScreenCTM()
    if (!local) continue
    const prefix = '@ink:' + id + ':'
    if (
      (skip === id && (m.type === 'worldMap' || m.type === 'koreaMap')) ||
      m.type === 'mathDiagram' ||
      m.type === 'contourDrawing' ||
      m.type === 'drawingGuide' ||
      m.type === 'bitmapPlate'
    ) {
      if (seen.has(id)) continue
      seen.add(id)
      const tx = frame.multiply(local).translate(m.x, m.y)
      let rows: Boundary[]
      if (m.type === 'mathDiagram') {
        if (skip === id) continue
        const v = peekMath(m)
        if (!v) continue
        rows = mathBoundaries(readSource(v.dsl), v, z).filter((q) => q.kind !== 'border')
      } else if (m.type === 'worldMap' || m.type === 'koreaMap')
        rows = mapBoundaries(m, undefined, moving, opts.mapDetail)
      else rows = drawingSurfaces(m, z, skip === id ? moving : undefined)
      for (const q of rows) targets.push(transformed({ ...q, id: prefix + q.id }, tx, z))
      continue
    }
    if (skip === id) continue
    const label = names[m.type] ?? tr('윤곽선')
    for (const el of layer.querySelectorAll<SVGGraphicsElement>(
      'path,line,rect,circle,ellipse,polyline,polygon,image',
    )) {
      if (el.closest('[data-layer]') !== layer) continue
      if (count >= 2000) break
      const ctm = el.getScreenCTM()
      if (!ctm) continue
      const t = ink(el, frame.multiply(ctm), m.type, label, z)
      if (!t) continue
      t.id = prefix + count++
      targets.push(t)
    }
  }
  return targets
}
