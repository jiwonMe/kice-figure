import { t } from '../../src/i18n/index'
import { patternHandles } from './pattern-handles'
import { colorGrips } from './gradient-handles'
import { contourColors } from '../../src/drawing/gradient'
import type { ContourDrawingMark } from '../../src/drawing/contour-types'
import { contourLayout } from '../../src/drawing/contour-geometry'
import { insertContourPoint, moveContour, transformContour } from '../../src/drawing/contour-edit'
import { directionOf } from '../../src/graphics/diagram-vector'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import { degrees } from '../../src/earth/orbit-geometry'
import { curveHandles } from './curve-handles'
import { offsetGrip } from '../properties/label-handles'
import { moved } from '../properties/measurement-handles'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { Handle, Drag } from '../canvas/gizmo'
import type { Path } from '../model'

export function contourHandles(m: ContourDrawingMark, base: Path) {
  const { shapes, fs } = contourLayout(m)
  const body: Handle[] = [],
    edges: Handle[] = [],
    nodes: Handle[] = [],
    tangents: Handle[] = [],
    labels: Handle[] = []
  for (const [i, { shape: s, d, center, segments, width: w, height: h, x2, y, follows }] of shapes.entries()) {
    const p = [...base, 'shapes', i],
      focus = 'shapes:' + s.id,
      name = s.title ?? s.id
    const key = 'knots:' + i
    const move =
      (solo: boolean): Drag =>
      (x, y) => [[base, moveContour(m, i, x, y, solo)]]
    body.push({
      ...center,
      focus,
      label: name,
      cursor: 'move',
      drag: move(false),
      visual: { kind: 'contourPath', d, ...center, filled: !!s.fill || !!s.pattern, group: s.group },
    })
    if (s.fill && s.endFill && w > 0 && h > 0) {
      const rx = w / 2,
        ry = h / 2,
        radial = s.radialStart !== undefined
      const value = s.radialStart ?? s.angle ?? -90
      const dx = rx * (radial ? value : Math.cos((value * Math.PI) / 180)),
        dy = radial ? 0 : -ry * Math.sin((value * Math.PI) / 180)
      const key = 'gradient:' + s.id
      const patch = (v: number): ReturnType<Drag> => [
        [
          [...p, radial ? 'radialStart' : 'angle'],
          radial ? +Math.max(0, Math.min(1, v)).toFixed(4) : +degrees(v).toFixed(2),
        ],
      ]
      edges.push({
        x: center.x + dx,
        y: center.y + dy,
        focus: key,
        showFor: [key],
        label: t('{0} 그라데이션', name),
        cursor: radial ? 'ew-resize' : 'grab',
        visual: {
          kind: 'gradientStop',
          outline: follows ? { d, ...center } : undefined,
          rx,
          ry,
          dx,
          dy,
          start: s.fill,
          end: s.endFill,
          radial,
          value,
        },
        drag: (x, y, shift) =>
          patch(
            radial ? (dx + x) / rx : dragAngle((Math.atan2(-(dy + y) / ry, (dx + x) / rx) * 180) / Math.PI, shift),
          ),
        nudge: (x, y) => patch(value + (x - y) * (radial ? 0.01 : 1)),
      })
      if (s.colorStops?.length) {
        const a = radial ? { x: center.x + dx, y: center.y } : { x: center.x - dx, y: center.y - dy }
        const b = radial ? { x: center.x + rx, y: center.y } : { x: center.x + dx, y: center.y + dy }
        edges.push(
          ...colorGrips(contourColors(s), a, b, (stops) => [[[...p, 'colorStops'], stops.slice(1, -1)]], key),
        )
      }
    }
    if (s.pattern)
      edges.push(
        ...patternHandles(s.pattern, [...p, 'pattern'], center, Math.hypot(w, h) / 2, 'pattern:' + s.id, name),
      )
    const grips = curveHandles(s.knots, [...p, 'knots'], key, name, { parent: focus })
    nodes.push(...grips.knots)
    tangents.push(...grips.tangents)
    if (s.label) labels.push(offsetGrip(s.label, center, fs, [...p, 'label'], focus, t('{0} 표기', name)))
    if (s.group)
      edges.push({
        ...center,
        focus,
        label: t('{0} 단독 이동', name),
        showFor: [focus],
        cursor: 'move',
        drag: move(true),
        visual: { kind: 'curveCenter' },
      })
    const scale =
      (horizontal: boolean): Drag =>
      (x, y, shift) => {
        const ratio = Math.max(0.01, 1 + 2 * (horizontal ? x / w : -y / h))
        return [
          [p, transformContour(s, center, horizontal || shift ? ratio : 1, !horizontal || shift ? ratio : 1)],
        ]
      }
    if (w > 0.01)
      edges.push({
        x: x2,
        y: center.y,
        focus,
        label: t('{0} 너비', name),
        showFor: [focus],
        cursor: 'ew-resize',
        visual: { kind: 'deviceEdge', angle: 0, value: w },
        drag: scale(true),
      })
    if (h > 0.01)
      edges.push({
        x: center.x,
        y,
        focus,
        label: t('{0} 높이', name),
        showFor: [focus],
        cursor: 'ns-resize',
        visual: { kind: 'deviceEdge', angle: 90, value: h },
        drag: scale(false),
      })
    const corner = { x: x2, y }
    const rotate =
      (q: DiagramPoint): Drag =>
      (u, v, shift) => {
        const a = degrees(directionOf(center, moved(q, u, v)) - directionOf(center, q) + 180) - 180
        return [[p, transformContour(s, center, 1, 1, dragAngle(a, shift))]]
      }
    edges.push({
      ...corner,
      focus,
      label: t('{0} 회전', name),
      cursor: 'grab',
      showFor: [focus],
      visual: { kind: 'rotate', angle: -45, value: 0 },
      drag: rotate(corner),
      grab: (u, v) => rotate(moved(corner, u, v)),
      nudge: (x, y) => [[p, transformContour(s, center, 1, 1, x - y)]],
    })
    for (const [j, seg] of segments.entries()) {
      const q = seg.at(0.5)
      if (Math.min(...[seg.a, seg.b].map((k) => Math.hypot(k.x - q.x, k.y - q.y))) < fs * 0.46) continue
      const insert: Drag = (u, v) => {
        const item = insertContourPoint(s, j)
        const added = item.knots[j + 1]
        if (u || v) Object.assign(added, moved(added, u, v))
        return [[p, item]]
      }
      edges.push({
        ...q,
        focus,
        label: t('{0} {1}번 구간에 점 추가', name, (j + 1)),
        cursor: 'copy',
        showFor: [focus],
        visual: { kind: 'curveAdd', index: j },
        click: () => insert(0, 0),
        drag: insert,
      })
    }
  }
  return [...body, ...edges, ...labels, ...nodes, ...tangents]
}
