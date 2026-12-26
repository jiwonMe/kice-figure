import { t as tr } from '../../../src/i18n/index'
import type { Drag, Handle } from '../../canvas/gizmo'
import type { Change, Path } from '../../model'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { sectionGeometry, along, sectionHeight } from '../../../src/math/sections/geometry'
import { sectionCaptions } from '../../../src/math/sections/labels'
import { sectionKinds, labelNames, type SectionKind, type Solid } from '../../../src/math/sections/types'
import { sectionNames } from '../../../src/math/sections/presets'

type Part = 'slice' | 'start' | 'end' | 'rotate' | 'height' | 'guide' | 'kind' | 'label'
export type SectionGripShape = {
  kind: 'sectionGrip'
  part: Part
  tip: string
  value: string
  angle?: number
  path?: Point[]
  track?: Point[]
  shape?: SectionKind
  size?: number
}
const precise = (n: number) => +n.toFixed(6)
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi))
const snap = (n: number, by: number) => precise(Math.round(n / by) * by)
const percent = (v: number) => +(v * 100).toFixed(1) + '%'
const short = (v: number) => +v.toFixed(4)
const translate = (p: Point, origin: Point) => ({ x: p.x - origin.x, y: p.y - origin.y })
const component = (dx: number, dy: number, d: Point) => (dx * d.x + dy * d.y) / (d.x * d.x + d.y * d.y)

