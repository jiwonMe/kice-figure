import { t as tr } from '../../src/i18n/index'
import { degrees, rad } from '../../src/earth/orbit-geometry'
import { circleArc, radialAngle, radialLayout, radialPoint, signedTurn } from '../../src/charts/radial-geometry'
import { resizeBand, resizeSlice } from '../../src/charts/radial-edit'
import type { RadialDiagramMark } from '../../src/charts/radial-types'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'

const fromCenter = (a: number, x: number, y: number) => x * Math.sin(a * rad) - y * Math.cos(a * rad)
const turn = (p: Point, a: number, x: number, y: number, lock = false) => {
  const angle = radialAngle({ x: p.x + x, y: p.y + y })
  return signedTurn(a, lock ? Math.round(angle / 15) * 15 : angle)
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export function radialHandles(m: RadialDiagramMark, base: Path) {
  const { r, bands, fs, guides, hole, start, sweep } = radialLayout(m)
  const slices: Handle[] = [],
    arcs: Handle[] = [],
    notes: Handle[] = [],
    pins: Handle[] = [],
    seams: Handle[] = []
  const overall = ['', 'diagram'],
    all = [...overall]
  const move: Drag = (x, y) => [
    [[...base, 'x'], round(m.x + x)],
    [[...base, 'y'], round(m.y + y)],
  ]
  for (const band of bands) {
    const { i, inner, outer } = band
    for (const { j, path, mid, share, anchor, label, begin, span } of band.slices) {
      const title = tr('{0}층 {1}구간', i + 1, (j + 1)),
        focus = 'slice:' + i + ':' + j,
        p = [...base, 'bands', i, 'slices', j]
      all.push(focus)
      slices.push({
        ...mid,
        label: title,
        focus,
        cursor: 'move',
        visual: { kind: 'ringSlice', x: mid.x, y: mid.y, d: path, share },
        drag: move,
      })
      if (label) notes.push(offsetGrip(label, anchor, fs, [...p, 'label'], focus, tr('{0} 표기', title)))
      if (j === 0) continue
      const point = radialPoint(outer, begin)
      const previous = band.slices[j - 1]
      const tight = Math.min(previous.span, span) * rad * outer < 9
      const set = (v: number): ReturnType<Drag> => [
        [[...base, 'bands', i, 'slices'], resizeSlice(band.band, j, v, sweep)],
      ]
      seams.push({
        ...point,
        focus,
        label: tr('{0} 시작 경계', title),
        cursor: 'grab',
        visual: {
          kind: 'ringSeam',
          length: outer - inner,
          role: 'divider',
          offset: tight && j % 2 ? -17 : 0,
          angle: begin - 90,
          value: share,
        },
        drag: (x, y, shift) => set(turn(point, begin, x, y, shift)),
        nudge: (x, y) => set(x - y),
      })
    }
  }
  const controlAngle = (fraction: number) => {
    const ideal = start + sweep * fraction
    const lines = bands.flatMap((b) =>
      b.slices.length === 1 && sweep === 360 ? [] : b.slices.map((q) => q.begin),
    )
    const choices = [ideal, ...Array.from({ length: 24 }, (_, i) => start + (sweep * (i + 0.5)) / 24)]
    const gap = (a: number) =>
      Math.min(27, ...lines.map((t) => Math.abs(signedTurn(a, t)))) - 0.15 * Math.abs(signedTurn(a, ideal))
    return choices.sort((a, b) => gap(b) - gap(a))[0]
  }
  function ring(
    index: number,
    radius: number,
    title: string,
    at: number,
    change: (v: number) => ReturnType<Drag>,
  ) {
    const point = radialPoint(radius, at)
    pins.push({
      ...point,
      label: title,
      focus: 'diagram',
      showFor: all,
      cursor: 'grab',
      visual: {
        kind: 'ringBand',
        x: point.x,
        y: point.y,
        angle: at - 90,
        value: radius,
        d: circleArc(radius, start, sweep),
        inner: index < 0,
      },
      drag: (x, y) => change(fromCenter(at, x, y)),
      nudge: (x, y) => change(x - y),
    })
  }
  ring(0, r, tr('바깥 반지름'), controlAngle(0.27), (d) => [[[...base, 'radius'], Math.max(0.1, round(r + d))]])
  if (hole)
    ring(-1, hole, tr('안쪽 반지름'), controlAngle(0.74), (d) => [
      [[...base, 'hole'], clamp(+((hole + d) / r).toFixed(4), 0.01, 0.99)],
    ])
  for (const { i, inner } of bands.slice(1))
    ring(i, inner, tr('{0}층 안쪽 경계', i + 1), controlAngle(i % 2 ? 0.92 : 0.08), (d) => [
      [[...base, 'bands'], resizeBand(m, i, d)],
    ])
  if (m.cycle && hole > 0) {
    const w = Math.min(m.cycle.width ?? hole * 0.154, hole * 0.94),
      angle = controlAngle(0.41)
    const set = (v: number): ReturnType<Drag> => [
      [[...base, 'cycle', 'width'], clamp(round(w - v), 0.01, hole * 0.94)],
    ]
    pins.push({
      ...radialPoint(hole - w, angle),
      label: tr('순환 화살표 너비'),
      cursor: 'grab',
      focus: 'diagram',
      showFor: all,
      visual: { kind: 'ringThickness', angle: angle - 90, width: w },
      drag: (x, y) => set(fromCenter(angle, x, y)),
      nudge: (x, y) => set(y - x),
    })
  }
  if (sweep < 360 || bands.some((q) => q.slices.length > 1)) {
    for (const first of sweep === 360 ? [true] : [true, false]) {
      const a = first ? start : start + sweep,
        p = radialPoint(r, a)
      const set = (v: number): ReturnType<Drag> =>
        first
          ? [[[...base, 'start'], round(degrees(a + v))]]
          : [[[...base, 'sweep'], clamp(round(sweep + v), 0.1, 360)]]
      seams.push({
        ...p,
        focus: 'diagram',
        showFor: all,
        label: first ? tr('원형 구간 회전') : tr('전체 중심각'),
        cursor: 'grab',
        visual: {
          kind: 'ringSeam',
          role: first ? 'start' : 'end',
          angle: a - 90,
          length: r - hole,
          value: first ? degrees(start) : sweep,
          offset: 0,
        },
        drag: (x, y, shift) => set(turn(p, a, x, y, shift)),
        nudge: (x, y) => set(x - y),
      })
    }
  }
  for (const { q, i, radius, begin, end, mid, anchor, d } of guides) {
    const p = [...base, 'guides', i],
      focus = 'guide:' + i,
      title = tr('바깥 원호 {0}', (i + 1)),
      showFor = [focus]
    arcs.push({
      ...mid,
      cursor: 'grab',
      focus,
      label: title,
      visual: { kind: 'ringGuide', x: mid.x, y: mid.y, d, radius },
      drag: (x, y) => [
        [[...p, 'offset'], Math.max(0.01 - r, round(q.offset + fromCenter(q.start + q.sweep / 2, x, y)))],
      ],
    })
    for (const first of [true, false]) {
      const pt = first ? begin : end,
        a = first ? q.start : q.start + q.sweep
      const set = (v: number): ReturnType<Drag> => {
        if (Math.abs(q.sweep) === 360) return [[[...p, 'start'], round(degrees(q.start + v))]]
        const sweep = clamp(round(q.sweep + (first ? -v : v)), -360, 360)
        return [[p, { ...q, sweep, start: first ? round(q.start + q.sweep - sweep) : q.start }]]
      }
      if (first && Math.abs(q.sweep) === 360) continue
      pins.push({
        ...pt,
        label: title + (first ? tr(' 시작점') : tr(' 끝점')),
        cursor: 'grab',
        focus,
        showFor,
        visual: { kind: 'ringGuideTip', angle: a + (q.sweep < 0 ? 180 : 0), value: a, start: first },
        drag: (x, y, lock) => set(turn(pt, a, x, y, lock)),
        nudge: (x, y) => set(x - y),
      })
    }
    if (q.label) notes.push(offsetGrip(q.label, anchor, fs, [...p, 'label'], focus, tr('{0} 글자', title)))
  }
  if (m.center)
    notes.push({
      ...offsetGrip(m.center, { x: 0, y: 0 }, fs, [...base, 'center'], 'center', tr('가운데 글자')),
      showFor: undefined,
    })
  if (m.caption)
    notes.push({
      ...offsetGrip(
        m.caption,
        { x: 0, y: r },
        fs,
        [...base, 'caption'],
        'caption',
        tr('원형 도표 제목'),
        0,
        fs * 0.95,
      ),
      showFor: undefined,
    })
  return [...slices, ...arcs, ...notes, ...pins, ...seams]
}
