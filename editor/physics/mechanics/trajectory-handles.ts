import { t as tr } from '../../../src/i18n/index'
import type { TrajectoryMark } from '../../../src/physics/mechanics/trajectory-types'
import { trajectoryLayout, timeValue, snapTime, sweepFromBend } from '../../../src/physics/mechanics/trajectory-geometry'
import { moveArcEndpoint } from '../../../src/physics/mechanics/trajectory-edit'
import { directionOf, offsetPoint } from '../../../src/graphics/diagram-vector'
import type { Handle, Drag } from '../../canvas/gizmo'
import { signedTurn } from '../../../src/charts/radial-geometry'
import { dragAngle } from '../../canvas/gizmo-alignment'
import { offsetGrip } from '../../properties/label-handles'
import { round, type Path } from '../../model'
import { moved } from '../../properties/measurement-handles'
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
      name = tr('{0} 경로', arc.id)
    const radius = (t: number) => {
      const a = c.at(t)
      return Math.max(
        0,
        ...points
          .filter((q) => Math.hypot(a.x - q.pin.x, a.y - q.pin.y) < 1)
          .map((q) => (q.contact && !q.contact.rim ? 2 * q.radius : q.radius || 4)),
      )
    }
    paths.push({
      ...middle,
      focus,
      label: tr('{0} 이동', name),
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
        label: name + (first ? tr(' 시작점') : tr(' 끝점')),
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
    if (arc.mode === 'circular') {
      const angle = directionOf(c.a, c.b)
      const degree = arc.sweep ?? 180
      const step = (dx: number, dy: number, shift?: boolean) => {
        const bend = c.bend + project(angle - 90, dx, dy)
        return sweepFromBend(c.a, c.b, bend, shift ? 15 : 0)
      }
      ends.push({
        ...middle,
        focus,
        label: tr('{0} 중심각', name),
        cursor: 'move',
        visual: {
          kind: 'timeBend',
          value: degree,
          bend: c.bend,
          angle,
          radius: c.circle?.radius ?? 0,
          arm: radius(0.5),
        },
        drag: (x, y, shift) => [[[...p, 'sweep'], step(x, y, shift)]],
      })
      continue
    }
    const axis = c.fixedRise === undefined ? 'y' : c.fixedSway === undefined ? 'x' : 'xy'
    ends.push({
      ...middle,
      focus,
      label: name + (axis === 'x' ? tr(' 좌우 휨') : axis === 'xy' ? tr(' 자유 곡선으로 변경') : tr(' 높이')),
      cursor: axis === 'x' ? 'ew-resize' : axis === 'y' ? 'ns-resize' : 'move',
      visual: { kind: 'timeHeight', rise, sway, radius: radius(0.5), axis },
      drag: (x, y, shift, free) => {
        const snap = (v: number) => (shift ? Math.round(v / 5) * 5 : round(v))
        const mode = free || axis === 'xy' ? 'free' : arc.mode
        return [
          [
            p,
            {
              ...arc,
              ...(mode && { mode }),
              rise: free || axis !== 'x' ? snap(rise - y) : rise,
              sway: free || axis !== 'y' ? snap(sway + x) : sway,
            },
          ],
        ]
      },
    })
  }
  for (const { p, i, curve, time, pin, contact, anchor, foot, phi, radius, arrow, labelDy, heading } of points) {
    const focus = 'points:' + i,
      field = [...base, 'points', i],
      name = tr('위치 {0}', (i + 1))
    const setTime = (v: number | 'peak'): ReturnType<Drag> => [[[...field, 'at'], v]]
    const slide = (x: number, y: number, shift?: boolean, free?: boolean) =>
      setTime(snapTime(curve, moved(pin, x, y), 1, shift, free))
    dots.push({
      ...anchor,
      focus,
      label: name + (heading ? tr(' 진행 방향') : tr(' 시각')),
      cursor: 'grab',
      visual: {
        kind: 'timeSample',
        time,
        radius,
        angle: heading?.angle ?? phi,
        peak: p.at === 'peak',
        heading: !!heading,
      },
      drag: slide,
      nudge: (x, y) => setTime(timeValue(time + (x - y) / 100)),
    })
    if (radius > 0) {
      const direction = contact ? contact.angle - 90 : -45
      dots.push({
        ...offsetPoint(anchor, direction, radius),
        focus,
        showFor: [focus],
        label: name + (heading ? tr(' 방향 표시 크기') : tr(' 반지름')),
        cursor: contact ? 'move' : 'nwse-resize',
        visual: { kind: 'timeRadius', value: radius, angle: direction },
        drag: (x, y) => [[[...field, 'radius'], Math.max(0.5, round(radius + project(direction, x, y)))]],
      })
      if (contact) {
        const end = contact.rim ? foot : anchor
        const rotate =
          (dx: number, dy: number): Drag =>
          (x, y, shift) => [
            [
              [...field, 'contact', 'angle'],
              round(
                dragAngle(
                  signedTurn(contact.relative ? phi : 0, directionOf(pin, moved(pin, dx + x, dy + y))),
                  shift,
                ),
              ),
            ],
          ]
        dots.push({
          ...pin,
          focus,
          showFor: [focus],
          label: name + (contact.rim ? tr(' 둘레점 방향') : tr(' 접점 방향')),
          cursor: 'grab',
          visual: { kind: 'timeContact', angle: contact.angle, radius: contact.rim ? radius / 2 : radius },
          grab: rotate,
          drag: rotate(end.x - pin.x, end.y - pin.y),
        })
      }
    }
    if (p.label)
      labels.push(offsetGrip(p.label, anchor, fs, [...field, 'label'], focus, tr('{0} 표기', name), 0, labelDy))
    if (arrow) {
      const { v, tip, angle, shaft } = arrow
      const key = 'vectors:' + i,
        vector = [...field, 'vector']
      arrows.push({
        ...tip,
        focus: key,
        label: tr('{0} 속도', name),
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
        labels.push(offsetGrip(v.label, shaft, fs, [...vector, 'label'], key, tr('{0} 속도 표기', name), 0, -fs * 0.8))
    }
  }
  return [...paths, ...ends, ...dots, ...arrows, ...labels]
}
