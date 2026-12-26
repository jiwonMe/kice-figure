import { t as tr } from '../../src/i18n/index'
import type { SedimentBlockMark } from '../../src/earth/sediment-block-types'
import {
  blockGeometry,
  foresets,
  limit,
  fix,
  structureTitles,
  point,
  xy,
} from '../../src/earth/sediment-block-geometry'
import { moveSeams, shiftProjection, slideStarts } from '../../src/earth/sediment-block-edit'
import { crackPattern } from '../../src/earth/sediment-textures'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import type { Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'
import type { SedimentShape } from '../canvas/gizmo-shapes'
import { patternHandles } from '../drawing/pattern-handles'
import { offsetGrip } from '../properties/label-handles'

type Part = Extract<SedimentShape, { kind: 'bedControl' }>['part']
const snap = (v: number, shift?: boolean, free?: boolean) =>
  shift && !free ? 5 * Math.round(v / 5) : free ? fix(v) : Math.round(v * 10) / 10
export function sedimentBlockHandles(m: SedimentBlockMark, base: Path) {
  const g = blockGeometry(m)
  const { height, width, layers, span, depth, rise, fs } = g
  const faces: Handle[] = [],
    edges: Handle[] = [],
    detail: Handle[] = [],
    labels: Handle[] = []
  const whole: Drag = (x, y) => [
    [[...base, 'x'], fix(m.x + x)],
    [[...base, 'y'], fix(m.y + y)],
  ]
  const move =
    (indices: number[]): Drag =>
    (_, dy, shift, free, alt) => [[[...base, 'beds'], moveSeams(m, indices, snap(dy, shift, free), alt)]]
  const line = (a: Point, b: Point) => 'M' + xy(a) + 'L' + xy(b)
  for (const layer of layers) {
    const { bed, face, wall, i, y, y2, h, center, style: s } = layer
    const focus = 'bed:' + bed.id
    const name = tr('{0}층 {1}', i + 1, tr(structureTitles[bed.kind]))
    const path = [...base, 'beds', i]
    faces.push({
      ...center,
      focus,
      drag: whole,
      cursor: 'move',
      label: tr('{0} 면', name),
      visual: {
        kind: 'blockFace',
        ...center,
        name,
        width,
        height: h,
        d: face + (depth ? wall : '') + (!i && rise ? g.cap : ''),
      },
    })
    const index = 'seam:' + bed.id
    edges.push({
      x: width / 2,
      y: y2,
      focus: index,
      label: tr('{0}층 아래 경계', i + 1),
      cursor: 'ns-resize',
      handlesAlt: true,
      visual: { kind: 'bedEdge', width, depth, rise, thickness: h, last: i === layers.length - 1 },
      jointDrag: { group: 'seams', index: i, move },
      drag: move([i]),
    })
    if (bed.label) labels.push(offsetGrip(bed.label, layer.label, fs, [...path, 'label'], focus, tr('{0} 기호', name)))
    if (bed.pattern)
      detail.push(
        ...patternHandles(
          bed.pattern,
          [...path, 'pattern'],
          center,
          Math.hypot(width, h) / 2,
          'pattern:' + bed.id,
          name,
        ).map((a) => ({ ...a, showFor: ['pattern:' + bed.id] })),
      )
    const grip = (
      part: Part,
      at: Point,
      text: string,
      hint: string,
      value: number,
      drag: Drag,
      d?: string,
      cursor = 'ew-resize',
    ) => {
      detail.push({
        ...at,
        focus,
        label: name + ' ' + text,
        showFor: [focus],
        cursor,
        drag,
        visual: { kind: 'bedControl', part, ...at, value, hint, d },
      })
    }
    if (bed.kind === 'plain') continue
    const { offset, spacing, run, relief, level, size, curvature } = s
    const px = (k: number) => limit(offset + Math.round((k * width - offset) / spacing) * spacing, 0, width)
    if (bed.kind === 'cross') {
      const traces = foresets(g, layer)
      const nearest = (f: (t: (typeof traces)[number]) => number) =>
        traces.slice().sort((a, b) => Math.abs(f(a) - width * 0.5) - Math.abs(f(b) - width * 0.5))[0]
      const t = nearest((t) => t.end),
        arc = nearest((t) => t.mid.x)
      if (t)
        grip(
          'slope',
          point(limit(t.end, 0, width), y2),
          tr('기울기'),
          tr('끝을 옮겨 방향과 기울기 설정'),
          run,
          (dx, _, shift, free) => [[[...path, 'run'], snap(run + dx, shift, free)]],
          t.curve,
        )
      if (arc)
        grip(
          'curve',
          point(limit(arc.mid.x, 0, width), arc.mid.y),
          tr('휘어짐'),
          tr('위아래로 끌기 · Shift 10%씩'),
          curvature * 100,
          (_, dy, shift, free) => {
            const k = shift && !free ? 10 : 1000
            return [[[...path, 'curvature'], limit(Math.round((curvature + (4 * dy) / h) * k) / k, 0, 1)]]
          },
          arc.curve,
          'ns-resize',
        )
      if (bed.starts) {
        for (const a of traces.filter((t) => t.x >= 0 && t.x <= width)) {
          grip(
            'start',
            point(a.x, y),
            tr('{0}번 시작점', a.i + 1),
            tr('각 시작점 이동 · Shift로 함께 이동'),
            a.x,
            (dx, _, shift) =>
              shift ? [[[...path, 'starts'], slideStarts(bed, dx)]] : [[[...path, 'starts', a.i], fix(a.x + dx)]],
            a.cap + a.curve,
          )
        }
      } else {
        const u = px(0.27)
        grip(
          'phase',
          point(u, y),
          tr('시작점'),
          tr('무늬 전체를 좌우로 이동'),
          offset,
          (dx, _, shift, free) => [[[...path, 'offset'], snap(offset + dx, shift, free)]],
          line(point(u, y), point(u + spacing, y)),
        )
      }
    }
    if (bed.kind === 'graded') {
      const a = point(px(0.32), y2 - (h / s.rows) * 0.55)
      grip(
        'grain',
        a,
        tr('아래 입자 크기'),
        tr('좌우로 끌어 굵은 입자 지름 조절'),
        size,
        (dx, _, shift, free) => [[[...path, 'size'], limit(snap(size + dx, shift, free), 0.25, width)]],
        line(point(a.x - size / 2, a.y), point(a.x + size / 2, a.y)),
      )
    }
    if (bed.kind === 'ripples' || bed.kind === 'cracks') {
      const mouths = bed.kind === 'cracks' ? crackPattern(g, layer).mouths : []
      const x =
        bed.kind === 'ripples'
          ? limit(px(0.31) + spacing * 0.5, 0, width)
          : (mouths.sort((a, b) => Math.abs(a - width * 0.35) - Math.abs(b - width * 0.35))[0] ?? width * 0.35)
      const v = y + level * h
      const tip = point(x, v + relief)
      grip(
        bed.kind === 'cracks' ? 'crack' : 'height',
        tip,
        bed.kind === 'cracks' ? tr('갈라진 깊이') : tr('골 깊이'),
        tr('위아래로 끌기 · Shift로 5씩 조절'),
        relief,
        (_, dy, shift, free) => [[[...path, 'relief'], limit(snap(relief + dy, shift, free), 0, h * (1 - level))]],
        line(point(x, v), tip),
        'ns-resize',
      )
    }
    if (bed.kind === 'lamination' || (bed.kind === 'ripples' && s.rows > 1)) {
      const x = bed.kind === 'lamination' ? width * 0.5 : px(0.64),
        v = y + level * h
      grip(
        'row',
        point(x, Math.min(y2, v + s.rowGap)),
        tr('줄 간격'),
        tr('위아래로 끌어 줄 간격 조절'),
        s.rowGap,
        (_, dy, shift, free) => [[[...path, 'rowGap'], limit(snap(s.rowGap + dy, shift, free), 0.25, h)]],
        line(point(x, v), point(x, v + s.rowGap)),
        'ns-resize',
      )
    }
    if (bed.kind !== 'lamination' && !bed.starts) {
      const u = px(0.75),
        v = bed.kind === 'cross' ? y : bed.kind === 'graded' ? y + h * 0.4 : y + level * h
      const hold = u - spacing
      grip(
        'pitch',
        point(u, v),
        tr('무늬 간격'),
        tr('이전 무늬를 기준으로 간격 조절'),
        spacing,
        (dx, _, shift, free) => {
          const pitch = limit(
            snap(spacing + dx, shift, free),
            Math.max(0.35, (width + span + Math.abs(run)) / 96),
            width * 2,
          )
          return [
            [[...path, 'spacing'], pitch],
            [[...path, 'offset'], fix(hold % pitch)],
          ]
        },
        line(point(hold, v), point(u, v)),
      )
    }
  }
  const w = point(width, height * 0.5)
  edges.push({
    ...w,
    focus: 'block',
    label: tr('퇴적층 너비'),
    cursor: 'ew-resize',
    visual: {
      kind: 'bedControl',
      part: 'width',
      ...w,
      d: line(point(width, 0), point(width, height)),
      hint: tr('좌우로 끌기'),
      value: width,
    },
    drag: (dx, _, shift, free) => [[[...base, 'width'], Math.max(8, snap(width + dx, shift, free))]],
  })
  const corner = point(width + depth, -rise)
  edges.push({
    ...corner,
    focus: 'block',
    label: tr('퇴적층 입체 모서리'),
    cursor: 'move',
    visual: {
      kind: 'bedControl',
      part: 'projection',
      ...corner,
      d: line(point(width, 0), corner) + line(corner, g.top(0, span)),
      value: depth,
      aux: rise,
      hint: tr('오른쪽 위로 끌어 입체로 · Shift 각도 유지'),
    },
    drag: (dx, dy, shift, free) => {
      const q = shiftProjection(m, dx, dy, shift && !free)
      return [
        [[...base, 'depth'], q.depth],
        [[...base, 'rise'], q.rise],
      ]
    },
  })
  if (m.caption)
    labels.push(offsetGrip(m.caption, g.caption, fs, [...base, 'caption'], 'caption', tr('퇴적 구조 아래 기호')))
  return [...faces, ...edges, ...detail, ...labels]
}
