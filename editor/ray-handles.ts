import type { DiagramPoint } from '../src/diagram-types'
import type { RayAnchor, RayDiagramMark } from '../src/ray-types'
import { rayLayout, surfaceProjection, surfacePoint } from '../src/ray-geometry'
import { rayHeads, reverseRay, validRayEdit } from '../src/ray-edit'
import { between, offsetPoint, directionOf } from '../src/diagram-vector'
import { arcPosition, rad } from '../src/orbit-geometry'
import type { Handle, Drag } from './gizmo'
import type { RayShape } from './gizmo-shapes'
import { round, type Path } from './model'
import { dragAngle } from './gizmo-alignment'
import { offsetGrip } from './label-handles'

const shift = (p: DiagramPoint, u: number, v: number) => ({ x: round(p.x + u), y: round(p.y + v) })
const along = (angle: number, u: number, v: number) => Math.cos(angle * rad) * u - Math.sin(angle * rad) * v
export function rayHandles(m: RayDiagramMark, base: Path): Handle[] {
  const layout = rayLayout(m),
    { fs, positions, boundaries, surface, angles, media, rays, guides } = layout
  const outlines: Handle[] = [],
    markers: Handle[] = [],
    heads: Handle[] = [],
    points: Handle[] = [],
    labels: Handle[] = []
  const move =
    (fn: (next: RayDiagramMark, u: number, v: number, shift: boolean) => void): Drag =>
    (u, v, lock) => [
      [
        base,
        validRayEdit(m, () => {
          const next = structuredClone(m)
          fn(next, u, v, !!lock)
          return next
        }),
      ],
    ]
  function moveNode(next: RayDiagramMark, id: string, u: number, v: number, lock = false) {
    const i = m.nodes.findIndex((n) => n.id === id),
      n = next.nodes[i],
      { p } = positions[i]
    if ('on' in n) {
      const s = surface(n.on)
      const at = surfaceProjection(s, shift(p, u, v))
      n.at = s.kind === 'line' ? Math.round(at * 1e6) / 1e6 : arcPosition(dragAngle(at, lock), s.start, s.sweep)
    } else Object.assign(n, shift(p, u, v))
  }
  function moveAnchor(next: RayDiagramMark, a: RayAnchor, u: number, v: number) {
    if (typeof a === 'string') moveNode(next, a, u, v)
    else Object.assign(a, shift(a, u, v))
  }
  function path(
    p: DiagramPoint,
    d: string,
    style: Extract<RayShape, { kind: 'opticalPath' }>['style'],
    focus: string,
    label: string,
    drag: Drag,
    conditional = false,
  ) {
    outlines.push({
      ...p,
      label,
      focus,
      showFor: conditional ? [focus] : undefined,
      cursor: 'move',
      drag,
      visual: { kind: 'opticalPath', d, style, ...p },
    })
  }
  for (const [i, { area, center, d }] of media.entries()) {
    const focus = 'media:' + area.id
    path(
      center,
      d,
      'medium',
      focus,
      '매질 ' + area.id,
      move((next, u, v) => {
        const a = next.media![i]
        if ('polygon' in a) for (const t of new Set(a.polygon)) moveAnchor(next, t, u, v)
        else {
          const edge = next.boundaries!.find((e) => e.id === a.rim)!
          if (edge.kind === 'arc') moveAnchor(next, edge.center, u, v)
        }
      }),
      true,
    )
    if ('polygon' in area)
      area.polygon.forEach((p, j) => {
        if (typeof p === 'string') return
        markers.push({
          ...p,
          cursor: 'move',
          label: area.id + ' 꼭짓점 ' + (j + 1),
          focus,
          showFor: [focus],
          visual: { kind: 'opticalPoint' },
          drag: (u, v) => [[[...base, 'media', i, 'polygon', j], shift(p, u, v)]],
        })
      })
    if (area.label)
      labels.push(offsetGrip(area.label, center, fs, [...base, 'media', i, 'label'], focus, area.id + ' 이름'))
  }
  for (const [i, { edge, s, d, mid }] of boundaries.entries()) {
    const focus = 'boundaries:' + edge.id,
      p = [...base, 'boundaries', i]
    path(
      mid,
      d,
      'boundary',
      focus,
      '경계면 ' + edge.id,
      move((next, u, v) => {
        const e = next.boundaries![i]
        if (e.kind === 'line') {
          moveAnchor(next, e.from, u, v)
          moveAnchor(next, e.to, u, v)
        } else moveAnchor(next, e.center, u, v)
      }),
      edge.hidden,
    )
    if (s.kind === 'arc') {
      const angle = s.start + s.sweep * (s.sweep === 360 ? 0.125 : 0.5)
      markers.push({
        ...surfacePoint(s, angle),
        cursor: 'nesw-resize',
        focus,
        label: edge.id + ' 곡률 반지름',
        showFor: edge.hidden ? [focus] : undefined,
        visual: { kind: 'radius', angle: -angle, radius: s.radius },
        drag: (u, v) => [[[...p, 'radius'], Math.max(1, round(s.radius + along(angle, u, v)))]],
      })
    } else if (edge.kind === 'line') {
      for (const k of ['from', 'to'] as const) {
        const a = edge[k]
        if (typeof a === 'string') continue
        markers.push({
          ...a,
          focus,
          cursor: 'move',
          label: edge.id + (k === 'from' ? ' 시작점' : ' 끝점'),
          showFor: [focus],
          visual: { kind: 'opticalPoint' },
          drag: move((next, u, v) => {
            const e = next.boundaries![i]
            if (e.kind === 'line') e[k] = shift(a, u, v)
          }),
        })
      }
    }
  }
  for (const [i, { guide, a, b }] of guides.entries()) {
    const focus = 'guides:' + i
    const vertical = guide.axis === 'y',
      baseLine = guide.baseline ?? (vertical ? Math.min(a.x, b.x) - fs * 2 : Math.max(a.y, b.y) + fs * 2)
    if (guide.kind === 'dimension') {
      const mid = between(a, b)
      markers.push({
        x: vertical ? baseLine : mid.x,
        y: vertical ? mid.y : baseLine,
        cursor: vertical ? 'ew-resize' : 'ns-resize',
        label: '거리선 ' + (i + 1),
        focus,
        visual: {
          kind: 'transfer',
          length: vertical ? Math.abs(a.y - b.y) : Math.abs(a.x - b.x),
          angle: vertical ? 90 : 0,
        },
        drag: (u, v) => [[[...base, 'guides', i, 'baseline'], round(baseLine + (vertical ? u : v))]],
      })
    } else {
      for (const k of ['from', 'to'] as const) {
        const ref = guide[k]
        if (typeof ref === 'string') continue
        const angle = 'node' in ref ? layout.heading(ref.node, ref.direction) : 0
        markers.push({
          ...(k === 'from' ? a : b),
          cursor: 'move',
          label: '보조선 ' + (i + 1) + (k === 'from' ? ' 시작점' : ' 끝점'),
          focus,
          showFor: [focus],
          visual: { kind: 'opticalPoint' },
          drag: (u, v) => [
            [
              [...base, 'guides', i, k],
              'node' in ref ? { ...ref, distance: round(ref.distance + along(angle, u, v)) } : shift(ref, u, v),
            ],
          ],
        })
      }
    }
  }
  for (const [i, { ray, d, legs }] of rays.entries()) {
    const focus = 'rays:' + ray.id,
      p = [...base, 'rays', i]
    path(
      legs[0].mid,
      d,
      'ray',
      focus,
      '광선 ' + ray.id,
      move((next, u, v) => {
        for (const id of new Set(ray.via)) moveNode(next, id, u, v)
      }),
    )
    for (const [j, { at, length, angle, tip }] of legs.entries()) {
      const size = ray.headSize ?? fs * 0.5
      const inset = Math.min(length * at * 0.65, size * 0.48)
      const set = (delta: number) => {
        const values = rayHeads(ray)
        values[j] = Math.min(1, Math.max(0.01, round(at + delta / Math.max(0.01, length))))
        return [[[...p, 'heads'], values]] satisfies ReturnType<Drag>
      }
      heads.push({
        ...offsetPoint(tip, angle, -inset),
        cursor: 'grab',
        focus,
        label: ray.id + ' 화살촉 ' + (j + 1),
        showFor: at > 0 ? undefined : [],
        visual: { kind: 'rayHead', angle: -angle, at, inset, size },
        click: () => [[p, reverseRay(ray)]],
        drag: (u, v) => set(along(angle, u, v)),
        nudge: (u, v) => set(u - v),
      })
    }
    if (ray.emitter) {
      const { length, width } = ray.emitter,
        { a, angle } = legs[0]
      markers.push({
        ...offsetPoint(a, angle, -length),
        cursor: 'move',
        focus,
        showFor: [focus],
        label: ray.id + ' 광원 길이',
        visual: { kind: 'emitter', angle: -angle, width, length },
        drag: (u, v) => [[[...p, 'emitter', 'length'], Math.max(1, round(length - along(angle, u, v)))]],
      })
    }
  }
  for (const [i, { item, angle, mid, path: d, sweep, label, size }] of angles.entries()) {
    const focus = 'angles:' + i,
      p = [...base, 'angles', i]
    const set = (v: number) =>
      [[[...p, 'radius'], Math.max(0.5, round(item.radius + v))]] satisfies ReturnType<Drag>
    markers.push({
      ...mid,
      cursor: 'grab',
      focus,
      label: '각도 표시 ' + (i + 1),
      showFor: item.square ? [focus] : undefined,
      visual: { kind: 'angleArc', d, ...mid, radius: item.radius, angle: -angle, sweep },
      drag: (u, v) => set(along(angle, u, v)),
      nudge: (u, v) => set(u - v),
    })
    if (item.label) {
      const dx = item.dx ?? 0,
        dy = item.dy ?? 0
      const text = item.label === 'auto' ? Math.abs(sweep).toFixed(1) + '°' : item.label
      labels.push(
        offsetGrip({ text, dx, dy }, { x: label.x - dx, y: label.y - dy }, size, p, focus, '각도 표기 ' + (i + 1)),
      )
    }
  }
  for (const [i, { node: n, p, normal, angle }] of positions.entries()) {
    const focus = 'nodes:' + n.id,
      baseP = [...base, 'nodes', i]
    const d = 'on' in n ? surface(n.on) : undefined
    const drag = move((next, u, v, lock) => moveNode(next, n.id, u, v, lock))
    const at = 'on' in n ? n.at : undefined
    const tangent = d?.kind === 'arc' ? 90 - at! : d?.kind === 'line' ? -directionOf(d.a, d.b) : undefined
    points.push({
      ...p,
      focus,
      cursor: 'move',
      label: ('on' in n ? '경계점 ' : '광학점 ') + n.id,
      drag,
      visual: {
        kind: 'opticalPoint',
        surface: 'on' in n ? n.on : undefined,
        angle: tangent,
        at,
        circular: d?.kind === 'arc',
        dot: n.dot,
      },
      nudge: d
        ? (u, v) => {
            const delta = u - v
            const t =
              d.kind === 'arc'
                ? arcPosition(at! + delta, d.start, d.sweep)
                : Math.max(0, Math.min(1, at! + delta / Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y)))
            const pos = surfacePoint(d, t)
            return drag(pos.x - p.x, pos.y - p.y)
          }
        : undefined,
    })
    if (n.normal && normal) {
      for (const k of ['forward', 'backward'] as const) {
        const pos = k === 'forward' ? normal.a : normal.b,
          length = n.normal[k] ?? fs * 1.4
        const a = angle + (k === 'forward' ? 0 : 180)
        const apply = (amount: number) =>
          [[[...baseP, 'normal', k], Math.max(0, round(length + amount))]] satisfies ReturnType<Drag>
        markers.push({
          ...pos,
          focus,
          showFor: length ? [focus] : [],
          label: n.id + (k === 'forward' ? ' 법선 앞쪽' : ' 법선 뒤쪽'),
          cursor: 'grab',
          visual: { kind: 'normalEnd', angle: -a, length },
          drag: (u, v) => apply(along(a, u, v)),
          nudge: (u, v) => apply(u - v),
        })
      }
    }
    if (n.label)
      labels.push(offsetGrip(n.label, p, fs, [...baseP, 'label'], focus, n.id + ' 지점 표기', 0, -fs * 0.68))
  }
  for (const [i, shape] of layout.objects.entries()) {
    const { prop: o, pivot, angle, outline } = shape
    const focus = 'objects:' + o.id,
      p = [...base, 'objects', i],
      showFor = [focus]
    if (shape.kind === 'eye') {
      const q = shape.pos
      path(
        pivot,
        outline,
        'medium',
        focus,
        '관찰자 ' + o.id,
        move((next, u, v) => moveAnchor(next, next.objects![i].at, u, v)),
      )
      const size = shape.prop.size
      markers.push({
        ...q(-20, 0),
        focus,
        showFor,
        label: o.id + ' 눈 크기',
        cursor: 'ew-resize',
        visual: { kind: 'deviceEdge', angle: -angle, value: size },
        drag: (u, v) => [[[...p, 'size'], Math.max(0.1, round(size - along(angle, u, v) * 1.8))]],
      })
      const tip = q(14, 0)
      markers.push({
        ...tip,
        focus,
        showFor,
        label: o.id + ' 눈 회전',
        cursor: 'grab',
        visual: { kind: 'rotate', angle: -angle, value: angle },
        drag: (x, y, lock) => [[[...p, 'angle'], dragAngle(directionOf(pivot, shift(tip, x, y)), lock)]],
      })
      continue
    }
    const { prop, shaft, extension } = shape
    path(
      shaft(0.5, 0.5),
      outline,
      'medium',
      focus,
      '굴절 물체 ' + prop.id,
      move((next, u, v) => {
        const obj = next.objects![i]
        if (obj.kind !== 'eye') for (const a of new Set([obj.at, obj.image, obj.end])) moveAnchor(next, a, u, v)
      }),
    )
    for (const key of ['at', 'image', 'end'] as const) {
      const ref = prop[key]
      if (typeof ref === 'string') continue
      markers.push({
        ...ref,
        focus,
        showFor,
        label: prop.id + { at: ' 경계점', image: ' 겉보기 끝', end: ' 위쪽 끝' }[key],
        cursor: 'move',
        visual: { kind: 'opticalPoint' },
        drag: (u, v, lock) => {
          const q = shift(ref, u, v)
          return [
            [
              [...p, key],
              lock && key !== 'at'
                ? offsetPoint(
                    pivot,
                    dragAngle(directionOf(pivot, q), true),
                    Math.hypot(q.x - pivot.x, q.y - pivot.y),
                  )
                : q,
            ],
          ]
        },
      })
    }
    const width = prop.width
    markers.push({
      ...shaft(0.5, 1),
      focus,
      showFor,
      label: o.id + ' 두께',
      cursor: 'nesw-resize',
      visual: { kind: 'deviceEdge', angle: 90 - angle, value: width },
      drag: (u, v) => [[[...p, 'width'], Math.max(0.1, round(width + 2 * along(angle - 90, u, v)))]],
    })
    if (extension)
      markers.push({
        ...extension.q,
        focus,
        label: o.id + ' 연장선 끝',
        cursor: 'grab',
        visual: { kind: 'normalEnd', angle: 180 - angle, length: prop.extension! },
        drag: (u, v) => [[[...p, 'extension'], Math.max(0.1, round(prop.extension! - along(angle, u, v)))]],
      })
  }
  return [...outlines, ...markers, ...heads, ...points, ...labels]
}
