import { t } from '../../../src/i18n/index'
import { dimensionHandle } from '../../properties/measurement-handles'
import { rippleHandles } from '../../drawing/ripple-handles'
import { offsetGrip } from '../../properties/label-handles'
import { dragAngle } from '../../canvas/gizmo-alignment'
import type { FieldDiagramMark, FieldPoint } from '../../../src/physics/electricity/field-types'
import type { DiagramPoint } from '../../../src/graphics/diagram-types'
import { directionOf, fieldLayout, fieldMotion, offsetPoint, pointRadius } from '../../../src/physics/electricity/field-geometry'
import { dragFieldPoint, momentValues, toggleFieldSymbol } from '../../../src/physics/electricity/field-edit'
import { between } from '../../../src/graphics/diagram-vector'
import { degrees, orbitAngle, orbitPoint, rad } from '../../../src/earth/orbit-geometry'
import { round, type Path } from '../../model'
import { ellipseHandles } from '../../drawing/ellipse-handles'
import type { Drag, Handle } from '../../canvas/gizmo'

const fine = (n: number) => Math.round(n * 1e5) / 1e5
const shifted = ({ x, y }: DiagramPoint, u: number, v: number) => ({ x: x + u, y: y + v })
const dot = (dx: number, dy: number, angle: number) => dx * Math.cos(angle * rad) - dy * Math.sin(angle * rad)

