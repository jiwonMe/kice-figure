import { t as tr } from '../../src/i18n/index'
import { latticeLayout, latticeProject } from '../../src/chemistry/lattice-geometry'
import { canLink, linkAtoms } from '../../src/chemistry/lattice-edit'
import { degrees, rad } from '../../src/earth/orbit-geometry'
import { distance } from '../../src/graphics/routed-path'
import type { LatticeNetworkMark } from '../../src/chemistry/lattice-types'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag, LinkDrop } from '../canvas/gizmo'

function circle(p: Point, r: number) {
  return 'M' + [p.x - r, p.y] + 'a' + [r, r, 0, 1, 0, 2 * r, 0] + 'a' + [r, r, 0, 1, 0, -2 * r, 0]
}
export function latticeHandles(m: LatticeNetworkMark, base: Path) {
  const { layers, box, sheet, fs, k, sw, caption } = latticeLayout(m)
  const bonds: Handle[] = [],
    balls: Handle[] = [],
    detail: Handle[] = [],
    controls: Handle[] = []
  const move =
    (indices: number[]): Drag =>
    (x, y) => {
      const d = latticeProject(m, { x, y }, true)
      return indices.flatMap((i) =>
        (['x', 'y'] as const).map(
          (key) => [[...base, 'nodes', i, key], round(m.nodes[i][key] + d[key])] as [Path, number],
        ),
      )
    }
  for (const { sites, bonds: links, index } of layers) {
    for (const { i, e, a, b, angle, length, mid } of links) {
      const focus = 'bonds:' + i + ':' + index,
        title = e.from + ' – ' + e.to
      const w = e.strokeWidth ?? sw,
        gx = -Math.sin(angle * rad),
        gy = Math.cos(angle * rad)
      bonds.push({
        ...mid,
        focus,
        label: tr('{0} 결합', title),
        cursor: 'move',
        drag: move([a.i, b.i]),
        visual: { kind: 'latticeBond', length, angle },
      })
      detail.push({
        x: mid.x + (gx * w * k) / 2,
        y: mid.y + (gy * w * k) / 2,
        focus,
        showFor: [focus],
        cursor: 'ns-resize',
        label: tr('{0} 굵기', title),
        visual: { kind: 'latticeWidth', angle, length, width: w * k },
        drag: (u, v) => [
          [[...base, 'bonds', i, 'strokeWidth'], Math.max(0.1, round(w + (2 * (u * gx + v * gy)) / k))],
        ],
      })
    }
    for (const q of sites) {
      const { x, y, i, node, style, r } = q
      const focus = 'nodes:' + i + ':' + index,
        showFor = [focus],
        title = (m.layers ? tr('{0}층 ', index + 1) : '') + node.id
      const neighbours = links
        .flatMap(({ a, b }) => (a === q ? [b] : b === q ? [a] : []))
        .map((v) => ({ x: v.x - x, y: v.y - y }))
      balls.push({
        x,
        y,
        cursor: 'move',
        label: tr('{0} 입자', title),
        focus,
        drag: move([i]),
        visual: { kind: 'latticeSite', r, x: node.x, y: node.y, neighbours },
      })
      const linkDrop: LinkDrop = (dx, dy, z) => {
        const point = { x: x + dx, y: y + dy }
        const target = sites
          .filter((v) => distance(v, point) * z <= Math.max(11, v.r * z + 4) && canLink(m, i, v.i))
          .sort((a, b) => distance(a, point) - distance(b, point))[0]
        const to = target ? { x: target.x, y: target.y } : point
        const origin = { x, y }
        const preview = {
          origin,
          to,
          bond: true,
          angle: 0,
          d: 'M' + [x, y] + 'L' + [to.x, to.y],
          outline: target ? circle(target, target.r) : undefined,
          text: target ? node.id + ' – ' + target.node.id : tr('같은 층의 다른 입자에 연결'),
        }
        const result = target && linkAtoms(m, i, target.i)
        return { preview, apply: result ? { mark: result.next, part: result.key + ':' + index } : undefined }
      }
      detail.push({
        x,
        y,
        focus,
        showFor,
        label: tr('{0} 결합 추가', title),
        cursor: 'crosshair',
        visual: { kind: 'flowPort', angle: 0, radius: r },
        drag: () => [],
        linkDrop,
      })
      const p = [...base, 'styles', m.styles.indexOf(style), 'radius']
      detail.push({
        x,
        y: y - r,
        focus,
        showFor,
        label: tr('{0} 반지름', title),
        cursor: 'ns-resize',
        visual: { kind: 'cellRadius', angle: -90, r },
        drag: (_, v) => [[p, Math.max(0.1, round(style.radius - v / k))]],
      })
      if (node.label)
        detail.push(
          offsetGrip(node.label, q, fs, [...base, 'nodes', i, 'label'], focus, tr('{0} 표기', title), 0, -r - fs * 0.75),
        )
    }
  }
  const focus = 'diagram',
    showFor = ['', focus, 'layers']
  const length = Math.max(0.01, Math.hypot(box.right, box.top)),
    angle = Math.atan2(box.top, box.right)
  controls.push({
    x: box.right,
    y: box.top,
    focus,
    showFor,
    label: tr('결합망 크기'),
    cursor: 'nesw-resize',
    visual: { kind: 'latticeScale', angle: angle / rad, length, value: k },
    drag: (u, v) => [
      [
        [...base, 'scale'],
        Math.max(0.01, +((1 + (u * Math.cos(angle) + v * Math.sin(angle)) / length) * k).toFixed(4)),
      ],
    ],
  })
  const rotation = m.rotation ?? 0
  const reach = Math.max(10, ...layers.flatMap((t) => t.sites.map((q) => Math.hypot(q.x, q.y) + q.r)))
  const origin = { x: Math.sin(rotation * rad) * reach, y: -Math.cos(rotation * rad) * reach }
  const setRotation = (v: number): ReturnType<Drag> => [[[...base, 'rotation'], round(degrees(v))]]
  controls.push({
    ...origin,
    focus,
    showFor,
    label: tr('결합망 회전'),
    cursor: 'grab',
    visual: { kind: 'rotate', angle: rotation - 90, value: rotation },
    drag: (u, v, shift) => {
      const a = Math.atan2(origin.x + u, -origin.y - v) / rad
      return setRotation(shift ? Math.round(a / 15) * 15 : a)
    },
    nudge: (u, v) => setRotation(rotation + u - v),
  })
  if (m.layers) {
    const l = m.layers,
      d = latticeProject(m, l),
      st = latticeProject(m, l.stagger ?? { x: 0, y: 0 })
    const step =
      (p: Path, a: Point): Drag =>
      (u, v, shift) => {
        const q = latticeProject(m, { x: u, y: v }, true)
        if (shift) q[Math.abs(q.x) > Math.abs(q.y) ? 'y' : 'x'] = 0
        return [[p, { ...a, x: round(a.x + q.x), y: round(a.y + q.y) }]]
      }
    const count = l.count
    controls.push({
      x: sheet.right + d.x,
      y: sheet.mid.y + d.y,
      focus: 'layers',
      showFor,
      label: tr('층간 거리'),
      cursor: 'move',
      visual: { kind: 'latticeLayer', dx: d.x, dy: d.y, length: Math.hypot(d.x, d.y), count },
      drag: step([...base, 'layers'], l),
    })
    if (count > 1)
      controls.push({
        x: sheet.left + d.x + st.x,
        y: sheet.mid.y + d.y + st.y,
        focus: 'layers',
        showFor,
        label: tr('짝수 층 어긋남'),
        cursor: 'move',
        visual: { kind: 'latticeLayer', dx: st.x, dy: st.y, length: Math.hypot(st.x, st.y), count, stagger: true },
        drag: step([...base, 'layers', 'stagger'], l.stagger ?? { x: 0, y: 0 }),
      })
  }
  if (m.caption)
    controls.push({
      ...offsetGrip(m.caption, caption, fs, [...base, 'caption'], 'diagram', tr('결합망 제목'), 0, fs * 0.86),
      showFor: undefined,
    })
  return [...bonds, ...balls, ...controls, ...detail]
}
