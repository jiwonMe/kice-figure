import { t } from '../../../src/i18n/index'
import { fluxLayout, poleSign } from '../../../src/physics/electricity/flux-geometry'
import { fluxBounds } from '../../../src/physics/electricity/flux-edit'
import type { FieldLinesMark } from '../../../src/physics/electricity/flux-types'
import { degrees } from '../../../src/earth/orbit-geometry'
import { directionOf } from '../../../src/graphics/diagram-vector'
import { dragAngle } from '../../canvas/gizmo-alignment'
import { directedHandles } from '../../drawing/directed-handles'
import { offsetGrip } from '../../properties/label-handles'
import { round, type Path } from '../../model'
import type { Handle, Drag } from '../../canvas/gizmo'

export function fluxHandles(m: FieldLinesMark, base: Path) {
  const { poles, point, invert, families, angle, slide, a, b, g, r, fs } = fluxLayout(m)
  const { minGap, maxGap, maxWidth, minLength } = fluxBounds(m)
  const traces: Handle[] = [],
    handles: Handle[] = [],
    labels: Handle[] = [],
    knots: Handle[] = [],
    tangents: Handle[] = [],
    arrows: Handle[] = []
  const horizontal = Math.abs(Math.cos((angle * Math.PI) / 180)) > 0.707
  const cursor = (main = true) => (horizontal === main ? 'ew-resize' : 'ns-resize')
  const showFor = ['', 'scene', 'first', 'second']
  const bounded = (v: number, lo: number, hi = Infinity) => Math.max(lo, Math.min(hi, round(v)))
  const move: Drag = (x, y) => [
    [[...base, 'x'], round(m.x + x)],
    [[...base, 'y'], round(m.y + y)],
  ]
  for (const [i, family] of families.entries()) {
    for (const [j, c] of family.entries()) {
      const { line, reverse, unmirror } = c,
        focus = 'lines:' + line.id,
        name = line.id + (j ? t(' 대칭 {0}', j) : '')
      const p = [...base, 'lines', i]
      const l = directedHandles(c, p, focus, name, fs, {
        unproject: unmirror,
        reverse,
        toggle: () => [[[...p, 'reverse'], !line.reverse]],
      })
      traces.push(l.trace)
      if (j) continue
      tangents.push(...l.tangents)
      for (const arrow of l.arrow) arrows.push({ ...arrow, showFor: [focus] })
      for (const side of ['from', 'to'] as const) {
        const q = line[side],
          start = side === 'from',
          pos = start ? c.a : c.b
        if ('pole' in q && m.shape === 'point') continue
        let tangent = -angle
        if ('pole' in q && (!q.side || q.side === 'front'))
          tangent += 90 - (m.shape === 'round' ? poleSign(q.pole) * (q.at ?? 0) * 90 : 0)
        if ('edge' in q && (q.edge === 'left' || q.edge === 'right')) tangent += 90
        knots.push({
          ...pos,
          focus,
          showFor: [focus],
          cursor: 'move',
          label: name + (start ? t(' 시작 연결점') : t(' 끝 연결점')),
          visual:
            'x' in q
              ? { kind: 'curveKnot', index: start ? 0 : 1 }
              : { kind: 'fluxAnchor', angle: tangent, at: q.at ?? 0 },
          drag: (x, y, shift) => {
            const next = slide(q, invert({ x: pos.x + x, y: pos.y + y }))
            if (shift && 'at' in next) next.at = Math.round((next.at ?? 0) * 10) / 10
            return [[[...p, side], next]]
          },
        })
      }
    }
  }
  for (const { key, sign, center, face, d, pole } of poles) {
    const label = key === 'first' ? t('첫째 극') : t('둘째 극')
    handles.push({
      ...face,
      focus: key,
      label: t('{0} 간격', label),
      cursor: cursor(),
      visual: {
        kind: 'fluxPole',
        ...face,
        d,
        distance: m.gap,
        point: m.shape === 'point',
        angle: -angle + (sign > 0 ? 180 : 0),
      },
      drag: (x, y) => [[[...base, 'gap'], bounded(m.gap + 2 * sign * invert({ x, y }).x, minGap, maxGap)]],
    })
    const pointCharge = m.shape === 'point'
    handles.push({
      ...point(sign * (pointCharge ? g : (a + g + (m.shape === 'round' ? r : 0)) / 2), -r),
      focus: key,
      showFor: [key],
      cursor: cursor(false),
      label: t('{0} 굵기', label),
      visual: {
        kind: 'fluxEdge',
        angle: -angle - 90,
        length: pointCharge ? 0 : a - g - (m.shape === 'round' ? r : 0),
        value: m.poleWidth,
      },
      drag: (x, y) => [[[...base, 'poleWidth'], bounded(m.poleWidth - 2 * invert({ x, y }).y, 0.01, maxWidth)]],
    })
    if (pole?.label) labels.push(offsetGrip(pole.label, center, fs, [...base, key, 'label'], key, t('{0} 표기', label)))
  }
  for (const sign of [1, -1]) {
    handles.push({
      ...point(sign * a, 0),
      focus: 'scene',
      showFor,
      label: t('{0} 경계', (sign < 0 ? t('왼쪽') : t('오른쪽'))),
      cursor: cursor(),
      nudge: move,
      visual: { kind: 'fluxEdge', angle: -angle + (sign > 0 ? 0 : 180), length: m.span, value: m.length },
      drag: (x, y) => [[[...base, 'length'], bounded(m.length + 2 * sign * invert({ x, y }).x, minLength)]],
    })
    handles.push({
      ...point(0, sign * b),
      focus: 'scene',
      showFor,
      label: t('{0} 경계', (sign < 0 ? t('위') : t('아래'))),
      cursor: cursor(false),
      visual: { kind: 'fluxEdge', angle: -angle + sign * 90, length: m.length, value: m.span },
      drag: (x, y) => [[[...base, 'span'], bounded(m.span + 2 * sign * invert({ x, y }).y, m.poleWidth)]],
    })
  }
  const q = point(a, -b),
    origin = { x: 0, y: 0 }
  const rotate =
    (u: number, v: number): Drag =>
    (x, y, shift) => {
      const start = { x: q.x + u, y: q.y + v }
      const turn = directionOf(origin, { x: start.x + x, y: start.y + y }) - directionOf(origin, start)
      return [[[...base, 'angle'], round(degrees(dragAngle(angle + turn, shift)))]]
    }
  handles.push({
    ...q,
    focus: 'scene',
    showFor,
    label: t('극의 축 회전'),
    cursor: 'grab',
    visual: { kind: 'rotate', angle: -directionOf(origin, q), value: angle },
    grab: rotate,
    drag: rotate(0, 0),
  })
  return [...traces, ...handles, ...labels, ...knots, ...tangents, ...arrows]
}
