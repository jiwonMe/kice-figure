import { t } from '../../src/i18n/index'
import type { DiagramPoint as Point, DiagramGuide, DiagramAngleGuide } from '../../src/graphics/diagram-types'
import { between, directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { degrees, orbitArc } from '../../src/earth/orbit-geometry'
import { dimensionBaseline, dimensionEnds } from '../../src/graphics/diagram-dimension'
import { guideStroke } from '../../src/drawing/guide-geometry'
import { settleArc } from '../../src/drawing/length-arc'
import { offsetGrip } from './label-handles'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { Handle, Drag } from '../canvas/gizmo'
import { round, type Path } from '../model'

export const moved = (p: Point, dx: number, dy: number) => ({ x: round(p.x + dx), y: round(p.y + dy) })
const unbound = (p: unknown): p is Point => typeof p === 'object' && !!p && 'x' in p && 'y' in p
const xy = (p: Point) => [p.x, p.y].join(',')
const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** Shared position control for measurements tethered to other scene objects. */
export function dimensionHandle<T>(
  base: Path,
  i: number,
  fs: number,
  g: DiagramGuide<T>,
  a: Point,
  b: Point,
  label: string,
): Handle {
  const baseline = dimensionBaseline(a, b, g, fs)
  const d = dimensionEnds(a, b, { ...g, baseline })
  return {
    x: d.x,
    y: d.y,
    focus: 'guides:' + i,
    label: label + ' ' + (i + 1),
    visual: {
      kind: 'transfer',
      angle: d.aligned ? -directionOf(d.start, d.end) : d.vertical ? 90 : 0,
      length: length(d.start, d.end),
    },
    cursor: d.aligned ? 'move' : d.vertical ? 'ew-resize' : 'ns-resize',
    drag: (u, v) => [[[...base, 'guides', i, 'baseline'], round(baseline + d.alongNormal(u, v))]],
  }
}
export function measurementHandles<T>(
  base: Path,
  fs: number,
  guides: { a: Point; b: Point; guide: DiagramGuide<T>; originA?: Point; originB?: Point }[],
  angles: { p: Point; a: Point; b: Point; item: DiagramAngleGuide<T> }[],
  slide?: (anchor: T, x: number, y: number) => T,
  moveFree?: (anchor: T, dx: number, dy: number) => T,
) {
  const shiftAnchor = (a: T, x: number, y: number) =>
    unbound(a) ? (moveFree?.(a, x, y) ?? moved(a, x, y)) : (slide?.(a, x, y) ?? a)
  const paths: Handle[] = [],
    ends: Handle[] = []
  for (const [i, { a, b, guide: g, originA = a, originB = b }] of guides.entries()) {
    const focus = 'guides:' + i,
      p = [...base, 'guides', i],
      label = t('보조선 {0}', (i + 1))
    const size = g.fontSize ?? fs
    const baseline = dimensionBaseline(a, b, g, fs)
    const dim = g.kind === 'dimension' ? dimensionEnds(a, b, { ...g, baseline }) : undefined
    const start = dim?.start ?? a,
      end = dim?.end ?? b,
      angle = directionOf(start, end)
    const stroke = dim ? undefined : guideStroke(g, a, b, fs)
    const mid = stroke?.mid ?? between(start, end)
    const waveOverride = 'wave' in g && g.wave && (!g.kind || g.kind === 'arrow' || g.kind === 'line')
    const shift: Drag = (x, y) => [[[...p, 'baseline'], round(baseline + (dim?.alongNormal(x, y) ?? 0))]]
    const move: Drag = dim
      ? shift
      : (x, y) => [[p, { ...g, from: shiftAnchor(g.from, x, y), to: shiftAnchor(g.to, x, y) }]]
    const cursor = dim?.aligned ? 'move' : dim?.vertical ? 'ew-resize' : 'ns-resize'
    if (dim) {
      ends.push({
        ...end,
        focus,
        showFor: [focus],
        label: guides.length === 1 ? t('치수선 위치') : t('{0} 치수선 위치', label),
        cursor,
        visual: {
          kind: 'dimensionSlide',
          angle: (Math.atan2(dim.normal.y, dim.normal.x) * 180) / Math.PI,
          value: baseline,
          span: dim.alongNormal(b.x - end.x, b.y - end.y),
        },
        drag: shift,
      })
    }
    paths.push({
      ...mid,
      focus,
      label,
      cursor: dim ? cursor : 'move',
      drag: move,
      visual:
        stroke && (stroke.bend || stroke.repeat)
          ? {
              kind: 'opticalPath',
              style: 'guide',
              ...mid,
              d: stroke.full,
            }
          : {
              kind: 'noteStroke',
              length: length(start, end),
              angle: -angle,
              arrow: g.kind === 'arrow' || g.kind === 'double' || !!dim,
              double: !!dim || g.kind === 'double',
            },
    })
    if (stroke && stroke.len > 0 && !waveOverride) {
      const shared = { focus, showFor: [focus] }
      const { repeat, bend, across, along, len, head, back, front } = stroke
      const normalCursor = Math.abs(Math.cos((angle * Math.PI) / 180)) >= 0.7 ? 'ns-resize' : 'ew-resize'
      const alongCursor = normalCursor === 'ns-resize' ? 'ew-resize' : 'ns-resize'
      if (repeat) {
        const { radius, coils, lead, wave } = repeat
        const n = wave ? t('물결선') : t('용수철')
        const count = (by: number) =>
          [[[...p, 'coils'], Math.min(128, Math.max(1, coils + Math.round(by)))]] satisfies ReturnType<Drag>
        ends.push(
          {
            ...shared,
            ...offsetPoint(mid, angle + 90, radius),
            label: label + (wave ? t(' 진폭') : t(' 용수철 반지름')),
            cursor: normalCursor,
            visual: { kind: 'strokeControl', mode: 'radius', value: radius, span: len - 2 * lead, angle: -angle },
            drag: (x, y) => [[[...p, 'radius'], Math.max(0.05, round(radius - across(x, y)))]],
            nudge: (x, y) => [[[...p, 'radius'], Math.max(0.05, round(radius + x - y))]],
          },
          {
            ...shared,
            ...offsetPoint(mid, angle - 90, radius),
            label: label + (wave ? t(' 파동 수') : t(' 감은 횟수')),
            cursor: alongCursor,
            visual: { kind: 'strokeControl', mode: 'coils', value: coils, span: len, angle: -angle },
            drag: (x, y) => count(along(x, y) / 8),
            nudge: (x, y) => count(x - y),
          },
          {
            ...shared,
            ...repeat.start,
            label: t('{0} {1} 직선 길이', label, n),
            cursor: alongCursor,
            visual: { kind: 'strokeControl', mode: 'lead', value: lead, span: radius, angle: -angle },
            drag: (x, y) => [[[...p, 'lead'], round(Math.min(0.45 * len, Math.max(0, lead + along(x, y))))]],
          },
        )
      } else if (stroke.arc) {
        const { side, across: half, broken } = stroke.arc
        const height = (v: number) => (Math.abs(v) < 0.5 ? side * 0.5 : round(v))
        ends.push({
          ...shared,
          ...mid,
          label: t('{0} 호 높이', label),
          cursor: normalCursor,
          visual: {
            kind: 'strokeControl',
            mode: 'bend',
            settles: true,
            angle: -angle,
            span: len,
            value: bend,
            lift: g.label ? side * (broken ? half + size * 0.6 : 2 * half + size * 0.85) : 0,
          },
          drag: (x, y, shift) => [[p, shift ? settleArc(g) : { ...g, bend: height(bend + across(x, y)) }]],
          nudge: (x, y) => [[[...p, 'bend'], height(bend + x + y)]],
        })
      } else {
        ends.push({
          ...shared,
          ...mid,
          label: t('{0} 휘어짐', label),
          cursor: normalCursor,
          visual: {
            kind: 'strokeControl',
            mode: 'bend',
            angle: -angle,
            span: len,
            value: bend,
            lift: g.label ? -size * 0.87 : 0,
          },
          drag: (x, y, shift) => [[[...p, 'bend'], shift ? 0 : round(bend + across(x, y))]],
          nudge: (x, y) => [[[...p, 'bend'], round(bend + x + y)]],
        })
        if (head) {
          const alongTip = (x: number, y: number) =>
            x * Math.cos((back * Math.PI) / 180) - y * Math.sin((back * Math.PI) / 180)
          ends.push({
            ...shared,
            ...front,
            label: t('{0} 화살촉 크기', label),
            cursor: 'grab',
            visual: { kind: 'strokeControl', mode: 'head', angle: 180 - back, span: len, value: head },
            drag: (x, y) => [[[...p, 'headSize'], round(Math.min(500, Math.max(0.5, head + alongTip(x, y))))]],
            nudge: (x, y) => [[[...p, 'headSize'], round(Math.min(500, Math.max(0.5, head + x - y)))]],
          })
        }
      }
    }
    for (const key of ['from', 'to'] as const) {
      if (!unbound(g[key])) continue
      const point = key === 'from' ? a : b,
        origin = key === 'from' ? originA : originB,
        other = key === 'from' ? originB : originA
      ends.push({
        ...point,
        focus,
        label: label + (key === 'from' ? t(' 시작점') : t(' 끝점')),
        showFor: [focus],
        cursor: 'crosshair',
        visual: {
          kind: 'noteEnd',
          arrow: g.kind === 'double' || (key === 'to' && g.kind === 'arrow'),
          angle: stroke?.head
            ? key === 'from'
              ? 180 - stroke.tangent
              : 180 - stroke.back
            : -angle + (key === 'from' ? 180 : 0),
          length: length(a, b),
        },
        drag: (u, v, lock) => {
          const q = moved(origin, u, v)
          const end = lock ? offsetPoint(other, dragAngle(directionOf(other, q), true), length(other, q)) : q
          return [[[...p, key], moveFree?.(g[key], end.x - origin.x, end.y - origin.y) ?? end]]
        },
      })
    }
    if (g.label)
      ends.push(
        offsetGrip(
          { text: g.label, dx: g.dx, dy: g.dy },
          stroke?.arc?.tag ?? mid,
          size,
          p,
          focus,
          t('{0} 표기', label),
          dim?.vertical ? -size : 0,
          dim && !dim.vertical && !dim.aligned ? size * 0.85 : 0,
        ),
      )
  }
  for (const [i, { p: origin, a, b, item: g }] of angles.entries()) {
    const focus = 'angles:' + i,
      p = [...base, 'angles', i],
      label = t('각도 표시 {0}', (i + 1)),
      r = g.radius
    const start = directionOf(origin, a),
      sweep = degrees(directionOf(origin, b) - start + 180) - 180
    const angle = start + sweep / 2
    const mid = offsetPoint(origin, angle, r * (g.square ? Math.SQRT2 : 1))
    const u = offsetPoint(origin, start, r),
      v = offsetPoint(origin, start + sweep, r)
    const d =
      'M' +
      xy(u) +
      (g.square
        ? 'L' + xy({ x: u.x + v.x - origin.x, y: u.y + v.y - origin.y }) + 'L' + xy(v)
        : orbitArc({ id: '', cx: origin.x, cy: origin.y, rx: r }, start, sweep))
    const set = (delta: number) => [[[...p, 'radius'], Math.max(0.1, round(r + delta))]] satisfies ReturnType<Drag>
    paths.push({
      ...mid,
      focus,
      label,
      cursor: 'grab',
      visual: { kind: 'angleArc', d, ...mid, radius: r, sweep, angle: -angle },
      drag: (du, dv) =>
        set((length(origin, moved(mid, du, dv)) - length(origin, mid)) / (g.square ? Math.SQRT2 : 1)),
      nudge: (u, v) => set(u - v),
    })
    if (g.label)
      ends.push(
        offsetGrip(
          { text: g.label, dx: g.dx, dy: g.dy },
          offsetPoint(origin, angle, r + (g.fontSize ?? fs) * 0.85),
          g.fontSize ?? fs,
          p,
          focus,
          t('{0} 표기', label),
        ),
      )
    for (const [key, q] of [
      ['vertex', origin],
      ['from', a],
      ['to', b],
    ] as const) {
      if (!unbound(g[key])) continue
      ends.push({
        ...q,
        focus,
        label: label + ' ' + { vertex: t('꼭짓점'), from: t('시작점'), to: t('끝점') }[key],
        showFor: [focus],
        cursor: 'crosshair',
        visual: { kind: 'opticalPoint' },
        drag: (u, v) => [[[...p, key], moved(q, u, v)]],
      })
    }
  }
  return { paths, ends }
}