export function fieldHandles(m: FieldDiagramMark, base: Path): Handle[] {
  const plane = fieldLayout(m),
    { invert, ax, ay } = plane.plane
  const edges: Handle[] = [],
    objects: Handle[] = [],
    markers: Handle[] = [],
    tips: Handle[] = [],
    tags: Handle[] = []
  const fs = m.fontSize ?? 26,
    unit = m.unit
  const translate =
    (p: Path, b: DiagramPoint): Drag =>
    (u, v) => {
      const d = invert({ x: u, y: v })
      return [
        [[...p, 'x'], fine(b.x + d.x)],
        [[...p, 'y'], fine(b.y + d.y)],
      ]
    }
  for (const key of ['xAxis', 'yAxis'] as const) {
    const a = m[key]
    if (!a) continue
    const angle = key === 'xAxis' ? ax : ay
    const tip = offsetPoint({ x: 0, y: 0 }, angle, unit * a.max)
    edges.push({
      ...tip,
      focus: key,
      cursor: key === 'xAxis' ? 'ew-resize' : 'ns-resize',
      label: t('{0}축 끝', key[0]),
      visual: { kind: 'axis', angle: -angle, length: unit * (a.max - a.min), value: a.max },
      drag: (u, v) => [[[...base, key, 'max'], Math.max(a.min + 0.05, round(a.max + dot(u, v, angle) / unit))]],
    })
  }
  plane.regions.forEach(({ center, corners, sector, arrows, moments, symbols, angle }, i) => {
    const r = m.regions![i],
      path = [...base, 'regions', i]
    const focus = 'regions:' + i
    edges.unshift({
      ...center,
      label: t('자기장 영역 {0}', (i + 1)),
      focus,
      cursor: 'move',
      drag: translate(path, r),
      visual: {
        kind: 'region',
        sector: sector && { ...center, d: sector.d },
        corners: corners.map((p) => ({ x: p.x - center.x, y: p.y - center.y })),
      },
    })
    if (sector) {
      const { start, sweep, polar, unproject } = sector
      const end = polar(start + sweep),
        tip = polar(start),
        mid = polar(start + sweep * 0.5)
      const showFor = [focus]
      const distance = (p: DiagramPoint) => Math.hypot(p.x - center.x, p.y - center.y)
      tips.push({
        ...mid,
        focus,
        showFor,
        label: t('영역 반지름 {0}', (i + 1)),
        cursor: 'crosshair',
        visual: { kind: 'radius', radius: distance(mid), angle: -directionOf(center, mid) },
        drag: (x, y) => {
          const scale = Math.max(0.01, unproject(shifted(mid, x, y)).radius)
          const w = fine(scale * r.width),
            h = fine(scale * r.height)
          return [
            [[...path, 'width'], w],
            [[...path, 'height'], h],
            [[...path, 'x'], fine(r.x + (r.width - w) / 2)],
            [[...path, 'y'], fine(r.y + (r.height - h) / 2)],
          ]
        },
      })
      if (sweep < 360) {
        const rotate =
          (u: number, v: number): Drag =>
          (x, y, shift) => {
            const pt = shifted(tip, u, v)
            const angle = start + unproject(shifted(pt, x, y)).angle - unproject(pt).angle
            return [[[...path, 'sector', 'start'], round(degrees(dragAngle(angle, shift)))]]
          }
        tips.push({
          ...tip,
          focus,
          showFor,
          cursor: 'grab',
          label: t('영역 회전 {0}', (i + 1)),
          visual: { kind: 'rotate', angle: -directionOf(center, tip), value: start },
          drag: rotate(0, 0),
          grab: rotate,
        })
        tips.push({
          ...end,
          focus,
          showFor,
          cursor: 'crosshair',
          label: t('영역 중심각 {0}', (i + 1)),
          visual: { kind: 'sector', span: distance(end), angle: 180 - directionOf(center, end), value: sweep },
          drag: (x, y, shift) => {
            const a = unproject(shifted(end, x, y)).angle
            return [
              [
                [...path, 'sector', 'sweep'],
                Math.min(359.9, Math.max(0.1, round(dragAngle(degrees(a - start), shift)))),
              ],
            ]
          },
        })
      }
    } else
      tips.push({
        ...corners[2],
        focus,
        label: t('영역 크기 {0}', (i + 1)),
        cursor: 'nwse-resize',
        visual: { kind: 'corner' },
        drag: (u, v) => {
          const d = invert({ x: u, y: v }),
            h = Math.max(0.05, round(r.height - d.y))
          return [
            [[...path, 'width'], Math.max(0.05, round(r.width + d.x))],
            [[...path, 'y'], fine(r.y + r.height - h)],
            [[...path, 'height'], h],
          ]
        },
      })
    if (r.label)
      tags.push(offsetGrip({ ...r, text: r.label }, center, fs, path, focus, t('영역 {0} 표기', (i + 1))))
    if (r.direction === 'parallel') {
      for (const [k, { a, b, length }] of arrows.entries()) {
        const rotate = (value: number): ReturnType<Drag> => [[[...path, 'angle'], round(degrees(value))]]
        tips.push({
          ...b,
          focus,
          label: t('평행 화살표 {0} · {1}', (i + 1), (k + 1)),
          cursor: 'grab',
          visual: { kind: 'parallelArrow', angle, count: arrows.length, length },
          click: rotate(angle + 180),
          drag: (x, y, shift) => rotate(dragAngle(directionOf(a, shifted(b, x, y)), shift)),
          nudge: (x, y) => rotate(angle + x - y),
        })
      }
    } else if (r.direction === 'moments') {
      const radius = (r.symbolSize ?? fs * 0.91) * 0.5
      for (const { index: k, center: q, angle: v, row, col } of moments) {
        const rotate = (value: number | null): ReturnType<Drag> => {
          const a = momentValues(r)
          a[k] = value === null ? null : round(degrees(value))
          return [[[...path, 'moments'], a]]
        }
        const from =
          (u: number, v: number): Drag =>
          (x, y, shift) =>
            rotate(dragAngle(directionOf(q, shifted(q, x + u, y + v)), shift))
        tips.push({
          ...q,
          focus,
          label: t('{0}번 영역 {1}행 {2}열 자기 모멘트', i + 1, (row + 1), (col + 1)),
          cursor: 'grab',
          visual: { kind: 'momentNeedle', radius, angle: v },
          click: () => rotate(v === null ? angle : null),
          grab: from,
          drag: from(0, 0),
          nudge: (x, y) => rotate((v ?? angle) + x - y),
        })
      }
    } else if (r.direction) {
      for (const { center: q, visible, index, row, col } of symbols) {
        tips.push({
          ...q,
          focus,
          showFor: [focus],
          label: t('{0}번 영역 {1}행 {2}열 기호', i + 1, (row + 1), (col + 1)),
          cursor: 'pointer',
          visual: { kind: 'fieldCell', size: r.symbolSize ?? fs * 0.41, visible, dot: r.direction === 'out' },
          drag: translate(path, r),
          click: () => [[[...path, 'hiddenSymbols'], toggleFieldSymbol(r, index)]],
        })
      }
      const dir = r.direction === 'out' ? 'into' : 'out'
      const pos = sector
        ? between(center, sector.polar(sector.start + sector.sweep / 2), 0.32)
        : { x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 }
      tips.push({
        ...pos,
        focus,
        label: t('자기장 방향 {0}', (i + 1)),
        cursor: 'pointer',
        visual: { kind: 'fieldSign', direction: r.direction },
        drag: translate(path, r),
        click: [[[...path, 'direction'], dir]],
      })
    }
  })
  plane.paths.forEach((path, i) => {
    const w = m.wires![i],
      focus = 'wire:' + w.id,
      p = [...base, 'wires', i]
    if (path.kind === 'loop' && w.kind === 'loop') {
      const o = path.orbit
      objects.push({
        ...path.center,
        focus,
        label: t('원형 도선 {0}', w.id),
        cursor: 'move',
        drag: translate([...p, 'center'], w.center),
        visual: { kind: 'orbit', rx: o.rx, ry: o.ry, rotation: o.rotation },
      })
      if (w.radiusY !== undefined) {
        tips.push(
          ...ellipseHandles(o, p, focus, [focus, 'current:' + w.id], {
            unit,
            keys: ['radius', 'radiusY'],
            minimum: unit * 0.01,
            rotationLabel: t('{0} 도선 기울기', w.id),
          }),
        )
      } else {
        const theta = 45 + o.rotation
        const pt = orbitPoint(o, 45)
        tips.push({
          ...pt,
          focus,
          label: t('도선 {0} 반지름', w.id),
          cursor: 'nesw-resize',
          visual: { kind: 'radius', angle: -theta, radius: w.radius * unit },
          drag: (u, v) => [[[...p, 'radius'], Math.max(0.02, round(w.radius + dot(u, v, theta) / unit))]],
        })
      }
    } else if (path.kind === 'straight' && w.kind === 'straight') {
      const ends = ['from', 'to'] as const
      const a = translate([...p, 'from'], w.from),
        b = translate([...p, 'to'], w.to)
      objects.push({
        ...path.center,
        focus,
        visual: { kind: 'wire', length: path.length, angle: -path.angle },
        label: t('직선 도선 {0}', w.id),
        cursor: 'move',
        drag: (u, v) => [...a(u, v), ...b(u, v)],
      })
      for (const end of ends) {
        const angle = end === 'from' ? 180 - path.angle : -path.angle,
          other = end === 'from' ? w.to : w.from
        tips.push({
          ...path[end],
          focus,
          showFor: [focus],
          cursor: 'grab',
          label: t('도선 {0}{1}', w.id, (end === 'from' ? t(' 시작') : t(' 끝'))),
          visual: { kind: 'wireEnd', angle },
          drag: (u, v) => {
            const pos = invert(shifted(path[end], u, v))
            return Math.hypot(pos.x - other.x, pos.y - other.y) < 0.015 ? [] : translate([...p, end], w[end])(u, v)
          },
        })
      }
    }
    if (w.current) {
      const { pivot, angle, from, to } = plane.current(i),
        c = w.current
      const changes = [...p, 'current']
      tips.push({
        ...pivot,
        focus: 'current:' + w.id,
        label: t('전류 {0}', w.id),
        cursor: 'grab',
        visual: { kind: 'current', angle: -angle, length: Math.hypot(to.x - from.x, to.y - from.y) },
        click: [[[...changes, 'reverse'], !c.reverse]],
        drag: (u, v) => {
          const at =
            path.kind === 'loop'
              ? orbitAngle(
                  path.orbit,
                  shifted(pivot, u, v),
                  Math.max(c.offset ?? 12, 1 - Math.min(path.orbit.rx, path.orbit.ry)),
                )
              : Math.max(0, Math.min(1, (c.at ?? 0.5) + dot(u, v, path.angle) / path.length))
          return [[[...changes, 'at'], round(at)]]
        },
      })
    }
  })
  function particle(q: FieldPoint, i: number) {
    const p = [...base, 'points', i],
      motion = fieldMotion(m, q),
      pos = plane.points[i]
    const angle = motion === 'x' ? ax : motion === 'y' ? ay : undefined
    const drag: Drag = (u, v) => {
      const d = dragFieldPoint(m, q, { x: u, y: v })
      return [
        [[...p, 'x'], d.x],
        [[...p, 'y'], d.y],
      ]
    }
    const nudge: Drag = (u, v) => drag(u * (m.snap ? m.snap * unit : 1), v * (m.snap ? m.snap * unit : 1))
    const r = pointRadius(m, q)
    if (q.label)
      tags.push(
        offsetGrip({ ...q, text: q.label }, pos, fs, p, 'point:' + q.id, t('{0} 이름', q.id), 0, -r - fs * 0.63),
      )
    if (q.second?.label)
      tags.push(
        offsetGrip(
          { ...q.second, text: q.second.label },
          pos,
          fs,
          [...p, 'second'],
          'point:' + q.id,
          t('{0} 보조 표기', q.id),
          0,
          r + fs * 0.63,
        ),
      )
    markers.push({
      ...pos,
      focus: 'point:' + q.id,
      label: t('지점 {0}', q.id),
      cursor: motion === 'free' ? 'move' : motion === 'x' ? 'ew-resize' : 'ns-resize',
      visual: {
        kind: 'particle',
        angle: angle === undefined ? undefined : -angle,
        radius: pointRadius(m, q),
        x: q.x,
        y: q.y,
        positive: q.kind === 'positive',
        negative: q.kind === 'negative',
      },
      drag,
      nudge,
    })
  }
  m.points.forEach(particle)
  plane.vectors.forEach(({ origin, start, end, ripple, trail }, i) => {
    const v = m.vectors![i],
      p = [...base, 'vectors', i],
      focus = 'vectors:' + i
    const length = v.length * unit,
      theta = -v.angle
    if (v.label)
      tags.push(
        offsetGrip(
          { ...v, text: v.label },
          { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
          fs,
          p,
          focus,
          t('벡터 {0} 표기', (i + 1)),
          0,
          -fs * 0.66,
        ),
      )
    const drag: Drag = (u, y, shift) => {
      const tip = shifted(end, u, y)
      const dx = tip.x - origin.x,
        dy = tip.y - origin.y
      const r = Math.max(2, Math.hypot(dx, dy))
      return [
        [[...p, 'angle'], round(degrees(dragAngle(directionOf(origin, tip), shift)))],
        [[...p, 'length'], fine(r / unit)],
      ]
    }
    tips.push({
      ...end,
      focus,
      cursor: 'grab',
      label: t('벡터 {0} 방향과 크기', (i + 1)),
      visual: { kind: 'vector', angle: theta, length, value: v.length, head: v.headSize ?? fs * 0.47 },
      drag,
      nudge: (u, y) =>
        u
          ? [[[...p, 'length'], fine(Math.max(0.01, v.length + u * 0.05))]]
          : [[[...p, 'angle'], round(degrees(v.angle - y))]],
    })
    const showFor = [focus],
      name = t('벡터 {0}', (i + 1))
    if (v.ripple && ripple) tips.push(...rippleHandles(ripple, v.ripple, [...p, 'ripple'], v.angle, focus, name))
    if (v.trail && trail)
      for (const k of ['back', 'forward'] as const) {
        const a = v.angle + (k === 'back' ? 180 : 0),
          value = v.trail[k]
        edges.push({
          ...trail[k],
          focus,
          showFor,
          cursor: 'grab',
          label: name + (k === 'back' ? t(' 경로 뒤쪽') : t(' 경로 앞쪽')),
          visual: { kind: 'vectorTrail', angle: -a, length: unit * value, value },
          drag: (x, y) => [[[...p, 'trail', k], Math.max(0, fine(value + dot(x, y, a) / unit))]],
        })
      }
    if (typeof v.from !== 'string') {
      objects.push({
        ...origin,
        focus,
        showFor: [focus],
        label: t('벡터 {0} 시작점', (i + 1)),
        cursor: 'move',
        visual: { kind: 'body', radius: 3 },
        drag: translate([...p, 'from'], v.from),
      })
    }
  })
  m.guides?.forEach((g, i) => {
    if (g.kind !== 'dimension') return
    edges.push(dimensionHandle(base, i, fs, g, plane.resolve(g.from), plane.resolve(g.to), t('거리 표시')))
  })
  return [...edges, ...objects, ...tags, ...markers, ...tips]
}
