import { t } from '../../src/i18n/index'
import { isLinked } from '../../src/authoring/custom/object'
import { sharedHandles } from '../properties/linked/handles'
import { layerOrigin } from './useLayerOrigin'
import { printPage } from '../../src/workspace/artboard'
import { fractionHandles } from '../print/fraction-handles'
import type { FractionMark } from '../../src/types'
import { verticalHandles } from '../print/vertical-handles'
import type { VerticalTextMark } from '../../src/types'
import { primitiveHandles } from '../drawing/primitive-handles'
import { markTranslation, unionBounds as union } from '../../src/workspace/layer-geometry'
import {
  at,
  lookup,
  markPath,
  node,
  parent,
  round,
  type Path,
  type Change,
  type Document,
  type RecordNode,
} from '../model'
import type { GizmoShape } from './gizmo-shapes'
import { plotHandles } from '../charts/plot-handles'
import { scienceKind } from '../science-catalog'
import { scienceHandles } from '../science-handles'
import { mapHandles } from '../maps/map-handles'
import type { MapMark } from '../maps/map-preview'
import { captionHeight, tableEdges } from '../charts/table/edges'
import { layoutColumns } from '../../src/charts/table'
import type { TableMark } from '../../src/charts/table-types'
import type { Drawing, Scale } from '../render'
import type { CircuitMark } from '../../src/circuits/circuit-types'
import { partBounds } from '../../src/circuits/circuit-palette'
import { inlineRange } from '../../src/circuits/circuit-sheet'

