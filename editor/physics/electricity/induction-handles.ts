import { t as tr } from '../../../src/i18n/index'
import { frameSides, inductionLayout } from '../../../src/physics/electricity/induction-geometry'
import { resizeLoop } from '../../../src/physics/electricity/induction-edit'
import type { InductionLoopMark, LoopSide, LoopRotation } from '../../../src/physics/electricity/induction-types'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { degrees } from '../../../src/earth/orbit-geometry'
import { directionOf, offsetPoint } from '../../../src/graphics/diagram-vector'
import { dragAngle } from '../../canvas/gizmo-alignment'
import { offsetGrip } from '../../properties/label-handles'
import { round, type Path } from '../../model'
import type { Handle, Drag } from '../../canvas/gizmo'

export const loopEdgeNames: Record<LoopSide, string> = {
  top: tr('윗변'),
  right: tr('오른쪽 변'),
  bottom: tr('아랫변'),
  left: tr('왼쪽 변'),
  arc: tr('원호'),
  return: tr('반대편 원호'),
  start: tr('시작 반지름'),
  end: tr('끝 반지름'),
  center: tr('중심'),
  inset: tr('안쪽 변'),
  stepTop: tr('파인 곳 윗변'),
  stepBottom: tr('파인 곳 아랫변'),
}