export function sectionHandles(m: Solid, base: Path) {
  const g = sectionGeometry(m),
    { X, Y, start, end, slice, axisX, axisY } = g
  const handles: Handle[] = []
  const set = (key: keyof Solid, value: unknown): Change => [[...base, key], value]
  const place = (
    at: Point,
    part: Part,
    label: string,
    cursor: string,
    drag: Drag,
    tip: string,
    value: string,
    style: Partial<SectionGripShape> = {},
    more: Partial<Handle> = {},
  ) => {
    handles.push({
      x: at.x,
      y: at.y,
      drag,
      label,
      cursor,
      handlesAlt: true,
      visual: { kind: 'sectionGrip', part, tip, value, ...style },
      ...more,
    })
  }
  const track = (p: Point) => [start.front, end.front].map((q) => translate(q, p))
  const tone = (dy: number, key: 'tone' | 'sliceTone') => [
    set(
      key,
      snap(clamp((m[key] ?? (key === 'tone' ? 0.15 : 0.18)) - (dy / (m.fontSize ?? 22)) * 0.08, 0, 1), 0.01),
    ),
  ]
  const extent = m.end - m.start

  for (const q of sectionCaptions(m, g)) {
    const offset = m.offsets?.[q.role]
    const move: Drag = (dx, dy, shift) => {
      if (shift) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0)
      return [
        [
          [...base, 'offsets', q.role],
          { dx: precise((offset?.dx ?? 0) + dx), dy: precise((offset?.dy ?? 0) + dy) },
        ],
      ]
    }
    place(
      q,
      'label',
      tr('{0} 라벨', labelNames[q.role]),
      'move',
      move,
      tr('끌어 이동 · 더블클릭 편집 · Shift 방향 고정'),
      q.text.replaceAll('$', ''),
      { size: m.fontSize ?? 22 },
      { focus: 'caption:' + q.role },
    )
  }
  if (m.showSlice !== false) {
    const portion = m.slice ?? 0.5
    place(
      slice.front,
      'slice',
      tr('단면 이동'),
      'ew-resize',
      (dx, dy, shift, ctrl, alt) => {
        if (alt) return tone(dy, 'sliceTone')
        const t = portion + (component(dx, dy, X) / extent) * (ctrl ? 0.1 : 1)
        return [set('slice', clamp(snap(t, shift ? 0.1 : 0.0001), 0, 1))]
      },
      tr('축을 따라 이동 · Shift 10%씩 · Alt 단면 농도 · Ctrl/⌘ 미세 조절'),
      'x = ' + short(slice.x) + ' · ' + percent(portion) + ' · ' + percent(m.sliceTone ?? 0.18),
      { angle: m.xAngle, path: slice.outline.map((p) => translate(p, slice.front)), track: track(slice.front) },
    )
  }
  for (const key of ['start', 'end'] as const) {
    const left = key === 'start',
      q = g[key]
    const shiftEdge: Drag = (dx, dy, shift, ctrl, alt) => {
      const v = m[key] + component(dx, dy, X) * (ctrl ? 0.1 : 1)
      const bound = snap(v, shift ? 0.5 : 0.001)
      if (alt) {
        const delta = bound - m[key]
        return [set('start', precise(m.start + delta)), set('end', precise(m.end + delta))]
      }
      const min = Math.min(extent, 0.01)
      return [set(key, precise(left ? Math.min(bound, m.end - min) : Math.max(bound, m.start + min)))]
    }
    place(
      q.front,
      key,
      left ? tr('구간 시작') : tr('구간 끝'),
      'ew-resize',
      shiftEdge,
      tr('끌어서 경계 이동 · Shift 0.5씩 · Alt 구간 이동 · Ctrl/⌘ 미세 조절'),
      'x = ' + short(m[key]),
      { path: q.outline.map((p) => translate(p, q.front)), angle: m.xAngle, track: track(q.front) },
    )
  }
  const selected = m.showSlice !== false ? slice : end
  const lift = selected.height > 1e-6 ? selected : start
  if (lift.height > 1e-6) {
    const root = along(lift.front, Y, lift.side / 2)
    place(
      lift.peak,
      'height',
      tr('높이 배율'),
      'ns-resize',
      (_dx, dy, shift, ctrl, alt) => {
        if (alt) return tone(dy, 'tone')
        return [
          set(
            'zScale',
            Math.max(
              0.1,
              snap(m.zScale - (dy * (ctrl ? 0.1 : 1)) / (lift.side * sectionHeight(m.section)), shift ? 5 : 0.01),
            ),
          ),
        ]
      },
      tr('위아래로 높이 조절 · Shift 5씩 · Alt 입체 농도'),
      short(m.zScale) + ' px · ' + percent(m.tone ?? 0.15),
      { track: [{ x: 0, y: 0 }, translate(root, lift.peak)] },
    )
  }
  if (m.showGuides !== false) {
    for (const left of [true, false]) {
      const q = left ? start : end
      if (m.showAxes !== false && q.x === 0) continue
      for (const [i, p] of g.guide(left).entries()) {
        const key = left ? (i ? 'startAfter' : 'startBefore') : i ? 'endAfter' : 'endBefore'
        const anchor = i ? q.back : q.front
        const original = m[key] ?? (i ? 0.65 : 0.4)
        place(
          p,
          'guide',
          tr('{0} 보조선 {1}', (left ? tr('시작') : tr('끝')), (i ? tr('위') : tr('아래'))),
          'nesw-resize',
          (dx, dy, shift, ctrl, alt) => {
            const v = Math.max(
              0,
              snap(original + component(dx, dy, Y) * (i ? 1 : -1) * (ctrl ? 0.1 : 1), shift ? 0.25 : 0.005),
            )
            return alt
              ? [set(key, v), set(i ? (left ? 'endAfter' : 'startAfter') : left ? 'endBefore' : 'startBefore', v)]
              : [set(key, v)]
          },
          tr('보조선 연장 · Alt 양쪽 함께 · Shift 0.25씩'),
          tr('{0} 단위', short(original)),
          { track: [translate(anchor, p), { x: 0, y: 0 }], angle: -m.yAngle },
        )
      }
    }
  }
  if (m.showAxes !== false)
    for (const horizontal of [true, false]) {
      const p = (horizontal ? axisX : axisY)[1],
        sign = horizontal ? 1 : -1
      const angle = horizontal ? 'xAngle' : 'yAngle',
        scale = horizontal ? 'xScale' : 'yScale'
      const span = horizontal ? g.xMax : g.yMax
      if (!(span > 0)) continue
      place(
        p,
        'rotate',
        horizontal ? tr('가로축 투영') : tr('깊이축 투영'),
        'grab',
        (dx, dy, shift, ctrl, alt) => {
          const x = p.x + dx,
            y = p.y + dy
          const min = Math.max(horizontal ? 0 : 1, 5 - m[horizontal ? 'yAngle' : 'xAngle'])
          const deg = clamp(
            snap((sign * Math.atan2(y, x) * 180) / Math.PI, shift ? 15 : 0.1),
            min,
            horizontal ? 80 : 89,
          )
          const length = precise(Math.max(1, Math.hypot(x, y) / span))
          return [...(alt ? [] : [set(angle, deg)]), ...(ctrl ? [] : [set(scale, length)])]
        },
        tr('방향과 배율 · Shift 15° · Ctrl/⌘ 각도만 · Alt 길이만'),
        short(m[angle]) + '° · ' + short(m[scale]) + ' px',
        {
          angle: sign * m[angle],
          track: [
            { x: -p.x, y: -p.y },
            { x: 0, y: 0 },
          ],
        },
      )
    }
  const corner = m.showSlice !== false ? end : start
  const at =
    corner.height > 0
      ? m.section === 'square'
        ? along(corner.front, { x: 0, y: -m.zScale }, corner.height * 0.62)
        : m.section === 'semicircle'
          ? corner.arc(Math.PI / 3)
          : along(corner.front, translate(corner.peak, corner.front), 0.67)
      : along(corner.front, Y, 0.3)
  const swap = () => [set('section', sectionKinds[(sectionKinds.indexOf(m.section) + 1) % sectionKinds.length])]
  place(
    at,
    'kind',
    tr('단면 모양'),
    'pointer',
    () => [],
    tr('클릭하여 다음 모양 · 우클릭으로 선택'),
    tr(sectionNames[m.section]),
    { shape: m.section },
    { click: swap },
  )
  return handles
}
