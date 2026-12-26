import { t as tr } from '../../src/i18n/index'
import { resizeOcean } from '../../src/earth/ocean-edit'
import type { OceanWaveMark, OceanAnchor } from '../../src/earth/ocean-types'
import { oceanLayout } from '../../src/earth/ocean-geometry'
import { orbitAngle, orbitPoint } from '../../src/earth/orbit-geometry'
import { curvePath } from '../../src/graphics/cubic'
import { offsetGrip } from '../properties/label-handles'
import { measurementHandles, moved } from '../properties/measurement-handles'
import { curveHandles } from '../drawing/curve-handles'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'

export function oceanHandles(m: OceanWaveMark, base: Path) {
  const { surface, particles, stations, guides, travel, fs } = oceanLayout(m)
  const { width: w, depth: d, amplitude: r, wavelength: L, crest: c } = m
  const lines: Handle[] = [],
    nodes: Handle[] = [],
    markers: Handle[] = [],
    ends: Handle[] = [],
    labels: Handle[] = [],
    heads: Handle[] = []
  const slide = (a: OceanAnchor, u: number, v: number): OceanAnchor =>
    typeof a === 'object' && 'at' in a ? { ...a, at: round(a.at + u), dy: round((a.dy ?? 0) + v) } : a
  const measures = measurementHandles(base, fs, guides, [], slide)
  const move: Drag = (u, v) => [
    [[...base, 'x'], round(m.x + u)],
    [[...base, 'y'], round(m.y + v)],
  ]
  for (const field of ['bottom', 'profile'] as const) {
    const knots = m[field]
    if (!knots) continue
    const bed = field === 'bottom'
    const {
      trace,
      knots: points,
      tangents,
    } = curveHandles(knots, [...base, field], field, bed ? tr('해저면') : tr('해수면'), {
      parent: bed ? 'bottom' : 'surface',
      ordered: true,
      lockedEnds: !bed,
      always: false,
      drag: (_, v) => [[[...base, field], knots.map((p) => ({ ...p, y: round(p.y + v) }))]],
    })
    lines.push({ ...trace, cursor: 'ns-resize' })
    nodes.push(...points)
    ends.push(...tangents)
  }
  if (!m.profile) {
    const q = surface.position(surface.inverse(surface.stop / 2))
    lines.push({
      ...q,
      focus: 'surface',
      label: tr('수면 위상 이동'),
      cursor: 'ew-resize',
      visual: { kind: 'curveTrace', d: curvePath(surface.knots), ...q },
      drag: (u, _, lock) => [[[...base, 'crest'], round(c + (lock ? (Math.round((u / L) * 4) * L) / 4 : u))]],
    })
    // Pick a crest away from an existing particle, leaving its dot available for phase dragging.
    let peak: { x: number; y: number } | undefined,
      score = -Infinity
    const first = Math.ceil((-2 * c) / L) / 2
    for (let j = 0; j <= Math.ceil((2 * surface.stop) / L); j++) {
      const t = first + j / 2
      if (t > (surface.stop - c) / L) break
      const p = surface.position(t)
      const gap = Math.min(p.x, surface.stop - p.x, ...particles.map((v) => Math.hypot(v.p.x - p.x, v.p.y - p.y)))
      const rank = gap + (p.y < 0 ? fs : 0)
      if (rank > score) {
        peak = p
        score = rank
      }
    }
    const a = peak ?? { x: w / 2, y: -r },
      sign = Math.sign(a.y) || -1
    markers.push({
      ...a,
      focus: 'surface',
      label: tr('해파 진폭'),
      cursor: 'ns-resize',
      visual: { kind: 'waveHeight', height: r, sign },
      drag: (_, v) => [[[...base, 'amplitude'], Math.max(0.1, round(r + sign * v))]],
    })
    const n = c + L <= w ? 1 : c - L >= 0 ? -1 : 1
    const grip = c + n * L
    markers.push({
      x: grip,
      y: r + fs * 0.84,
      focus: 'surface',
      label: tr('해파 파장'),
      cursor: 'ew-resize',
      showFor: ['', 'surface'],
      visual: { kind: 'wavePeriod', length: L, sign: n },
      drag: (u) => [
        [
          [...base, 'wavelength'],
          Math.max(0.1, w / 256, Math.abs(m.drift ?? 0) * 2 * Math.PI + 0.001, round(L + n * u)),
        ],
      ],
    })
  }
  lines.push({
    x: w / 2,
    y: d,
    focus: 'depth',
    label: tr('수심'),
    cursor: 'ns-resize',
    visual: { kind: 'track', length: w },
    drag: (_, v) => [[base, resizeOcean(m, w, Math.max(1, round(d + v)))]],
  })
  ends.push({
    x: w,
    y: d,
    focus: 'depth',
    label: tr('단면 크기'),
    cursor: 'nwse-resize',
    visual: { kind: 'corner' },
    drag: (u, v) => {
      const width = Math.min(L * 256, Math.max(2, round(w + u)))
      return [[base, resizeOcean(m, width, Math.max(1, round(d + v)))]]
    },
  })
  if (m.frame === 'full')
    lines.push({
      x: w / 2,
      y: -(m.sky ?? 2 * r),
      cursor: 'move',
      focus: 'surface',
      label: tr('해파 도판 이동'),
      visual: { kind: 'track', length: w },
      drag: move,
    })
  for (const [i, { item, p, center, orbit: o, angle, tip }] of particles.entries()) {
    const path = [...base, 'particles', i],
      focus = 'particles:' + item.id
    const set = (phase: number) => [[[...path, 'phase'], round(phase)]] satisfies ReturnType<Drag>
    nodes.push({
      ...p,
      focus,
      label: tr('물 입자 {0}', item.id),
      cursor: 'ew-resize',
      visual: {
        kind: 'waterParticle',
        angle,
        phase: item.phase,
        rx: o.rx,
        ry: o.ry,
        dx: center.x - p.x,
        dy: center.y - p.y,
      },
      drag: (u, _, shift) => {
        const phase = surface.inverse(p.x + u)
        return set(shift ? Math.round(phase * 4) / 4 : phase)
      },
      nudge: (u, v) => set(item.phase + (u - v) / 100),
    })
    const change: Drag = (u, v) => [
      [[...path, 'depth'], round((item.depth ?? 0) + v)],
      ...set(surface.inverse(p.x + u)),
    ]
    lines.push({
      ...center,
      focus,
      label: tr('입자 궤적 {0}', item.id),
      cursor: 'move',
      visual: { kind: 'orbit', rx: o.rx, ry: o.ry, rotation: 0 },
      drag: change,
      nudge: (u, v) => set(item.phase + (u - v) / 100),
    })
    for (const vertical of [false, true]) {
      const radius = vertical ? o.ry : o.rx,
        field = vertical ? 'ry' : 'rx'
      const k = (vertical ? p.y - center.y : p.x - center.x) > 1e-6 ? -1 : 1
      ends.push({
        x: center.x + (vertical ? 0 : k * radius),
        y: center.y + (vertical ? k * radius : 0),
        showFor: [focus],
        focus,
        label: item.id + (vertical ? tr(' 세로 반지름') : tr(' 가로 반지름')),
        cursor: vertical ? 'ns-resize' : 'ew-resize',
        visual: {
          kind: 'semiaxis',
          axis: vertical ? 'y' : 'x',
          length: radius,
          angle: (vertical ? 90 : 0) + (k > 0 ? 0 : 180),
        },
        drag: (u, v) => [
          [
            [...path, field],
            Math.max(
              0.1,
              round(radius + (vertical ? v : u) / (k - (vertical ? p.y - center.y : p.x - center.x) / radius)),
            ),
          ],
        ],
      })
    }
    if (tip && item.arrow) {
      const { angle: a, sweep, gap = fs * 0.56 } = item.arrow
      const head = a + sweep,
        pt = orbitPoint(o, head + Math.sign(sweep), gap)
      const turn = (Math.atan2(pt.y - tip.y, pt.x - tip.x) * 180) / Math.PI
      const key = [...path, 'arrow']
      heads.push({
        ...tip,
        focus,
        label: tr('{0} 궤도 방향', item.id),
        cursor: 'grab',
        visual: { kind: 'direction', value: head, angle: turn },
        click: [
          [[...key, 'angle'], head],
          [[...key, 'sweep'], -sweep],
        ],
        drag: (u, v) => [[[...key, 'angle'], round(orbitAngle(o, moved(tip, u, v), gap) - sweep)]],
      })
    }
    if (item.label)
      labels.push(offsetGrip(item.label, p, fs, [...path, 'label'], focus, tr('{0} 입자 표기', item.id), 0, -fs * 1.15))
    if (item.trackLabel)
      labels.push(
        offsetGrip(
          item.trackLabel,
          center,
          fs,
          [...path, 'trackLabel'],
          focus,
          tr('{0} 궤적 표기', item.id),
          0,
          -o.ry - fs,
        ),
      )
  }
  for (const [i, { item, p, end, mid }] of stations.entries()) {
    const path = [...base, 'stations', i],
      focus = 'stations:' + item.id
    const tree = item.tree && { width: item.tree.width ?? item.tree.height * 0.82, height: item.tree.height }
    markers.push({
      ...p,
      focus,
      label: (tree ? tr('해안 나무 ') : tr('관측 지점 ')) + item.id,
      cursor: 'ew-resize',
      visual: {
        kind: 'sounding',
        depth: end.y - p.y,
        length: item.depth ? end.y - p.y : undefined,
        at: p.x,
        tree,
      },
      drag: (u) => [[[...path, 'at'], Math.max(0, Math.min(w, round(item.at + u)))]],
    })
    if (tree)
      ends.push({
        x: p.x,
        y: p.y - tree.height,
        focus,
        label: tr('{0} 나무 높이', item.id),
        showFor: [focus],
        cursor: 'ns-resize',
        visual: { kind: 'length', vertical: true, value: tree.height },
        drag: (_, v) => [[[...path, 'tree', 'height'], Math.max(1, round(tree.height - v))]],
      })
    if (item.label)
      labels.push(offsetGrip(item.label, p, fs, [...path, 'label'], focus, tr('{0} 지점 표기', item.id), 0, -fs))
    if (item.depth?.label)
      labels.push(
        offsetGrip(
          item.depth.label,
          mid,
          fs,
          [...path, 'depth', 'label'],
          focus,
          tr('{0} 수심 표기', item.id),
          -fs * 1.5,
          0,
        ),
      )
  }
  if (m.travel && travel) {
    const t = m.travel,
      focus = 'travel'
    lines.push({
      ...travel.mid,
      focus,
      cursor: 'move',
      label: tr('진행 방향 이동'),
      visual: {
        kind: 'noteStroke',
        length: Math.abs(t.length),
        angle: t.length < 0 ? 180 : 0,
        arrow: true,
        double: false,
      },
      drag: (u, v) => [[[...base, 'travel'], { ...t, ...moved(t, u, v) }]],
    })
    markers.push({
      ...travel.b,
      focus,
      label: tr('진행 방향 전환'),
      cursor: 'ew-resize',
      visual: { kind: 'direction', value: t.length < 0 ? 180 : 0, angle: t.length < 0 ? 180 : 0 },
      click: [[[...base, 'travel'], { ...t, x: travel.b.x, length: -t.length }]],
      drag: (u) => [[[...base, 'travel', 'length'], round(t.length + u) || 1]],
    })
    if (t.label)
      labels.push(
        offsetGrip(t.label, travel.mid, fs, [...base, 'travel', 'label'], focus, tr('진행 방향 표기'), 0, -fs * 0.72),
      )
  }
  return [...lines, ...measures.paths, ...markers, ...nodes, ...measures.ends, ...ends, ...heads, ...labels]
}