export type Box = { x: number; y: number; w: number; h: number }
export type Drag = (dx: number, dy: number, shift?: boolean, precise?: boolean, independent?: boolean) => Change[]
export type LinkPreview = {
  bond?: boolean
  origin: { x: number; y: number }
  d: string
  to: { x: number; y: number }
  angle: number
  outline?: string
  text: string
}
export type LinkDrop = (
  dx: number,
  dy: number,
  z: number,
  shift: boolean,
  tap?: boolean,
) => {
  preview: LinkPreview
  offer?: import('../diagrams/FlowChoice').CreateConnected
  apply?: { part: string; mark: import('../../src/types').FigureMark }
}
export type Handle = {
  linkDrop?: LinkDrop
  /** A drag starting on an edge can create a point at the projected hit.
   * Use its actual coordinates for magnets even with a generous stroke hitbox. */
  grab?: (dx: number, dy: number) => Drag | { drag: Drag; point: { x: number; y: number } }
  centerDrag?: Drag
  /** Connected boundaries in a row share one calculation when moved together. */
  jointDrag?: { group: string; index: number; move: (indices: number[], keyboard?:boolean) => Drag }
  /** This part has its own Alt gesture, e.g. reset to automatic spacing. */
  handlesAlt?: boolean
  /** Adjust a selected part without making its resize grip the new selection. */
  keepSelection?: boolean
  showFor?: string[]
  nudge?: Drag
  visual?: GizmoShape
  click?: Change[] | (() => Change[])
  focus?: string
  x: number
  y: number
  drag: Drag
  cursor: string
  label: string
}
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function measure(el: Element, base: DOMRect, z: number): Box {
  const b = el.getBoundingClientRect()
  return { x: (b.left - base.left) / z, y: (b.top - base.top) / z, w: b.width / z, h: b.height / z }
}
export function partMovement(
  mark: CircuitMark,
  id: string,
  b: ReturnType<typeof partBounds>[number],
): Drag | undefined {
  const part = mark.components[b.index]
  if (!('wire' in part)) return
  const { min, max } = inlineRange(mark, part)
  const path = [...markPath(id), 'components', b.index, 'placement', 'at']
  return (dx, dy) => {
    const at = Math.max(min, Math.min(max, b.project(dx, dy)))
    return [[path, at]]
  }
}
export function movement(doc: Document, id: string, focusPart?: string): Drag | undefined {
  if (!id) return
  const m = node(doc, id),
    p = markPath(id)
  if (focusPart && (scienceKind(m.type) || m.type === 'koreaMap' || m.type === 'worldMap')) {
    const part = scienceHandles(m, p, 1, [focusPart]).find((h) => h.focus === focusPart)
    return part?.nudge ?? part?.drag
  }
  if (m.type === 'circuit' && focusPart) {
    const mark = m as CircuitMark
    const part = partBounds(mark).find((b) => b.id === focusPart)
    return part && partMovement(mark, id, part)
  }
  return markTranslation(m, p)
}
export function gizmo(
  doc: Document,
  id: string,
  drawing: Drawing,
  svg: SVGSVGElement,
  z: number,
  focused?: string[],
): { handles: Handle[]; boxes: Box[]; frame?: Box } {
  const base = svg.getBoundingClientRect(),
    p = markPath(id),
    m = node(doc, id),
    scope = parent(id)
  const elements = Array.from(svg.querySelectorAll<SVGGElement>(`[data-layer="${id}"]`)).filter(
    (el) => el.getClientRects().length,
  )
  const handles: Handle[] = []
  const boxes: Box[] = []
  if (!m || (id && !elements.length)) return { handles, boxes }
  // Map boxes use authored coordinates. Do not measure hundreds of paths or
  // include the temporary motion transform a second time in the gizmo.
  const mapLayer = m.type === 'worldMap' || m.type === 'koreaMap'
  const box =
    id && !mapLayer
      ? union(
          elements.map((el) => {
            // A Vega group has a zero-area background at its local origin.
            // Exclude it so the frame follows the printed diagram's real bounds.
            const ink = scienceKind(m.type) || m.type === 'group' ? el.querySelector(':scope > g > g') : null
            return measure(ink ?? el, base, z)
          }),
        )
      : { x: 0, y: 0, w: drawing.width, h: drawing.height }
  const origin = mapLayer ? elements[0]?.parentNode : elements[0]
  const offset = origin instanceof SVGGraphicsElement ? layerOrigin(svg, origin) : undefined
  const ox = offset?.x ?? 0,
    oy = offset?.y ?? 0
  if (isLinked(m)) {
    return { handles: id && !m.locked ? sharedHandles(m, p, ox, oy, z) : [], boxes: [], frame: box }
  }
  if (id && m.type === 'fraction' && !m.from) {
    const rule = elements[0]?.querySelector('.mark-rule line')
    if (rule)
      return { handles: fractionHandles(m as FractionMark, p, measure(rule, base, z)), boxes: [], frame: box }
  }
  if (id && m.type === 'verticalText')
    return { handles: verticalHandles(m as VerticalTextMark, p, box, ox, oy), boxes: [], frame: box }
  if (id && scienceKind(m.type)) {
    for (const h of scienceHandles(m, p, z, focused)) {
      handles.push({ ...h, x: ox + (m.x ?? 0) + h.x, y: oy + (m.y ?? 0) + h.y })
    }
    return { handles, boxes: [], frame: box }
  }
  const handle = (x: number, y: number, label: string, cursor: string, drag: Drag, visual?: GizmoShape) => {
    if (num(x) && num(y)) handles.push({ x, y, label, cursor, drag, visual })
  }
  const direct = (x: number, y: number, xp: Path, yp: Path, x0 = x, y0 = y) =>
    handle(ox + x, oy + y, t('위치'), 'move', (dx, dy) => [
      [xp, round(x0 + dx)],
      [yp, round(y0 + dy)],
    ])
  const findScale = (name: string): Scale | undefined => {
    let s = scope
    for (;;) {
      const v = drawing.scales.get(s + ':' + name)
      if (v || !s) return v
      s = parent(s)
    }
  }
  const src = lookup(doc, id, 'data', m.from?.data ?? m.nodes?.data)
  const rows = src && at(doc, src).values
  const data = src && Array.isArray(rows) ? [...src, 'values'] : undefined
  if (m.type === 'barSeries' || m.type === 'interval') {
    const series = m.type === 'interval' ? [m.extent?.to] : m.series
    const scale = findScale(m.valueScale ?? m.extent?.scale)
    const horiz = m.orient === 'horizontal'
    const bars =
      m.type === 'interval'
        ? elements
        : elements.flatMap((el) => Array.from(el.querySelectorAll('g.mark-rect[class*="__kice_bars_"]')))
    bars.forEach((group, j) => {
      const field = series[j]?.field
      const indices: number[] = data
        ? rows
            .map((_: unknown, i: number) => i)
            .filter((i: number) => m.type === 'interval' || (num(rows[i][field]) && rows[i][field] !== 0))
        : []
      Array.from(group.children).forEach((el, i) => {
        const b = measure(el, base, z)
        boxes.push(b)
        const index = indices[i],
          v = rows?.[index]?.[field]
        if (!data || !num(v) || !scale?.invert || elements.length > 1) return
        const end = horiz ? b.x + (scale(v) > scale(0) ? b.w : 0) : b.y + (scale(v) > scale(0) ? b.h : 0)
        const drag: Drag = (dx, dy) => [
          [[...data, index, field], round(scale.invert!(scale(v) + (horiz ? dx : dy)))],
        ]
        const span = horiz ? b.h : b.w
        const baseline = horiz ? b.x + b.w / 2 : b.y + b.h / 2
        handle(
          horiz ? end : b.x + b.w / 2,
          horiz ? b.y + b.h / 2 : end,
          `${field} · ${v}`,
          horiz ? 'ew-resize' : 'ns-resize',
          drag,
          { kind: 'valueEdge', vertical: !horiz, span, value: v, baseline: 2 * (baseline - end) },
        )
      })
    })
    if (m.legend && num(m.legend.x) && num(m.legend.y))
      direct(m.legend.x, m.legend.y, [...p, 'legend', 'x'], [...p, 'legend', 'y'])
  }
  if (m.type === 'koreaMap' || m.type === 'worldMap') return mapHandles(m as MapMark, p, ox, oy, z)
  if (m.type === 'circuit') {
    m.nodes.forEach((n: RecordNode, i: number) => {
      handle(ox + (m.x ?? 0) + n.x, oy + (m.y ?? 0) + n.y, t('접속점 {0}', n.id), 'move', (dx, dy) => [
        [[...p, 'nodes', i, 'x'], round(n.x + dx)],
        [[...p, 'nodes', i, 'y'], round(n.y + dy)],
      ])
    })
    return { boxes: [], handles }
  }
  // Freeze the resolved pair on either side of a dragged divider.
  if (m.type === 'table') {
    const table = m as TableMark,
      { grid, runs } = tableEdges(table),
      lift = captionHeight(table),
      columns = grid?.columns ?? layoutColumns(table)
    let x = ox + table.x,
      y = oy + table.y
    const rowSize = (i: number) => table.rows?.[i]?.height ?? table.rowHeight ?? (table.fontSize ?? 18) * 1.6
    const height = grid?.height ?? box.h
    columns.forEach(({ width }, i) => {
      x += width
      if (i === columns.length - 1) return
      const next = columns[i + 1].width
      handle(
        x,
        y,
        t('열 너비'),
        'ew-resize',
        (dx) => {
          const w = Math.min(width + next - 1, Math.max(1, round(width + dx)))
          const updated = columns.map((c, j) => ({
            ...c,
            width: j === i ? w : j === i + 1 ? width + next - w : c.width,
          }))
          return [[[...p, 'columns'], updated]]
        },
        { kind: 'tableEdge', column: true, span: height, value: width, runs: runs(true, i), lift },
      )
    })
    table.rows?.forEach((_, i) => {
      const h = rowSize(i)
      y = grid ? oy + table.y + grid.ys[i+1] : y + h
      handle(
        ox + table.x,
        y,
        t('행 높이'),
        'ns-resize',
        (_, dy) => [[[...p, 'rows', i, 'height'], Math.max(1, round(h + dy))]],
        { kind: 'tableEdge', column: false, span: x - ox - table.x, value: h, runs: runs(false, i) },
      )
    })
    handle(
      x,
      oy + table.y,
      t('표 너비'),
      'ew-resize',
      (dx) => {
        const i = columns.length - 1,
          w = columns[i].width
        const delta = Math.max(1 - w, round(dx))
        const edits: Change[] = [
          [[...p, 'columns'], columns.map((c, j) => (j === i ? { ...c, width: w + delta } : c))],
        ]
        if (table.width !== undefined) edits.push([[...p, 'width'], table.width + delta])
        return edits
      },
      { kind: 'tableEdge', column: true, span: height, value: x - ox - table.x, runs: runs(true, columns.length-1), lift },
    )
  }
  if (!boxes.length) boxes.push(box)
  if (data && m.type === 'plotSeries') {
    const line = elements.find((el) => el.classList.contains('mark-line'))?.querySelector('path')
    const path = line?.getAttribute('d') ?? undefined
    handles.push(
      ...plotHandles(m as import('../../src/types').PlotSeriesMark, rows, data, findScale, ox, oy, path, z),
    )
    if (handles.length) return { handles, boxes: [] }
  }
  if (m.type === 'nodeLink' && data) {
    const x = m.nodes.x ?? 'x',
      y = m.nodes.y ?? 'y'
    rows.forEach((r: RecordNode, i: number) => direct(r[x], r[y], [...data, i, x], [...data, i, y]))
  }
  const controls = !id && printPage(doc) ? undefined : primitiveHandles(m, p, box, ox, oy, z)
  if (controls)
    return {
      boxes:
        m.type === 'rule' ||
        (m.type === 'symbol' && (!m.encode?.update?.shape || m.encode.update.shape.value === 'circle'))
          ? []
          : boxes,
      handles: controls,
    }
  const phase = m.encode?.update ? 'update' : 'enter',
    enc = m.encode?.[phase]
  const channel = (k: string) => [...p, 'encode', phase, k, 'value']
  if (m.type === 'rule' && enc)
    for (const end of ['', '2']) {
      const x = 'x' + end,
        y = 'y' + end
      if (num(enc[x]?.value) && num(enc[y]?.value) && !enc[x].scale && !enc[y].scale)
        direct(enc[x].value, enc[y].value, channel(x), channel(y))
    }
  if (m.type === 'plotFrame' || (m.plot && m.type === 'group') || m.type === 'plotAxis') {
    const path = [...markPath(m.type === 'group' ? id : scope), 'plot'],
      plot = at(doc, path)
    if (plot)
      for (const x of ['left', 'right'])
        for (const y of ['top', 'bottom']) {
          if (num(plot[x]) && num(plot[y])) {
            const left = x === 'left',
              top = y === 'top',
              otherX = plot[left ? 'right' : 'left'],
              otherY = plot[top ? 'bottom' : 'top']
            if (!num(otherX) || !num(otherY)) continue
            const bound = (n: number, edge: number, before: boolean) =>
              before ? Math.min(round(n), edge - 1) : Math.max(round(n), edge + 1)
            handle(
              ox + plot[x] + (m.type === 'group' ? (enc?.x?.value ?? 0) : 0),
              oy + plot[y] + (m.type === 'group' ? (enc?.y?.value ?? 0) : 0),
              t('{0}{1} 모서리', (top ? t('위') : t('아래')), (left ? t(' 왼쪽') : t(' 오른쪽'))),
              left === top ? 'nwse-resize' : 'nesw-resize',
              (dx, dy) => [
                [[...path, x], bound(plot[x] + dx, otherX, left)],
                [[...path, y], bound(plot[y] + dy, otherY, top)],
              ],
              { kind: 'frameCorner', left, top, w: Math.abs(otherX - plot[x]), h: Math.abs(otherY - plot[y]) },
            )
          }
        }
  }
  const size = m.page ?? m
  const sz = (k: string) => (num(size[k]) ? [...p, ...(m.page ? ['page'] : []), k] : channel(k))
  const grow: Drag = (dx, dy) => {
    const result: Change[] = []
    for (const [k, delta] of [
      ['width', dx],
      ['height', dy],
    ] as const) {
      const v = size[k] ?? enc?.[k]?.value
      if (num(v) && !enc?.[k]?.scale) result.push([sz(k), Math.max(1, round(v + delta))])
    }
    return result
  }
  if ((id || !printPage(doc)) && m.type !== 'table' && grow(0, 0).length)
    handle(box.x + box.w, box.y + box.h, t('크기'), 'nwse-resize', grow)
  if (m.type === 'text' && num(enc?.fontSize?.value))
    handle(box.x + box.w, box.y + box.h, t('글자 크기'), 'nwse-resize', (_, dy) => [
      [channel('fontSize'), Math.max(1, round(enc.fontSize.value + dy))],
    ])
  if (m.type === 'symbol' && num(enc?.size?.value) && !enc.size.scale)
    handle(box.x + box.w, box.y + box.h, t('크기'), 'nwse-resize', (dx) => [
      [channel('size'), round(Math.max(1, box.w + 2 * dx) ** 2)],
    ])
  for (const key of ['radius', 'spacing', 'rowHeight', 'outerRadius']) {
    const v = m[key] ?? enc?.[key]?.value
    if (!num(v) || enc?.[key]?.scale) continue
    const row = key === 'rowHeight'
    handle(
      row ? box.x + box.w / 2 : box.x + box.w,
      row ? box.y + box.h : box.y + box.h / 2,
      key,
      row ? 'ns-resize' : 'ew-resize',
      (dx, dy) => [
        [
          num(m[key]) ? [...p, key] : channel(key),
          Math.max(0.1, round(v + ((row ? dy : dx) * v) / Math.max(1, row ? box.h : box.w))),
        ],
      ],
    )
  }
  return { boxes, handles }
}