const moved = (q: Point, x: number, y: number) => ({ x: q.x + x, y: q.y + y })
const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, round(v)))
export function inductionHandles(m: InductionLoopMark, base: Path) {
  const { positions, fs } = inductionLayout(m),
    s = m.shape,
    sp = [...base, 'shape']
  const bodies: Handle[] = [],
    grips: Handle[] = [],
    pins: Handle[] = [],
    arrows: Handle[] = [],
    labels: Handle[] = []
  for (const [i, f] of positions.entries()) {
    const {
      pose: p,
      center: c,
      angle,
      marker,
      velocity,
      callout,
      sensor,
      rotation,
      dimensions,
      site,
      radial,
      project,
      invert,
    } = f
    const focus = 'positions:' + p.id,
      visible = i === 0 ? ['', 'shape', focus] : [focus],
      showFor = [focus]
    const path = [...base, 'positions', i],
      name = p.id + ' '
    const peer = i ? { x: positions[i - 1].center.x - c.x, y: positions[i - 1].center.y - c.y } : undefined
    bodies.push({
      ...c,
      focus,
      cursor: 'move',
      label: tr('{0}고리 위치', name),
      visual: { kind: 'loopBody', ...c, d: f.outline, ghost: !!p.dash, peer },
      drag: (x, y) => [
        [[...path, 'x'], round(c.x + x)],
        [[...path, 'y'], round(c.y + y)],
      ],
    })
    const q = s.kind === 'frame' ? project(s.width / 2, -s.height / 2) : radial(s.radius, 0)
    const rotate =
      (u: number, v: number): Drag =>
      (x, y, shift) => {
        const start = moved(q, u, v),
          a = directionOf(c, moved(start, x, y)) - directionOf(c, start) + angle
        return [[[...path, 'angle'], round(degrees(dragAngle(a, shift)))]]
      }
    if (s.kind !== 'ring')
      grips.push({
        ...q,
        focus,
        showFor: visible,
        cursor: 'grab',
        label: tr('{0}고리 회전', name),
        visual: { kind: 'rotate', angle: -directionOf(c, q), value: angle },
        grab: rotate,
        drag: rotate(0, 0),
      })
    if (s.kind === 'frame') {
      for (const side of frameSides) {
        const d = f.dimension(side),
          horizontal = side === 'left' || side === 'right'
        let mid = d.mid,
          span = d.length
        if (s.notch && side === 'right') {
          span = s.height * s.notch.top
          mid = project(s.width / 2, ((s.notch.top - 1) * s.height) / 2)
        }
        if (marker && length(mid, marker) < fs * 0.65)
          mid = offsetPoint(mid, horizontal ? angle + 90 : angle, span * 0.26)
        grips.push({
          ...mid,
          focus,
          showFor: visible,
          cursor: horizontal ? 'ew-resize' : 'ns-resize',
          label: name + loopEdgeNames[side],
          visual: {
            kind: 'loopExtent',
            angle: -d.normal,
            value: horizontal ? s.width : s.height,
            length: span,
            copies: positions.length,
          },
          drag: (x, y, shift) => [[base, resizeLoop(m, i, side, x, y, shift)]],
        })
      }
      const n = s.notch
      if (n)
        for (const [edge, k] of [
          ['inset', 'depth'],
          ['stepTop', 'top'],
          ['stepBottom', 'bottom'],
        ] as const) {
          const horizontal = k === 'depth'
          grips.push({
            ...site({ edge }),
            focus,
            showFor,
            cursor: horizontal ? 'ew-resize' : 'ns-resize',
            label: name + loopEdgeNames[edge],
            visual: {
              kind: 'deviceEdge',
              angle: -angle + (horizontal ? 180 : 90),
              value: horizontal ? s.width * n.depth : s.height * n[k],
            },
            drag: (x, y) => {
              const q = invert(x, y)
              const value = horizontal ? n.depth - q.x / s.width : n[k] + q.y / s.height
              return [
                [
                  [...sp, 'notch', k],
                  clamp(value, k === 'bottom' ? n.top + 0.01 : 0.01, k === 'top' ? n.bottom - 0.01 : 0.99),
                ],
              ]
            },
          })
        }
      if (sensor) {
        grips.push({
          ...sensor.center,
          focus,
          showFor,
          label: tr('{0}LED 위치', name),
          cursor: 'ew-resize',
          visual: { kind: 'loopPin', angle: -angle, value: sensor.spec.at ?? 0.5, edge: 'LED' },
          drag: (x, y) => [
            [[...sp, 'sensor', 'at'], clamp((sensor.spec.at ?? 0.5) + invert(x, y).x / s.width, 0, 1)],
          ],
        })
        if (sensor.spec.label && !p.dash)
          labels.push(
            offsetGrip(
              sensor.spec.label,
              sensor.anchor,
              fs,
              [...sp, 'sensor', 'label'],
              focus,
              tr('{0}LED 표기', name),
              0,
              -fs * 1.4,
            ),
          )
      }
    } else {
      const r = s.radius,
        t = s.kind === 'ring' ? 45 : s.sweep / 2
      const radius = (key: 'radius' | 'returnRadius', value: number, at: number) => {
        const pos = radial(value, at)
        grips.push({
          ...pos,
          focus,
          showFor: visible,
          cursor: 'crosshair',
          label: name + (key === 'radius' ? tr('반지름') : tr('반대편 반지름')),
          visual: { kind: 'radius', radius: value, angle: -angle - at },
          drag: (x, y) => [[[...sp, key], Math.max(1, round(length(c, moved(pos, x, y))))]],
        })
      }
      radius('radius', r, t)
      if (s.kind === 'sector') {
        if (s.returnRadius) radius('returnRadius', s.returnRadius, t + 180)
        const end = radial(r, s.sweep)
        grips.push({
          ...end,
          focus,
          showFor: visible,
          cursor: 'crosshair',
          label: tr('{0}중심각', name),
          visual: { kind: 'sector', span: r, value: s.sweep, angle: 180 - angle - s.sweep },
          drag: (x, y, shift) => [
            [
              [...sp, 'sweep'],
              clamp(dragAngle(degrees(directionOf(c, moved(end, x, y)) - angle), shift), 0.1, 359.9),
            ],
          ],
        })
      }
    }
    for (const k of ['marker', 'callout'] as const) {
      const anchor = p[k],
        pos = k === 'marker' ? marker : callout
      if (!anchor || !pos) continue
      const a = [...path, k],
        title = name + (k === 'marker' ? tr('기준점') : tr('지시선'))
      const horizontal = ['top', 'bottom', 'stepTop', 'stepBottom'].includes(anchor.edge)
      pins.push({
        ...pos,
        focus,
        showFor: k === 'marker' ? visible : showFor,
        cursor: 'grab',
        label: title,
        visual: {
          kind: 'loopPin',
          value: anchor.at ?? 0.5,
          edge: loopEdgeNames[anchor.edge],
          angle: ['arc', 'return'].includes(anchor.edge)
            ? 90 - directionOf(c, pos)
            : -angle + (horizontal ? 0 : 90),
        },
        drag: (x, y, shift) => {
          const v = f.nearest(moved(pos, x, y))
          return [
            [
              a,
              {
                ...anchor,
                edge: v.edge,
                at: v.at === undefined ? 0.5 : shift ? Math.round(v.at * 10) / 10 : +v.at.toFixed(5),
              },
            ],
          ]
        },
      })
      if (anchor.label)
        labels.push(
          offsetGrip(
            anchor.label,
            pos,
            fs,
            [...a, 'label'],
            focus,
            tr('{0} 표기', title),
            k === 'marker' ? -fs * 0.59 : 0,
            k === 'marker' ? 0 : -fs * 1.4,
          ),
        )
    }
    if (velocity) {
      const { end, mid, spec: v } = velocity,
        t = [...path, 'velocity']
      arrows.push({
        ...end,
        focus,
        showFor: visible,
        label: tr('{0}속도', name),
        cursor: 'crosshair',
        visual: {
          kind: 'vector',
          value: v.length,
          angle: -v.angle,
          length: v.length,
          head: v.headSize ?? fs * 0.48,
        },
        click: () => [[[...t, 'angle'], degrees(v.angle + 180)]],
        drag: (x, y, shift) => {
          const b = moved(end, x, y),
            angle = round(degrees(dragAngle(directionOf(velocity.anchor, b), shift)))
          return [
            [[...t, 'angle'], angle],
            [[...t, 'length'], Math.max(1, round(length(velocity.anchor, b) - (v.gap ?? 0)))],
          ]
        },
      })
      if (v.label)
        labels.push(offsetGrip(v.label, mid, fs, [...t, 'label'], focus, tr('{0}속도 표기', name), 0, -fs * 0.57))
    }
    if (rotation) {
      const g = rotationGrips(rotation, c, [...path, 'rotation'], name, focus, visible, fs)
      grips.push(g.arc)
      arrows.push(g.arrow)
      if (g.label) labels.push(g.label)
    }
    for (const [j, d] of dimensions.entries()) {
      const { mid, normal, spec: v } = d,
        pathD = [...path, 'dimensions', j]
      const u = offsetPoint({ x: 0, y: 0 }, normal, 1)
      const pos = v.label ? offsetPoint(mid, normal + 90, d.length * 0.35) : mid
      grips.push({
        ...pos,
        focus,
        showFor,
        cursor: 'grab',
        label: tr('{0}{1} 치수 위치', name, loopEdgeNames[v.side]),
        visual: { kind: 'deviceEdge', angle: -normal, value: v.distance },
        drag: (x, y) => [[[...pathD, 'distance'], round(v.distance + x * u.x + y * u.y)]],
      })
      if (v.label)
        labels.push(
          offsetGrip(v.label, mid, fs, [...pathD, 'label'], focus, tr('{0}{1} 치수 표기', name, loopEdgeNames[v.side])),
        )
    }
  }
  return [...bodies, ...grips, ...labels, ...pins, ...arrows]
}

