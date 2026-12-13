import type { DiagramPoint as Point, DiagramGuide, DiagramAngleGuide } from '../src/diagram-types'
import { between, directionOf, offsetPoint } from '../src/diagram-vector'
import { degrees, orbitArc } from '../src/orbit-geometry'
import { dimensionBaseline, dimensionEnds } from '../src/diagram-dimension'
import { offsetGrip } from './label-handles'
import { dragAngle } from './gizmo-alignment'
import type { Handle, Drag } from './gizmo'
import { round, type Path } from './model'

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
  guides: { a: Point; b: Point; guide: DiagramGuide<T> }[],
  angles: { p: Point; a: Point; b: Point; item: DiagramAngleGuide<T> }[],
  slide?: (anchor: T, x: number, y: number) => T,
) {
  const shiftAnchor = (a: T, x: number, y: number) => (unbound(a) ? moved(a, x, y) : (slide?.(a, x, y) ?? a))
  const paths: Handle[] = [],
    ends: Handle[] = []
  for (const [i, { a, b, guide: g }] of guides.entries()) {
    const focus = 'guides:' + i,
      p = [...base, 'guides', i],
      label = '보조선 ' + (i + 1)
    const size = g.fontSize ?? fs
    const baseline = dimensionBaseline(a, b, g, fs)
    const dim = g.kind === 'dimension' ? dimensionEnds(a, b, { ...g, baseline }) : undefined
    const start = dim?.start ?? a,
      end = dim?.end ?? b,
      angle = directionOf(start, end)
    const center = between(start, end),
      bend = dim ? 0 : (g.bend ?? 0),
      mid = offsetPoint(center, angle - 90, bend)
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
        label: guides.length === 1 ? '치수선 위치' : label + ' 치수선 위치',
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
      visual: bend
        ? {
            kind: 'opticalPath',
            style: 'guide',
            ...mid,
            d: 'M' + xy(a) + 'Q' + xy(offsetPoint(center, angle - 90, 2 * bend)) + ' ' + xy(b),
          }
        : {
            kind: 'noteStroke',
            length: length(start, end),
            angle: -angle,
            arrow: g.kind === 'arrow' || g.kind === 'double' || !!dim,
            double: !!dim || g.kind === 'double',
          },
    })
    for (const key of ['from', 'to'] as const) {
      if (!unbound(g[key])) continue
      const point = key === 'from' ? a : b,
        other = key === 'from' ? b : a
      ends.push({
        ...point,
        focus,
        label: label + (key === 'from' ? ' 시작점' : ' 끝점'),
        showFor: [focus],
        cursor: 'crosshair',
        visual: {
          kind: 'noteEnd',
          arrow: g.kind === 'double' || (key === 'to' && g.kind === 'arrow'),
          angle: -angle + (key === 'from' ? 180 : 0),
          length: length(a, b),
        },
        drag: (u, v, lock) => {
          const q = moved(point, u, v)
          return [
            [[...p, key], lock ? offsetPoint(other, dragAngle(directionOf(other, q), true), length(other, q)) : q],
          ]
        },
      })
    }
    if (g.label)
      ends.push(
        offsetGrip(
          { text: g.label, dx: g.dx, dy: g.dy },
          mid,
          size,
          p,
          focus,
          label + ' 표기',
          dim?.vertical ? -size : 0,
          dim && !dim.vertical && !dim.aligned ? size * 0.85 : 0,
        ),
      )
  }
  for (const [i, { p: origin, a, b, item: g }] of angles.entries()) {
    const focus = 'angles:' + i,
      p = [...base, 'angles', i],
      label = '각도 표시 ' + (i + 1),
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
          label + ' 표기',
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
        label: label + ' ' + { vertex: '꼭짓점', from: '시작점', to: '끝점' }[key],
        showFor: [focus],
        cursor: 'crosshair',
        visual: { kind: 'opticalPoint' },
        drag: (u, v) => [[[...p, key], moved(q, u, v)]],
      })
    }
  }
  return { paths, ends }
}
