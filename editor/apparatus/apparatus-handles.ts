import { t as tr } from '../../src/i18n/index'
import { rigHandles } from './rig-handles'
import { apparatusLabelY } from '../../src/apparatus/rig-geometry'
import { apparatusLayout } from '../../src/apparatus/apparatus-geometry'
import type { ApparatusSceneMark, ApparatusAnchor } from '../../src/apparatus/apparatus-types'
import { storeCable } from '../../src/apparatus/apparatus-edit'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { degrees } from '../../src/earth/orbit-geometry'
import { bendProcess, directedCurve, nearestCurveParameter } from '../../src/drawing/directed-curve'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import { dragAngle } from '../canvas/gizmo-alignment'
import { measurementHandles, moved } from '../properties/measurement-handles'
import { curveHandles } from '../drawing/curve-handles'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'

const add = (q: ApparatusAnchor, x: number, y: number): ApparatusAnchor =>
  typeof q === 'string'
    ? q
    : 'x' in q
      ? moved(q, x, y)
      : { ...q, dx: round((q.dx ?? 0) + x), dy: round((q.dy ?? 0) + y) }
const len = (p: DiagramPoint, q: DiagramPoint) => Math.hypot(p.x - q.x, p.y - q.y)
export function apparatusHandles(m: ApparatusSceneMark, base: Path) {
  const { units, cables, guides, angles, fs } = apparatusLayout(m)
  const surfaces: Handle[] = [],
    bodies: Handle[] = [],
    lines: Handle[] = [],
    labels: Handle[] = [],
    ends: Handle[] = [],
    handles: Handle[] = [],
    plugs: Handle[] = []
  const measure = measurementHandles(base, fs, guides, angles, add)
  for (const [i, f] of units.entries()) {
    const {
      unit: u,
      pins: { center, target, seat },
      plane: { at },
      outline,
      angle,
    } = f
    const p = [...base, 'units', i],
      focus = 'units:' + u.id,
      showFor = [focus],
      name = u.id
    const change = (key: string, value: number): ReturnType<Drag> => [[[...p, key], Math.max(0.1, round(value))]]
    const extras = rigHandles(m, units, i, base, fs)
    const drag: Drag = u.hang
      ? extras.move
      : (x, y) => [
          [[...p, 'x'], round(u.x + x)],
          [[...p, 'y'], round(u.y + y)],
        ]
    const layer = ['bench', 'rail', 'floor', 'ceiling', 'stand'].includes(u.kind) ? surfaces : bodies
    layer.push({
      ...center,
      focus,
      label: tr('{0} 장치', name),
      cursor: 'move',
      drag,
      visual: { kind: 'deviceBody', d: outline, ...center, support: u.support, width: u.width, height: u.height },
    })
    const edge = (q: DiagramPoint, sub: string, angle: number, value: number, drag: Drag) => {
      handles.push({
        ...q,
        focus,
        showFor,
        cursor: angle === 90 ? 'ns-resize' : 'ew-resize',
        label: name + ' ' + sub,
        visual: { kind: 'deviceEdge', angle, value },
        drag,
      })
    }
    if (u.kind === 'meter' || u.kind === 'microphone') {
      const meter = u.kind === 'meter',
        pivot = meter ? target : center,
        tip = meter ? f.pins.jack : target
      const adjust =
        (q: DiagramPoint): Drag =>
        (x, y, shift) => {
          const a = directionOf(pivot, moved(q, x, y)) - directionOf(pivot, q)
          return [[[...p, 'angle'], round(degrees(dragAngle(angle + a, shift)))]]
        }
      handles.push({
        ...tip,
        focus,
        showFor,
        cursor: 'grab',
        label: tr('{0} 기울기', name),
        visual: { kind: 'rotate', angle: -angle + (meter ? 180 : 0), value: angle },
        grab: (x, y) => adjust(moved(tip, x, y)),
        drag: adjust(tip),
        nudge: (x, y) => [[[...p, 'angle'], round(degrees(angle + x - y))]],
      })
      if (meter) {
        edge(tip, tr('길이'), 180 - angle, u.height, (x, y) => change('height', len(pivot, moved(tip, x, y))))
        edge(f.body(1, 0.36), tr('너비'), 90 - angle, u.width, (x, y) =>
          change(
            'width',
            u.width + 2 * (x * Math.sin((angle * Math.PI) / 180) + y * Math.cos((angle * Math.PI) / 180)),
          ),
        )
      } else {
        edge(f.pins.jack, tr('마이크 길이'), 180 - angle, u.width, (x, y) =>
          change('width', len(center, moved(f.pins.jack, x, y)) / 0.58),
        )
        edge(center, tr('높이'), 90, u.height, (_, y) => change('height', u.height - y / 0.745))
      }
    } else if (u.kind !== 'metalSphere' && u.kind !== 'chargingRod') {
      const pc = u.kind === 'laptop'
      if (u.kind !== 'stand' && u.kind !== 'pulley') {
        const h = u.kind === 'magnet' ? 0.714 : 0.5
        edge(pc ? f.lid(1, 0.5) : at(1, h), tr('너비'), 0, u.width, (x) => change('width', u.width + 2 * x))
      }
      if (u.kind !== 'floor' && u.kind !== 'ceiling') {
        const side = u.kind === 'magnet' || u.kind === 'cylinder' || u.kind === 'scale' ? 0.25 : 0.5
        const post = u.kind === 'stand'
        if (u.kind !== 'pulley' && u.kind !== 'springScale')
          edge(pc ? seat : at(side, u.hang ? 0 : 1), tr('높이'), 90, u.height, (_, y) =>
            change(
              'height',
              Math.max(post && f.rig?.kind === 'stand' ? f.rig.altitude : 0.1, u.height + (u.hang ? y : -y)),
            ),
          )
      }
      if (u.legs)
        edge({ ...at(0.925, 0, 0.046), y: at(0.925, 0, 0.046).y + u.legs }, tr('다리 길이'), 90, u.legs, (_, y) =>
          change('legs', u.legs! + y),
        )
      if (pc) edge(f.lid(0, 1), tr('화면 경사'), 0, f.tilt, (x) => [[[...p, 'tilt'], round(f.tilt + x)]])
      if (u.depth) {
        const d = u.depth,
          q = pc ? at(1, 0, 1) : at(u.backWidth ? 0 : d.x > 0 ? 1 : 0, 1, 1)
        handles.push({
          ...q,
          focus,
          showFor,
          cursor: 'move',
          label: tr('{0} 뒷모서리', name),
          visual: { kind: 'deviceDepth', dx: d.x, dy: d.y },
          drag: (u, v, shift) => {
            let q = moved(d, u, v)
            q.y = Math.min(0, q.y)
            const o = { x: 0, y: 0 }
            if (shift) q = offsetPoint(o, dragAngle(directionOf(o, q), true), len(o, q))
            return [[[...p, 'depth'], q]]
          },
        })
      }
    }
    if (u.waves)
      for (const a of f.arcs) {
        const { d, sign, mid, index: k } = a,
          gap = u.waves.gap ?? u.height * 0.4,
          pitch = u.waves.pitch
        lines.push({
          ...mid,
          focus,
          showFor,
          label: name + ' ' + (k ? tr('파면 간격 {0}', k) : tr('첫 파면')),
          cursor: 'ew-resize',
          visual: { kind: 'soundArc', ...mid, d, sign, pitch, gap: !k, primary: !k || k === f.arcs.length - 1 },
          drag: (x) => [
            [
              [...p, 'waves', k ? 'pitch' : 'gap'],
              Math.max(0.1, round(k ? pitch + (x * sign) / k : gap + x * sign)),
            ],
          ],
        })
        if (k === f.arcs.length - 1)
          handles.push({
            ...a.end,
            focus,
            showFor,
            cursor: 'grab',
            label: tr('{0} 소리 퍼짐각', name),
            visual: {
              kind: 'soundSpread',
              angle: -directionOf(a.center, a.end),
              spread: a.spread,
              radius: len(a.center, a.end),
            },
            drag: (x, y, shift) => [
              [
                [...p, 'waves', 'spread'],
                Math.max(
                  1,
                  Math.min(
                    179,
                    round(
                      dragAngle(degrees(directionOf(a.center, moved(a.end, x, y)) + (sign < 0 ? 180 : 0)), shift),
                    ),
                  ),
                ),
              ],
            ],
          })
      }
    if (u.backWidth && u.depth) {
      edge(at(1, 1, 1), tr('뒷변 너비'), 0, u.backWidth, (x) => change('backWidth', u.backWidth! + 2 * x))
    }
    handles.push(...extras.items)
    labels.push(...extras.labels)
    if (u.label)
      labels.push(
        offsetGrip(u.label, target, fs, [...p, 'label'], focus, tr('{0} 표기', name), 0, apparatusLabelY(u, fs)),
      )
    if (u.caption)
      labels.push(offsetGrip(u.caption, f.base, fs, [...p, 'caption'], focus, tr('{0} 설명', name), 0, fs * 0.81))
  }
  for (const [i, { cable: c, knots }] of cables.entries()) {
    const p = [...base, 'cables', i],
      focus = 'cables:' + c.id,
      key = 'knots:' + i,
      name = tr('{0} 연결선', c.id)
    const segments = knots.slice(1).map((b, j) => {
      const a = knots[j]
      return directedCurve({ id: c.id, from: '', to: '', out: a.out, in: b.in }, a, b, fs)
    })
    const bend = (v: DiagramPoint): Drag => {
      const best = segments
        .map((s, j) => {
          const t = nearestCurveParameter(s, v)
          return { j, t, s, distance: len(s.segment.at(t), v) }
        })
        .sort((a, b) => a.distance - b.distance)[0]
      return (x, y) => {
        const { j, t, s } = best,
          next = structuredClone(knots)
        const { out, in: incoming } = bendProcess(s, t, x, y)
        next[j].out = out
        next[j + 1].in = incoming
        delete next[j].smooth
        delete next[j + 1].smooth
        return [[p, storeCable(c, next)]]
      }
    }
    const grip = curveHandles(knots, p, key, name, {
      parent: focus,
      drag: bend(segments[0].mid),
      write: (j, k) => [
        [
          p,
          storeCable(
            c,
            knots.map((v, index) => (index === j ? k : v)),
          ),
        ],
      ],
    })
    lines.push({ ...grip.trace, grab: (x, y) => bend(moved(grip.trace, x, y)) })
    ends.push(...grip.knots.slice(1, -1), ...grip.tangents)
    for (const [j, side] of [
      [0, 'from'],
      [knots.length - 1, 'to'],
    ] as const) {
      const a = c[side],
        q = knots[j],
        tangent = j ? q.in : q.out
      const owner = typeof a === 'string' ? a : 'unit' in a ? a.unit : undefined
      const drag: Drag = (x, y, shift) => {
        const end = moved(q, x, y)
        const nearest = units
          .map((f) => ({ id: f.unit.id, d: len(f.pins.jack, end) }))
          .sort((a, b) => a.d - b.d)[0]
        return [[[...p, side], !shift && nearest.d < fs * 0.65 ? { unit: nearest.id, pin: 'jack' } : end]]
      }
      plugs.push({
        ...grip.knots[j],
        label: name + (j ? tr(' 끝 단자') : tr(' 시작 단자')),
        drag,
        nudge: (x, y) => [[[...p, side], moved(q, x, y)]],
        visual: {
          kind: 'cablePlug',
          linked: !!owner,
          name: owner,
          angle: -directionOf(q, tangent ? moved(q, tangent.x, tangent.y) : knots[j ? j - 1 : 1]) + 180,
        },
      })
    }
  }
  return [
    ...surfaces,
    ...measure.paths,
    ...bodies,
    ...lines,
    ...labels,
    ...handles,
    ...measure.ends,
    ...ends,
    ...plugs,
  ]
}