export function rotationGrips(
  rotation: { spec: LoopRotation; mid: Point; end: Point; d: string },
  c: Point,
  t: Path,
  name: string,
  focus: string,
  visible: string[],
  fs: number,
  offset = 0,
  labelGap = 0.65,
) {
  const showFor = [focus]
  const { spec: v, mid, end, d } = rotation
  const radius =
    (a: Point): Drag =>
    (x, y) => [[[...t, 'radius'], Math.max(1, round(v.radius + length(c, moved(a, x, y)) - length(c, a)))]]
  const arc: Handle = {
    ...mid,
    focus,
    showFor,
    label: tr('{0}회전 화살표 반지름', name),
    cursor: 'grab',
    visual: { kind: 'angleArc', d, ...mid, angle: -directionOf(c, mid), radius: v.radius, sweep: v.sweep },
    drag: radius(mid),
    grab: (u, w) => radius(moved(mid, u, w)),
  }
  const arrow: Handle = {
    ...end,
    focus,
    showFor: visible,
    label: tr('{0}회전 방향', name),
    cursor: 'crosshair',
    visual: { kind: 'direction', angle: -(offset + v.start + v.sweep + Math.sign(v.sweep) * 90), value: v.sweep },
    click: () => [[t, { ...v, start: degrees(v.start + v.sweep), sweep: -v.sweep }]],
    drag: (x, y, shift) => {
      const sign = Math.sign(v.sweep),
        a = sign * (directionOf(c, moved(end, x, y)) - offset - v.start)
      return [[[...t, 'sweep'], sign * clamp(dragAngle(degrees(a), shift), 1, 359)]]
    },
  }
  const label = v.label
    ? offsetGrip(v.label, mid, fs, [...t, 'label'], focus, tr('{0}회전 표기', name), 0, -fs * labelGap)
    : undefined
  return { arc, arrow, label }
}
