import { t as tr } from '../../../src/i18n/index'
import { dimensionHandle } from '../../properties/measurement-handles'
import type { OpticalBenchMark, BenchKind } from '../../../src/physics/waves/bench-types'
import { graphicOutline } from '../../canvas/graphic-outline'
import { stripHandles } from './fringe-handles'
import { apparatus, isMounted } from '../../../src/physics/waves/bench-apparatus'
import { benchLayout, benchShape, partBox, stripPosition } from '../../../src/physics/waves/bench-geometry'
import { directionOf, between } from '../../../src/graphics/diagram-vector'
import type { Handle, Drag } from '../../canvas/gizmo'
import { round, type Path } from '../../model'
import { offsetGrip } from '../../properties/label-handles'

export const benchKinds: Record<BenchKind, string> = {
  lens: tr('렌즈'),
  object: tr('물체'),
  image: tr('상'),
  point: tr('표지점'),
  lamp: tr('광원'),
  screen: tr('스크린'),
  target: tr('물체판'),
  eye: tr('눈'),
  magnifier: tr('돋보기'),
  slit: tr('슬릿'),
  laser: tr('레이저'),
  sensor: tr('광센서'),
  illumination: tr('입사광'),
}

export function benchHandles(m: OpticalBenchMark, base: Path) {
  const { parts, fs, guides, construction } = benchLayout(m)
  const items: Handle[] = [],
    edges: Handle[] = [],
    labels: Handle[] = []
  const rail = m.rail
  const y = rail ? rail.top + rail.depth : 0
  const move: Drag = (u, v) => [
    [[...base, 'x'], round(m.x + u)],
    [[...base, 'y'], round(m.y + v)],
  ]
  items.push({
    x: m.length / 2 + (rail?.skew ?? 0),
    y,
    focus: 'axis',
    cursor: 'move',
    label: rail ? tr('광학대 이동') : tr('광축 이동'),
    visual: { kind: 'track', length: m.length },
    drag: move,
  })
  edges.push({
    x: m.length + (rail?.skew ?? 0),
    y,
    label: tr('광축 길이'),
    cursor: 'ew-resize',
    focus: 'axis',
    visual: { kind: 'length', vertical: false, value: m.length },
    drag: (u) => [[[...base, 'length'], Math.max(1, round(m.length + u))]],
  })
  if (m.axis?.label)
    labels.push(
      offsetGrip(
        m.axis.label,
        { x: 0, y: 0 },
        fs * 0.87,
        [...base, 'axis', 'label'],
        'axis',
        tr('축 이름'),
        -fs * 1.04,
      ),
    )
  if (rail)
    edges.push({
      x: m.length * 0.58,
      y: rail.top,
      focus: 'axis',
      showFor: ['axis'],
      label: tr('레일 높이'),
      cursor: 'ns-resize',
      visual: { kind: 'length', vertical: true, value: rail.top },
      drag: (_, v) => [[[...base, 'rail', 'top'], round(rail.top + v)]],
    })
  for (const [i, { a, b, guide: g }] of guides.entries()) {
    const focus = 'guides:' + i,
      vertical = g.axis === 'y',
      mid = between(a, b)
    const path = [...base, 'guides', i]
    if (g.kind === 'dimension') {
      const bar = dimensionHandle(base, i, fs, g, a, b, tr('거리선'))
      items.push(bar)
      if (g.label)
        labels.push(
          offsetGrip(
            { text: g.label, dx: g.dx, dy: g.dy, fontSize: g.fontSize },
            bar,
            g.fontSize ?? fs,
            path,
            focus,
            tr('거리 표기 {0}', (i + 1)),
            vertical ? -(g.fontSize ?? fs) : 0,
            vertical || g.axis === 'aligned' ? 0 : (g.fontSize ?? fs) * 0.85,
          ),
        )
    } else {
      const lift = (key: 'from' | 'to', u: number, v: number) => {
        const ref = g[key]
        if (typeof ref === 'number') return { x: round(ref + u), y: round(v) }
        if (typeof ref === 'string') return { part: ref, dx: round(u), dy: round(v) }
        if ('part' in ref) return { ...ref, dx: round((ref.dx ?? 0) + u), dy: round((ref.dy ?? 0) + v) }
        return { x: round(ref.x + u), y: round(ref.y + v) }
      }
      items.push({
        ...mid,
        focus,
        cursor: 'move',
        label: tr('광선 {0}', (i + 1)),
        visual: {
          kind: 'noteStroke',
          length: Math.hypot(a.x - b.x, a.y - b.y),
          angle: -directionOf(a, b),
          arrow: g.kind === 'arrow' || g.kind === 'double',
          double: g.kind === 'double',
        },
        drag: (u, v) => [
          [[...path, 'from'], lift('from', u, v)],
          [[...path, 'to'], lift('to', u, v)],
        ],
      })
      for (const k of ['from', 'to'] as const)
        edges.push({
          ...(k === 'from' ? a : b),
          focus,
          showFor: [focus],
          label: tr('광선 {0}{1}', (i + 1), (k === 'from' ? tr(' 시작') : tr(' 끝'))),
          cursor: 'move',
          visual: { kind: 'opticalPoint' },
          drag: (u, v) => [[[...path, k], lift(k, u, v)]],
        })
    }
  }
  for (const [i, b] of parts.entries()) {
    const { part: t, center, x, top, height, width, span, arrow } = b
    const focus = 'parts:' + t.id,
      p = [...base, 'parts', i]
    const mounted = rail && isMounted(t)
    const local = partBox({ ...t, at: 0, offset: b.y - center.y }, fs, !!rail)
    const w = width / 2
    const d =
      t.kind === 'point'
        ? undefined
        : arrow || (t.kind === 'lens' && !rail)
          ? benchShape(local)
          : graphicOutline((p) => apparatus(p, local, rail, fs))
    const move: Drag = (u) => [[[...p, 'at'], round(x + u)]]
    items.push({
      ...center,
      cursor: 'ew-resize',
      focus,
      label: benchKinds[t.kind] + ' ' + t.id,
      visual: {
        kind: 'benchPart',
        d,
        width: t.kind === 'point' ? (t.dot ?? 3) * 2 : span,
        height: Math.abs(height),
        offset: center.y,
        at: x,
        rail: mounted ? y - center.y : undefined,
      },
      drag: move,
    })
    if (t.pattern) {
      const pt = stripPosition(b)
      edges.push(...stripHandles(t.pattern, [...p, 'pattern'], focus, true, move, fs, pt.x, pt.y, true))
    }
    if (t.kind === 'slit') {
      const { aperture: gap, separation: sep } = b
      const slope = rail
        ? Math.max(-height * 0.95, Math.min(height * 0.95, t.slant ?? (rail.skew < 0 ? -1 : 1) * height * 0.4))
        : 0
      const run = rail ? width - Math.min(width * 0.25, fs * 0.115) : 0
      const angle = rail ? (Math.atan2(slope, run) * 180) / Math.PI - 90 : 0
      const value = (u: number, v: number) =>
        rail ? ((u * run + v * slope) * height) / Math.max(0.001, run * run + slope * slope) : v
      const locate = (offset: number) =>
        rail
          ? { x: x + (run * offset) / height, y: center.y + (slope * offset) / height }
          : { x, y: center.y + offset }
      const cursor = rail ? 'grab' : 'ns-resize'
      if (sep)
        for (const sign of [-1, 1]) {
          const set = (delta: number) =>
            [
              [[...p, 'separation'], Math.min(height - gap, Math.max(gap, round(sep + delta)))],
            ] satisfies ReturnType<Drag>
          edges.push({
            ...locate((sign * sep) / 2),
            focus,
            cursor,
            showFor: rail ? [focus] : undefined,
            label: t.id + (sign < 0 ? tr(' 슬릿 위쪽') : tr(' 슬릿 아래쪽')),
            visual: { kind: 'slitSpacing', value: sep, angle, edge: false, sign, gap },
            drag: (u, v) => set(2 * sign * value(u, v)),
            nudge: (u, v) => set(u - v),
          })
        }
      const at = locate(-(sep + gap) / 2)
      const set = (d: number) =>
        [
          [[...p, 'aperture'], Math.max(0.1, Math.min(height - sep, sep || height, round(gap + d)))],
        ] satisfies ReturnType<Drag>
      edges.push({
        x: at.x - (rail ? width * 0.65 : width / 2 + fs * 0.6),
        y: at.y,
        cursor,
        focus,
        showFor: [focus],
        label: tr('{0} 슬릿 폭', t.id),
        visual: { kind: 'slitSpacing', value: gap, angle, edge: true, sign: -1, gap },
        drag: (u, v) => set(-2 * value(u, v)),
        nudge: (u, v) => set(u - v),
      })
    }
    if (arrow) {
      const set = (v: number) => [[[...p, 'height'], round(v)]] satisfies ReturnType<Drag>
      edges.push({
        ...b.tip,
        focus,
        cursor: 'ns-resize',
        label: tr('{0} 화살표 높이', t.id),
        visual: { kind: 'heightTip', height },
        drag: (_, v) => set(height - v),
        click: set(-height),
        nudge: (u, v) => set(height + u - v),
      })
    } else if (t.kind !== 'point') {
      edges.push({
        x,
        y: top,
        cursor: 'ns-resize',
        focus,
        showFor: t.kind === 'lens' ? undefined : [focus],
        label: tr('{0} 높이', t.id),
        visual: { kind: 'length', value: height, vertical: true },
        drag: (_, v) => [
          [
            [...p, 'height'],
            Math.max(1, t.kind === 'slit' ? b.separation + b.aperture : 0, round(height - 2 * v)),
          ],
        ],
      })
      edges.push({
        x: x + w,
        y: center.y,
        cursor: 'ew-resize',
        focus,
        showFor: [focus],
        label: t.id + (t.kind === 'lens' ? tr(' 렌즈 두께') : tr(' 폭')),
        visual: { kind: 'length', value: width, vertical: false },
        drag: (u) => [[[...p, 'width'], Math.max(0.5, round(width + 2 * u))]],
      })
    }
    if (t.label)
      labels.push(
        offsetGrip(
          t.label,
          b.base,
          fs,
          [...p, 'label'],
          focus,
          tr('{0} 부품 이름', t.id),
          0,
          b.bottom - b.y + fs * 0.68,
        ),
      )
    if (t.axisLabel)
      labels.push(
        offsetGrip(t.axisLabel, { x, y: 0 }, fs, [...p, 'axisLabel'], focus, tr('{0} 축 표기', t.id), 0, fs * 0.72),
      )
  }
  if (construction && m.construction) {
    const distance = m.construction.focalLength
    for (const right of [false, true]) {
      const sign = right ? 1 : -1
      const apply = (u: number) =>
        [
          [[...base, 'construction', 'focalLength'], Math.max(0.1, round(distance + u * sign))],
        ] satisfies ReturnType<Drag>
      edges.push({
        ...(right ? construction.right : construction.left),
        label: right ? tr('오른쪽 초점') : tr('왼쪽 초점'),
        focus: 'construction',
        cursor: 'ew-resize',
        drag: apply,
        visual: { kind: 'focalPoint', right, distance },
      })
    }
    const image = construction.image
    if (m.construction.showImage !== false && construction.visible && image && m.construction.imageLabel)
      labels.push(
        offsetGrip(
          m.construction.imageLabel,
          image.tip,
          fs,
          [...base, 'construction', 'imageLabel'],
          'construction',
          tr('계산된 상 표기'),
          0,
          -Math.sign(image.height) * fs * 0.7,
        ),
      )
  }
  return [...items, ...edges, ...labels]
}
