import { t as tr } from '../../src/i18n/index'
import type { ChromosomeSetMark } from '../../src/biology/chromosome-types'
import { chromosomeLayout } from '../../src/biology/chromosome-geometry'
import { nearestCurveParameter } from '../../src/drawing/directed-curve'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { degrees, rad } from '../../src/earth/orbit-geometry'
import type { Drag, Handle } from '../canvas/gizmo'
import { dragAngle } from '../canvas/gizmo-alignment'
import { directedHandles } from '../drawing/directed-handles'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'

const project = (x: number, y: number, a: number) => x * Math.cos(a * rad) - y * Math.sin(a * rad)
const move = (q: Point, x: number, y: number) => ({ x: q.x + x, y: q.y + y })
const slide = (t: number, min = 0) => +Math.max(min, Math.min(1, t)).toFixed(4)
const resize = (a: number) => (Math.abs(Math.cos(a * rad)) > 0.7 ? 'ew-resize' : 'ns-resize')
function rotation(c: Point, q: Point, angle: number, path: Path, focus: string, label: string): Handle {
  const start =
    (u: number, v: number): Drag =>
    (x, y, shift) => {
      const a = move(q, u, v),
        sweep = directionOf(c, move(a, x, y)) - directionOf(c, a)
      return [[path, round(degrees(dragAngle(angle + sweep, shift)))]]
    }
  return {
    ...q,
    focus,
    showFor: [focus],
    label,
    cursor: 'grab',
    visual: { kind: 'rotate', value: angle, angle: -directionOf(c, q) },
    grab: start,
    drag: start(0, 0),
    nudge: (x, y) => [[path, round(degrees(angle + x - y))]],
  }
}
export function chromosomeHandles(m: ChromosomeSetMark, base: Path) {
  const { fs, cell, poles, items } = chromosomeLayout(m)
  const bodies: Handle[] = [],
    grips: Handle[] = [],
    bands: Handle[] = [],
    labels: Handle[] = []
  if (cell) {
    const p = [...base, 'cell'],
      focus = 'cell',
      showFor = [focus],
      { angle, rx, ry, end } = cell
    bodies.push({
      x: 0,
      y: 0,
      focus,
      cursor: 'move',
      label: tr('세포 전체 이동'),
      visual: { kind: 'contourPath', x: 0, y: 0, d: cell.d, filled: false },
      drag: (x, y) => [
        [[...base, 'x'], round(m.x + x)],
        [[...base, 'y'], round(m.y + y)],
      ],
    })
    for (const axis of ['x', 'y'] as const) {
      const horizontal = axis === 'x',
        theta = horizontal ? 0 : 90,
        a = angle + theta,
        length = horizontal ? rx : ry,
        k = [...p, 'r' + axis]
      const change = (v: number) => Math.max(1, round(length + v))
      grips.push({
        ...end(theta),
        focus,
        showFor,
        cursor: resize(a),
        label: horizontal ? tr('세포 가로 반지름') : tr('세포 세로 반지름'),
        visual: { kind: 'semiaxis', axis, length, angle: -a },
        drag: (x, y, shift) => {
          const r = change(project(x, y, a))
          if (shift)
            return [
              [[...p, 'rx'], r],
              [[...p, 'ry'], r],
            ]
          if (horizontal && cell.spec.ry === undefined)
            return [
              [k, r],
              [[...p, 'ry'], ry],
            ]
          return [[k, r]]
        },
        nudge: (x, y) => [[k, change(x - y)]],
      })
    }
    const scale = 0.375 * (rx * rx + ry * ry)
    grips.push({
      ...cell.corner,
      focus,
      showFor,
      label: tr('세포막 곡률'),
      cursor: 'nesw-resize',
      visual: { kind: 'cellCorner', value: cell.tension },
      drag: (x, y, shift) => [
        [
          [...p, 'tension'],
          shift
            ? 0.5522847498307936
            : slide(cell.tension + (rx * project(x, y, angle) + ry * project(x, y, angle + 90)) / scale),
        ],
      ],
      nudge: (x, y) => [[[...p, 'tension'], slide(cell.tension + (x - y) * 0.01)]],
    })
    grips.push(rotation({ x: 0, y: 0 }, end(135), angle, [...p, 'angle'], focus, tr('세포막 회전')))
  }
  if (m.label)
    labels.push({
      ...offsetGrip(
        m.label,
        { x: 0, y: cell?.ry ?? 0 },
        fs,
        [...base, 'label'],
        'diagram',
        tr('세포 표기'),
        0,
        fs * 0.76,
      ),
      showFor: undefined,
    })
  for (const { key, fibers } of poles)
    for (const { i, line } of fibers) {
      const part = 'strand:' + key + ':' + i
      const name = tr('{0}{1} 방추사', m.chromosomes[i].id, (key === 'left' ? tr(' 왼쪽') : tr(' 오른쪽')))
      const g = directedHandles(line, [...base, 'chromosomes', i, 'strands', key], part, name, fs, {})
      bodies.push({ ...g.trace, showFor: ['spindle', 'chromosomes:' + m.chromosomes[i].id, part] })
      grips.push(...g.tangents)
    }
  for (const { key, spec: q, size } of poles) {
    const path = [...base, 'spindle', key]
    bodies.push({
      x: q.x,
      y: q.y,
      focus: 'spindle',
      cursor: 'move',
      label: tr('{0} 방추극', (key === 'left' ? tr('왼쪽') : tr('오른쪽'))),
      visual: { kind: 'spindlePole', size },
      drag: (x, y) => [
        [[...path, 'x'], round(q.x + x)],
        [[...path, 'y'], round(q.y + y)],
      ],
    })
  }
  for (const [i, item] of items.entries()) {
    const { center: c, angle, radius, spec: q, extent, at } = item,
      focus = 'chromosomes:' + q.id,
      name = q.id + ' ',
      path = [...base, 'chromosomes', i]
    const half = item.kind === 'pair' ? item.half : 0
    bodies.push({
      ...c,
      focus,
      label: tr('{0}동원체', name),
      cursor: 'move',
      visual: { kind: 'centromere', ...c, d: item.outline, radius, half, angle },
      drag: (x, y) => [
        [[...path, 'x'], round(q.x + x)],
        [[...path, 'y'], round(q.y + y)],
      ],
    })
    const rotationPoint = item.kind === 'pair' ? at(half + q.width * 0.5, -item.spec.upper) : at(0, -extent)
    grips.push(rotation(c, rotationPoint, angle, [...path, 'angle'], focus, tr('{0}회전', name)))
    if (q.label)
      labels.push(offsetGrip(q.label, c, fs, [...path, 'label'], focus, tr('{0}이름', name), 0, -extent - fs * 0.64))
    if (item.kind === 'pair') {
      const { upper, lower, separation } = item.spec
      for (const key of ['upper', 'lower', 'separation'] as const) {
        if (key === 'separation' && !separation) continue
        const split = key === 'separation',
          sign = key === 'upper' ? -1 : 1,
          a = split ? angle : angle - sign * 90
        const size = split ? separation : key === 'upper' ? upper : lower
        const pos = split ? at(half + q.width * 0.5, 0) : at(0, sign * size)
        const value = (v: number) => Math.max(split ? 0.1 : radius + 0.1, round(size + v * (split ? 2 : 1)))
        grips.push({
          ...pos,
          focus,
          showFor: [focus],
          cursor: resize(a),
          label: name + { upper: tr('위팔 길이'), lower: tr('아래팔 길이'), separation: tr('염색체 간격') }[key],
          visual: { kind: 'deviceEdge', angle: -a, value: size },
          drag: (x, y) => [[[...path, key], value(project(x, y, a))]],
          nudge: (x, y) => [[[...path, key], value(x - y)]],
        })
      }
      for (const [j, l] of item.loci.entries()) {
        const key = 'loci:' + i + ':' + j,
          p = [...path, 'loci', j],
          label = tr('{0}유전자좌 {1}', name, (j + 1))
        const delta = (v: number) => {
          const y = l.y + v
          return slide(y / (y < 0 ? upper : lower), -1)
        }
        bands.push({
          ...l.mid,
          focus: key,
          showFor: [focus, key],
          label,
          cursor: resize(angle - 90),
          visual: { kind: 'geneBand', angle: angle - 90, at: l.spec.at, span: separation + q.width },
          drag: (x, y) => [[[...p, 'at'], delta(project(x, y, angle - 90))]],
          nudge: (x, y) => [[[...p, 'at'], delta(y - x)]],
        })
        for (const t of l.targets)
          if (t.label) {
            const left = t.sign === -1
            labels.push({
              ...offsetGrip(
                t.label,
                t.pos,
                fs,
                [...p, left ? 'left' : 'right'],
                key,
                label + (left ? tr(' 왼쪽') : tr(' 오른쪽')),
                t.dx,
              ),
              showFor: [focus, key],
            })
          }
      }
    } else {
      const layer = item.arms.map((_, j) => 'arms:' + i + ':' + j)
      for (const [j, arm] of item.arms.entries()) {
        const { tip, r, length, curve, mid, bend, normal, band } = arm,
          key = layer[j],
          label = tr('{0}팔 {1}', name, (j + 1))
        const p = [...path, 'arms', j],
          showFor = [focus, key]
        const tipDrag: Drag = (dx, dy, shift) => {
          const v = move(tip, dx, dy),
            a = dragAngle(directionOf(c, v), shift) - angle
          const end = offsetPoint({ x: 0, y: 0 }, a, Math.max(0.5, Math.hypot(v.x - c.x, v.y - c.y)))
          return [
            [[...p, 'x'], round(end.x)],
            [[...p, 'y'], round(end.y)],
          ]
        }
        grips.push({
          ...tip,
          label: tr('{0} 끝', label),
          showFor: [focus, ...layer],
          focus: key,
          cursor: 'move',
          drag: tipDrag,
          visual: {
            kind: 'armTip',
            ...tip,
            d: 'M' + [c.x, c.y] + curve.command,
            length,
            radius: r,
            angle: curve.angle(1),
          },
        })
        const n = bend < 0 ? -1 : 1
        grips.push({
          ...mid,
          label: tr('{0} 굽힘', label),
          showFor: [key],
          focus: key,
          cursor: resize(normal),
          visual: { kind: 'armBend', angle: normal + (n < 0 ? 180 : 0), radius: r, value: bend, length },
          drag: (x, y) => [[[...p, 'bend'], round(bend + project(x, y, normal))]],
          nudge: (x, y) => [[[...p, 'bend'], round(bend + x - y)]],
        })
        if (band) {
          const { pos, angle, spec: b } = band
          bands.push({
            ...pos,
            focus: key,
            showFor,
            label: tr('{0} 띠', label),
            cursor: resize(angle),
            visual: { kind: 'geneBand', at: b.at, span: r * 2, angle },
            drag: (x, y) => [
              [[...p, 'band', 'at'], slide(nearestCurveParameter({ segment: curve }, move(pos, x, y)))],
            ],
            nudge: (x, y) => [[[...p, 'band', 'at'], slide(b.at + (x - y) / length)]],
          })
          if (b.label)
            labels.push({
              ...offsetGrip(b.label, pos, fs, [...p, 'band', 'label'], key, tr('{0} 표기', label), 0, -fs * 0.68),
              showFor,
            })
        }
      }
    }
  }
  return [...bodies, ...labels, ...grips, ...bands]
}
