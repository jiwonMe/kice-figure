import { t as tr } from '../../src/i18n/index'
import { extendFlow, type NodeShape } from '../../src/diagrams/flow-compose'
import { degrees } from '../../src/earth/orbit-geometry'
import {
  circularLink,
  flowLayout,
  flowFrame,
  flowRoute,
  flowSides,
  sideAxis,
  sideSign,
  type FlowFrame,
} from '../../src/diagrams/flow-geometry'
import { appendFlowLink, flowBend, flowTarget, reconnectFlow } from '../../src/diagrams/flow-edit'
import type { FlowDiagramMark, FlowLink, FlowSide } from '../../src/diagrams/flow-types'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import { projectRoute } from '../../src/graphics/routed-path'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Drag, Handle, LinkDrop } from '../canvas/gizmo'

const sideNames = { left: tr('왼쪽'), right: tr('오른쪽'), top: tr('위쪽'), bottom: tr('아래쪽') }
const angle = (side: FlowSide) => ({ right: 0, bottom: 90, left: 180, top: 270 })[side]
const name = (q: FlowFrame) => q.n.label?.text.replaceAll('\n', ' ') || q.n.id

export function flowHandles(m: FlowDiagramMark, base: Path) {
  const { frames, edges, containers, leaves, fs, headSize } = flowLayout(m)
  const shapes: Handle[] = [],
    lines: Handle[] = [],
    notes: Handle[] = [],
    pins: Handle[] = [],
    ports: Handle[] = []
  function drop(
    origin: Point,
    fixed: FlowFrame,
    source: FlowSide | { index: number; end: 'from' | 'to' },
  ): LinkDrop {
    return (dx, dy, z, shift, tap) => {
      const p = { x: origin.x + dx, y: origin.y + dy }
      const target = tap ? undefined : flowTarget(frames, p, fixed.n.id, z)
      const other = target?.frame ?? flowFrame({ id: '', x: p.x, y: p.y, width: 0.01, height: 0.01 })
      const create = typeof source === 'string',
        reverse = !create && source.end === 'from'
      let next: FlowDiagramMark, key: string, e: FlowLink
      if (create) {
        const result = appendFlowLink(m, fixed.n.id, other.n.id, source, target?.side, shift)
        next = result.next
        key = result.key
        e = next.links!.at(-1)!
      } else {
        const { index, end } = source
        next = reconnectFlow(m, index, end, other.n.id, target?.side)
        key = 'links:' + m.links![index].id
        e = { ...next.links![index] }
        if (!target) {
          if (circularLink(e.route)) e.route = 'straight'
          delete e[reverse ? 'exit' : 'entry']
          delete e[reverse ? 'startGap' : 'endGap']
        }
      }
      const route = flowRoute(e, reverse ? other : fixed, reverse ? fixed : other, headSize)
      const to = reverse ? route.a : route.b
      const angle = reverse ? -directionOf(route.at(0.05), to) : -directionOf(route.at(0.95), to)
      const offer =
        create && !target && (tap || !fixed.contains(p))
          ? (shape: NodeShape) => extendFlow(m, fixed.n.id, source, shape, tap ? undefined : p, shift)
          : undefined
      const preview = {
        origin,
        d: route.d,
        to,
        angle,
        outline: target?.frame.d,
        text: target
          ? name(route.from) + ' → ' + name(route.to)
          : offer
            ? tr('놓아서 새 도형 선택')
            : tr('다른 도형에 놓아 연결'),
      }
      return { preview, offer, apply: target ? { part: key, mark: next } : undefined }
    }
  }
  const ring = m.ring
  if (ring) {
    const focus = 'ring',
      r = ring.radius,
      p = [...base, 'ring']
    const move: Drag = (x, y) => [
      [[...p, 'x'], round(ring.x + x)],
      [[...p, 'y'], round(ring.y + y)],
    ]
    const rotate = ring.rotation ?? 0,
      pt = offsetPoint(ring, rotate, r)
    shapes.push({
      x: ring.x,
      y: ring.y,
      focus,
      label: tr('순환 경로 중심'),
      cursor: 'move',
      visual: { kind: 'curveCenter' },
      drag: move,
    })
    shapes.push({
      x: ring.x,
      y: ring.y,
      focus,
      showFor: [focus],
      label: tr('순환 경로 이동'),
      cursor: 'move',
      visual: { kind: 'orbit', rx: r, ry: r, rotation: 0 },
      drag: move,
    })
    pins.push({
      x: ring.x + r,
      y: ring.y,
      focus,
      showFor: [focus],
      label: tr('순환 경로 반지름'),
      cursor: 'ew-resize',
      visual: { kind: 'semiaxis', axis: 'x', angle: 0, length: r },
      drag: (x) => [[[...p, 'radius'], Math.max(1, round(r + x))]],
    })
    pins.push({
      ...pt,
      focus,
      showFor: [focus],
      label: tr('순환 경로 회전'),
      cursor: 'grab',
      visual: { kind: 'rotate', angle: -rotate, value: rotate },
      drag: (x, y, lock) => {
        const a = directionOf(ring, { x: pt.x + x, y: pt.y + y })
        return [[[...p, 'rotation'], round(degrees(lock ? Math.round(a / 15) * 15 : a))]]
      },
      nudge: (x, y) => [[[...p, 'rotation'], round(degrees(rotate + x - y))]],
    })
  }
  for (const q of [...containers, ...leaves]) {
    const { n, x, y, w, h, port } = q,
      i = frames.indexOf(q),
      p = [...base, 'nodes', i],
      focus = 'nodes:' + n.id
    const showFor = [focus],
      container = containers.includes(q) && frames.some((t) => t.n.parent === n.id && q.contains(t))
    const title = name(q)
    const polar = q.polar
    const setAngle = (v: number): ReturnType<Drag> => [[[...p, 'angle'], round(degrees(v))]]
    const drag: Drag = polar
      ? (u, v, lock) => {
          const a = directionOf(polar.ring, { x: polar.x + u, y: polar.y + v }) - (polar.ring.rotation ?? 0)
          return setAngle(lock ? Math.round(a / 15) * 15 : a)
        }
      : (u, v) => [
          [[...p, 'x'], round(n.x + u)],
          [[...p, 'y'], round(n.y + v)],
        ]
    shapes.push({
      x,
      y,
      label: tr('{0} 도형 이동', n.id),
      cursor: 'move',
      focus,
      drag,
      nudge: polar ? (u, v) => setAngle(n.angle! + u - v) : undefined,
      visual: {
        kind: 'flowNode',
        angle: n.angle,
        center: polar?.ring,
        d: q.d,
        x,
        y,
        parent: n.parent,
        container,
        label: title,
        width: n.width,
        height: n.height,
      },
    })
    if (n.caption)
      notes.push(offsetGrip(n.caption, q, fs, [...p, 'caption'], focus, tr('{0} 바깥 표기', n.id), 0, h + fs * 0.76))
    for (const side of flowSides) {
      const pt = port(side),
        s = sideSign(side),
        horizontal = sideAxis(side) === 'x'
      const k = horizontal ? 'width' : 'height',
        other = horizontal ? 'height' : 'width'
      const waveBottom = q.paper && side === 'bottom'
      const span =
        q.paper && horizontal
          ? n.height - 2 * q.paper.amplitude
          : waveBottom || q.shape === 'diamond' || q.shape === 'ellipse'
            ? 0
            : n[other] - 2 * q.r
      const id = n.id + ' ' + sideNames[side]
      pins.push({
        ...pt,
        focus,
        showFor,
        label: tr('{0} 크기', id),
        cursor: horizontal ? 'ew-resize' : 'ns-resize',
        visual: { kind: 'flowEdge', value: n[k], angle: angle(side), span },
        drag: (dx, dy, uniform) => {
          const value = Math.max(
            0.5,
            round(n[k] + s * 2 * (horizontal ? dx : waveBottom ? dy / (1 - 2 * (n.waveDepth ?? 0.145)) : dy)),
          )
          if (uniform)
            return [
              [[...p, k], value],
              [[...p, other], Math.max(0.5, round((n[other] * value) / n[k]))],
            ]
          return [[[...p, k], value]]
        },
      })
      if (!q.cell)
        ports.push({
          ...pt,
          focus,
          showFor,
          label: tr('{0} 연결점', id),
          cursor: 'crosshair',
          drag: () => [],
          linkDrop: drop(pt, q, side),
          visual: { kind: 'flowPort', angle: angle(side) },
        })
    }
    if (q.paper) {
      const depth = n.waveDepth ?? 0.145
      pins.push({
        ...q.paper.crest,
        focus,
        showFor,
        label: tr('{0} 물결 깊이', n.id),
        cursor: 'ns-resize',
        visual: { kind: 'flowWave', depth },
        drag: (_, dy, lock) => {
          const value = depth - dy / (2 * n.height)
          return [
            [[...p, 'waveDepth'], Math.max(0, Math.min(0.4, lock ? Math.round(value * 20) / 20 : round(value)))],
          ]
        },
      })
    }
    if (q.cell) {
      const { root, tip } = q.cell
      pins.push({
        ...tip,
        focus,
        showFor,
        label: tr('{0} 꼬리 끝', n.id),
        cursor: 'move',
        visual: { kind: 'curveTangent', dx: tip.x - root.x, dy: tip.y - root.y, angle: 0 },
        drag: (u, v) => [[[...p, 'tail'], { x: round(tip.x - x + u), y: round(tip.y - y + v) }]],
      })
    }
    if (q.shape === 'box') {
      const radius = q.r,
        inset = Math.min(Math.max(radius, fs * 0.39), Math.min(w, h) * 0.84)
      pins.push({
        x: x - w + inset,
        y: y - h + inset,
        focus,
        showFor,
        label: tr('{0} 모서리 반지름', n.id),
        cursor: 'nwse-resize',
        visual: { kind: 'boxRound', radius, max: Math.min(w, h) },
        drag: (dx, dy) => [[[...p, 'corner'], Math.max(0, Math.min(w, h, round(radius + (dx + dy) / 2)))]],
      })
    }
  }
  for (const [i, q] of edges.entries()) {
    const { edge: e, mid, route, a, b, normal, handle, bend } = q,
      p = [...base, 'links', i],
      focus = 'links:' + e.id,
      showFor = [focus]
    for (const [j, { path: r, spec: s }] of q.branches.entries()) {
      const target = 'branch:' + i + ':' + j,
        bp = [...p, 'branches', j],
        id = tr('{0} 가지 {1}', e.id, (j + 1))
      const show = [target],
        move: Drag = (x, y, lock) => {
          const at = projectRoute(q, { x: r.a.x + x, y: r.a.y + y })
          return [[[...bp, 'at'], lock ? Math.round(at * 4) / 4 : at]]
        }
      const drag: Drag = (x, y) => [[[...bp, 'bend'], round(r.bend + flowBend(r.from, r.to, x, y))]]
      lines.push({
        ...r.mid,
        label: id,
        focus: target,
        cursor: 'move',
        drag,
        visual: { kind: 'flowLine', d: r.d, x: r.mid.x, y: r.mid.y, length: r.length },
      })
      const angle = -directionOf(q.at(s.at - 0.01), q.at(s.at + 0.01))
      pins.push({
        ...r.a,
        focus: target,
        label: tr('{0} 분기점', id),
        showFor: [focus, target],
        cursor: 'grab',
        drag: move,
        visual: { kind: 'flowJunction', angle, value: s.at },
      })
      pins.push({
        ...r.handle,
        focus: target,
        showFor: show,
        label: tr('{0} 굽힘', id),
        cursor: 'move',
        drag,
        visual: { kind: 'flowBend', angle: -directionOf(r.a, r.b) + 90, corner: false, value: r.bend },
      })
      if (!s.target)
        pins.push({
          ...r.b,
          focus: target,
          showFor: show,
          label: tr('{0} 끝점', id),
          cursor: 'move',
          visual: {
            kind: 'flowDock',
            start: s.direction === 'in',
            angle: -directionOf(r.at(0.96), r.b),
            name: id,
          },
          drag: (x, y) => [
            [[...bp, 'dx'], round((s.dx ?? fs) + x)],
            [[...bp, 'dy'], round((s.dy ?? -fs) + y)],
          ],
        })
      if (s.label)
        notes.push({
          ...offsetGrip(s.label, r.anchor(s.label), fs, [...bp, 'label'], target, tr('{0} 표기', id), 0, -fs * 0.72),
          showFor: undefined,
        })
    }
    const title = e.from + ' → ' + e.to,
      arc = route === 'arc' || route === 'straight' || route === 'wave',
      corner = route === 'xFirst' || route === 'yFirst'
    const pin = corner ? (q.joints[0] ?? mid) : handle
    const curve: Drag = (x, y, snap) => {
      const snapValue = (v: number) => (snap ? Math.round(v / 5) * 5 : round(v))
      if (corner) {
        const viaX = Math.abs(x) >= Math.abs(y)
        const k = viaX ? 'x' : 'y',
          offset = pin[k] + (viaX ? x : y) - (q.raw.point(0)[k] + q.raw.point(q.raw.length)[k]) / 2
        return [
          [[...p, 'route'], viaX ? 'viaX' : 'viaY'],
          [[...p, 'bend'], snapValue(offset)],
        ]
      }
      const value = snapValue(
        arc
          ? bend + flowBend(q.raw.point(0), q.raw.point(q.raw.length), x, y)
          : bend + normal.x * x + normal.y * y,
      )
      return [
        [[...p, 'route'], route === 'wave' ? route : arc ? (Math.abs(value) < 0.05 ? 'straight' : 'arc') : route],
        [[...p, 'bend'], value],
      ]
    }
    const pair = q.pair
    const movePair: Drag = (x, y, lock) => {
      const offset = (e.pairOffset ?? 0) + normal.x * x + normal.y * y
      return [[[...p, 'pairOffset'], lock ? Math.round(offset / 5) * 5 : round(offset)]]
    }
    const spacing =
      (sign: number): Drag =>
      (x, y) => [
        [[...p, 'separation'], Math.max(0.1, round(pair!.separation + 2 * sign * (x * normal.x + y * normal.y)))],
      ]
    const scale = q.cycle ? (e.radiusScale ?? 1) : 1
    const radial =
      (at: Point): Drag =>
      (u, v) => [
        [
          [...base, 'ring', 'radius'],
          Math.max(
            1,
            round(
              ring!.radius +
                (Math.hypot(at.x + u - ring!.x, at.y + v - ring!.y) - Math.hypot(at.x - ring!.x, at.y - ring!.y)) /
                  scale,
            ),
          ),
        ],
      ]
    const firstX = route === 'stepX'
    const secondary: Drag = (dx, dy, lock) => {
      const t = (e.secondBend ?? 0) + (firstX ? dy : dx)
      return [[[...p, 'secondBend'], lock ? Math.round(t / 5) * 5 : round(t)]]
    }
    if (q.elbow)
      pins.push({
        ...q.elbow,
        focus,
        showFor,
        label: tr('{0} 다음 꺾임', title),
        cursor: firstX ? 'ns-resize' : 'ew-resize',
        drag: secondary,
        visual: { kind: 'flowBend', value: e.secondBend ?? 0, corner: true, angle: firstX ? 90 : 0 },
      })
    lines.push({
      ...mid,
      focus,
      label: tr('{0} 연결선', title),
      cursor: route === 'viaX' ? 'ew-resize' : route === 'viaY' ? 'ns-resize' : 'move',
      visual: {
        kind: 'flowLine',
        d: pair?.d ?? q.d,
        pair: pair?.separation,
        offset: e.pairOffset,
        x: mid.x,
        y: mid.y,
        length: q.length,
        radius: q.cycle ? ring!.radius : undefined,
      },
      grab: q.elbow
        ? (x, y) =>
            Math.hypot(mid.x + x - q.elbow!.x, mid.y + y - q.elbow!.y) <
            Math.hypot(mid.x + x - pin.x, mid.y + y - pin.y)
              ? secondary
              : curve
        : q.cycle
          ? (x, y) => radial({ x: mid.x + x, y: mid.y + y })
          : undefined,
      drag: pair ? movePair : q.cycle ? radial(mid) : curve,
    })
    for (const k of ['label', 'caption'] as const) {
      const t = e[k]
      if (!t) continue
      const { origin, dx, dy } = q.captionPosition(k, fs)
      const note = offsetGrip(
        t,
        origin,
        fs,
        [...p, k],
        focus,
        title + (k === 'label' ? tr(' 표기') : tr(' 보조 표기')),
        dx,
        dy,
      )
      // A label stays visible and editable even if its link has zero length.
      notes.push({ ...note, showFor: undefined })
    }
    if (pair) {
      pins.push({
        ...mid,
        focus,
        showFor,
        label: tr('{0} 두 선 간격', title),
        cursor: Math.abs(normal.x) > 0.7 ? 'ew-resize' : 'ns-resize',
        grab: (x, y) => spacing(x * normal.x + y * normal.y > 0 ? 1 : -1),
        drag: spacing(1),
        visual: { kind: 'flowSpacing', angle: -pair.angle, separation: pair.separation, half: pair.half },
      })
    } else if (q.cycle)
      pins.push({
        ...mid,
        focus,
        showFor,
        label: tr('{0} 반지름', title),
        cursor: 'move',
        drag: radial(mid),
        visual: { kind: 'semiaxis', length: ring!.radius * scale, angle: -directionOf(ring!, mid), axis: 'x' },
      })
    else
      pins.push({
        ...pin,
        focus,
        showFor,
        label: tr('{0} 굽힘', title),
        cursor: corner ? 'move' : Math.abs(normal.x) > 0.7 ? 'ew-resize' : 'ns-resize',
        drag: curve,
        visual: {
          kind: 'flowBend',
          value: corner ? 0 : bend,
          corner: !arc,
          angle: (Math.atan2(normal.y, normal.x) * 180) / Math.PI,
        },
      })
    for (const end of ['from', 'to'] as const) {
      const start = end === 'from',
        pt = start ? a : b,
        other = start ? q.to : q.from
      const angle = start ? -directionOf(a, q.at(0.04)) : -directionOf(q.at(0.96), b)
      pins.push({
        ...pt,
        focus,
        showFor,
        label: title + (start ? tr(' 출발점') : tr(' 도착점')),
        cursor: 'crosshair',
        drag: () => [],
        linkDrop: drop(pt, other, { index: i, end }),
        visual: { kind: 'flowDock', start, angle, name: e[end] },
      })
    }
  }
  return [...shapes, ...lines, ...notes, ...pins, ...ports]
}
