import type { TrajectoryMark } from '../src/trajectory-types'
import { trajectoryLayout, timeValue, snapTime } from '../src/trajectory-geometry'
import { moveArcEndpoint } from '../src/trajectory-edit'
import { directionOf } from '../src/diagram-vector'
import type { Handle, Drag } from './gizmo'
import { dragAngle } from './gizmo-alignment'
import { offsetGrip } from './label-handles'
import { round, type Path } from './model'
import { moved } from './measurement-handles'
const project = (angle: number, x: number, y: number) =>
  x * Math.cos((angle * Math.PI) / 180) - y * Math.sin((angle * Math.PI) / 180)

export function trajectoryHandles(m: TrajectoryMark, base: Path) {
  const { curves, points, fs } = trajectoryLayout(m)
  const paths: Handle[] = [],
    ends: Handle[] = [],
    dots: Handle[] = [],
    arrows: Handle[] = [],
    labels: Handle[] = []
  for (const [i, c] of curves.entries()) {
    const { arc, middle, path, rise, sway } = c
    const focus = 'arcs:' + arc.id,
      p = [...base, 'arcs', i],
      name = arc.id + ' 경로'
    const radius = (t: number) => {
      const a = c.at(t)
      return Math.max(
        0,
        ...points.filter((q) => Math.hypot(a.x - q.anchor.x, a.y - q.anchor.y) < 1).map((q) => q.radius || 4),
      )
    }
    paths.push({
      ...middle,
      focus,
      label: name + ' 이동',
      cursor: 'move',
      visual: { kind: 'timeArc', ...middle, d: path },
      drag: (x, y, shift) => {
        if (shift) {
          if (Math.abs(x) > Math.abs(y)) y = 0
          else x = 0
        }
        return [
          [[...p, 'start'], moved(arc.start, x, y)],
          [[...p, 'end'], moved(arc.end, x, y)],
        ]
      },
    })
    for (const side of ['start', 'end'] as const) {
      const first = side === 'start',
        t = first ? 0 : 1,
        origin = arc[side]
      // Fan out controls at a junction so the shared body and every branch remain pickable.
      const neighbors = ends.flatMap((h) =>
        h.visual?.kind === 'timeEnd' && Math.hypot(h.x - origin.x, h.y - origin.y) < 0.001
          ? [h.visual.angle + (h.visual.first ? 180 : 0)]
          : [],
      )
      const angle = c.angle(t)
      const offset =
        [0, 45, -45, 90, -90, 135, -135, 180].find((d) =>
          neighbors.every((a) => {
            const delta = angle + d + (first ? 180 : 0) - a
            return Math.cos((delta * Math.PI) / 180) < 0.74
          }),
        ) ?? 0
      const extent = Math.max(radius(t), neighbors.length ? 5 : 0)
      ends.push({
        ...origin,
        focus,
        cursor: 'move',
        label: name + (first ? ' 시작점' : ' 끝점'),
        visual: { kind: 'timeEnd', first, angle: angle + offset, radius: extent },
        drag: (x, y, shift, free) => {
          if (shift) {
            if (Math.abs(x) > Math.abs(y)) y = 0
            else x = 0
          }
          const next = moveArcEndpoint(m, i, side, moved(origin, x, y), free)
          return [[base, next]]
        },
      })
    }
    ends.push({
      ...middle,
      focus,
      label: name + ' 높이',
      cursor: 'ns-resize',
      visual: { kind: 'timeHeight', rise, sway, radius: radius(0.5) },
      drag: (x, y, shift, free) => {
        const value = rise - y,
          snap = (v: number) => (shift ? Math.round(v / 5) * 5 : round(v))
        return [[p, { ...arc, mode: 'free', rise: snap(value), sway: free ? snap(sway + x) : sway }]]
      },
    })
  }
  for (const { p, i, curve, time, anchor, phi, radius, arrow, labelDy } of points) {
    const focus = 'points:' + i,
      field = [...base, 'points', i],
      name = '위치 ' + (i + 1)
    const setTime = (v: number | 'peak'): ReturnType<Drag> => [[[...field, 'at'], v]]
    const slide = (x: number, y: number, shift?: boolean, free?: boolean) =>
      setTime(snapTime(curve, moved(anchor, x, y), 1, shift, free))
    dots.push({
      ...anchor,
      focus,
      label: name + ' 시각',
      cursor: 'grab',
      visual: { kind: 'timeSample', time, radius, angle: phi, peak: p.at === 'peak' },
      drag: slide,
      nudge: (x, y) => setTime(timeValue(time + (x - y) / 100)),
    })
    if (radius > 0) {
      const v = radius / Math.SQRT2
      dots.push({
        x: anchor.x + v,
        y: anchor.y + v,
        focus,
        showFor: [focus],
        label: name + ' 반지름',
        cursor: 'nwse-resize',
        visual: { kind: 'timeRadius', value: radius },
        drag: (x, y) => [[[...field, 'radius'], Math.max(0.5, round(radius + (x + y) / Math.SQRT2))]],
      })
    }
    if (p.label)
      labels.push(offsetGrip(p.label, anchor, fs, [...field, 'label'], focus, name + ' 표기', 0, labelDy))
    if (arrow) {
      const { v, tip, angle, shaft } = arrow
      const key = 'vectors:' + i,
        vector = [...field, 'vector']
      arrows.push({
        ...tip,
        focus: key,
        label: name + ' 속도',
        cursor: 'grab',
        visual: { kind: 'timeVector', angle, length: v.length, auto: v.angle === undefined },
        drag: (x, y, shift, free) => {
          if (free) {
            const q = moved(tip, x, y)
            const length = Math.hypot(q.x - anchor.x, q.y - anchor.y) - radius - (v.gap ?? (radius ? fs * 0.1 : 0))
            return [
              [
                vector,
                {
                  ...v,
                  angle: round(dragAngle(directionOf(anchor, q), shift)),
                  length: Math.max(1, round(length)),
                },
              ],
            ]
          }
          const dl = project(v.angle ?? phi, x, y)
          const gap = radius + (v.gap ?? (radius ? fs * 0.1 : 0))
          const next = v.length + Math.sign(v.length) * gap + dl,
            sign = next < 0 ? -1 : 1
          const length = Math.max(1, Math.abs(next) - gap)
          return [
            [[...vector, 'length'], sign * (shift ? Math.max(5, Math.round(length / 5) * 5) : round(length))],
          ]
        },
        nudge: (x, y) => [[[...vector, 'length'], round(v.length + x - y) || 1]],
      })
      if (v.label)
        labels.push(offsetGrip(v.label, shaft, fs, [...vector, 'label'], key, name + ' 속도 표기', 0, -fs * 0.8))
    }
  }
  return [...paths, ...ends, ...dots, ...arrows, ...labels]
}
