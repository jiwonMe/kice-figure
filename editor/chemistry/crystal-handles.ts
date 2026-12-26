import { t as tr } from '../../src/i18n/index'
import { cellAxes, crystalLayout } from '../../src/chemistry/crystal-geometry'
import {
  dragCellAxis,
  moveCrystalPoint,
  moveCrystalSection,
  setCrystalPoint,
  setCrystalVector,
} from '../../src/chemistry/crystal-edit'
import type { CrystalCellMark } from '../../src/chemistry/crystal-types'
import { rad } from '../../src/earth/orbit-geometry'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function crystalHandles(m: CrystalCellMark, base: Path) {
  const { fs, lines, sections, sites, dimensions, labels } = crystalLayout(m)
  const plane: Handle[] = [],
    balls: Handle[] = [],
    notes: Handle[] = [],
    knobs: Handle[] = [],
    axes: Handle[] = []
  const wire = lines.map((e) => e.d).join('')
  cellAxes.forEach((axis, i) => {
    if (axis === 'c' && m.frame === 'face') return
    const v = m[axis],
      length = Math.hypot(v.x, v.y)
    const angle = length ? Math.atan2(v.y, v.x) / rad : [0, 90, -45][i]
    axes.push({
      ...v,
      label: tr('{0}축 투영', axis),
      focus: 'axis:' + i,
      showFor: ['', 'diagram', 'axis:0', 'axis:1', 'axis:2'],
      cursor: 'grab',
      visual: { kind: 'cellVector', angle, axis, length, wire, x: v.x, y: v.y },
      drag: (x, y, lock) => [[[...base, axis], dragCellAxis(v, x, y, lock)]],
    })
  })
  sections.forEach(({ q, mid, path, points }, i) => {
    const focus = 'sections:' + i,
      p = [...base, 'sections', i, 'points']
    const label = tr('단면 {0}', (i + 1))
    plane.push({
      ...mid,
      label,
      focus,
      cursor: 'move',
      visual: { kind: 'cutPlane', path, x: mid.x, y: mid.y },
      drag: (u, v, lock) => [[p, moveCrystalSection(m, q, u, v, lock)]],
    })
    points.forEach((pt, j) => {
      const at = q.points[j]
      knobs.push({
        ...pt,
        label: tr('{0} 꼭짓점 {1}', label, (j + 1)),
        cursor: 'move',
        focus,
        showFor: [focus],
        visual: { kind: 'cutVertex', at },
        drag: (u, v, lock) => [[[...p, j], moveCrystalPoint(m, at, u, v, lock)]],
      })
    })
  })
  for (const { site: s, i, j, at, center, vec, extent, end } of sites) {
    const focus = 'sites:' + i + ':' + j,
      showFor = [focus],
      p = [...base, 'sites', i]
    const label = tr('입자 {0}-{1}', (i + 1), (j + 1)),
      r = s.radius
    balls.push({
      ...center,
      label,
      focus,
      cursor: 'move',
      visual: { kind: 'cellSite', r, dx: vec.x, dy: vec.y, at, molecule: s.molecule },
      drag: (u, v, lock) => [[p, setCrystalPoint(s, j, moveCrystalPoint(m, at, u, v, lock))]],
    })
    const a = s.molecule ? Math.atan2(vec.y, vec.x) - Math.PI / 2 : -Math.PI / 4,
      ux = Math.cos(a),
      uy = Math.sin(a)
    const size: Drag = (u, v) => [[[...p, 'radius'], Math.max(0.1, round(r + u * ux + v * uy))]]
    knobs.push({
      x: center.x + ux * r,
      y: center.y + uy * r,
      label: tr('{0} 반지름', label),
      focus,
      showFor,
      cursor: 'nesw-resize',
      visual: { kind: 'cellRadius', r, angle: a / rad },
      drag: size,
      nudge: (u, v) => size((u - v) * ux, (u - v) * uy),
    })
    if (!s.molecule) continue
    const angle = Math.atan2(vec.y, vec.x) / rad
    const set: Drag = (u, v, lock) => {
      const d = Math.hypot(vec.x + u, vec.y + v),
        theta = Math.atan2(vec.y + v, vec.x + u)
      const t = lock ? Math.round(theta / (15 * rad)) * 15 * rad : theta
      return [[p, setCrystalVector(s, j, { x: round(Math.cos(t) * d), y: round(Math.sin(t) * d) })]]
    }
    knobs.push({
      ...end,
      focus,
      showFor,
      label: tr('{0} 분자 방향', label),
      cursor: 'grab',
      visual: { kind: 'cellMolecule', length: extent, angle },
      drag: set,
      nudge: (u, v) =>
        set(extent * Math.cos((angle + u - v) * rad) - vec.x, extent * Math.sin((angle + u - v) * rad) - vec.y),
    })
  }
  dimensions.forEach(({ mid, length, normal, label }, i) => {
    const focus = 'dimensions:' + i,
      p = [...base, 'dimensions', i],
      d = m.dimensions![i]
    const title = tr('길이 표시 {0}', (i + 1))
    notes.push({
      ...mid,
      focus,
      label: title,
      cursor: 'move',
      visual: { kind: 'cellMeasure', value: d.offset, length, angle: Math.atan2(-normal.x, normal.y) / rad },
      drag: (x, y) => [[[...p, 'offset'], round(d.offset + x * normal.x + y * normal.y)]],
    })
    if (d.label)
      notes.push(offsetGrip(d.label, mid, fs, [...p, 'label'], focus, tr('{0} 글자', title), label.x, label.y))
  })
  labels.forEach((pt, i) => {
    const q = m.labels![i],
      h = offsetGrip(q, pt, fs, [...base, 'labels', i], 'labels:' + i, tr('{0} 위치', q.text))
    notes.push({ ...h, showFor: undefined })
  })
  return [...plane, ...balls, ...notes, ...axes, ...knobs]
}
