import { t as tr } from '../../src/i18n/index'
import { moveStop, type ColorStop } from '../../src/drawing/gradient'
import type { Box, Handle, Drag } from '../canvas/gizmo'
import type { Path } from '../model'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'

const fraction = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 10000) / 10000
export function colorGrips(
  stops: ColorStop[],
  a: Point,
  b: Point,
  patch: (values: ColorStop[]) => ReturnType<Drag>,
  key?: string,
): Handle[] {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d2 = dx * dx + dy * dy
  if (d2 < 0.001) return []
  return stops.slice(1, -1).map(({ offset: t, color }, j) => ({
    label: tr('색상점 {0} 위치', (j + 2)),
    x: a.x + t * dx,
    y: a.y + t * dy,
    focus: key,
    showFor: key ? [key] : undefined,
    cursor: Math.abs(dx) >= Math.abs(dy) ? 'ew-resize' : 'ns-resize',
    visual: { kind: 'colorGrip', mode: 'point', dx: 0, dy: 0, color, value: t },
    drag: (x, y, shift) => patch(moveStop(stops, j + 1, t + (x * dx + y * dy) / d2, shift)),
    nudge: (x, y) => patch(moveStop(stops, j + 1, t + (x - y) * 0.01)),
  }))
}

type Paint = {
  gradient: 'linear' | 'radial'
  x1?: number
  y1?: number
  x2?: number
  y2?: number
  r2?: number
  stops: ColorStop[]
}
export function paintGrips(fill: Paint, box: Box, p: Path, z: number): Handle[] {
  const { gradient, stops } = fill
  const { w, h } = box
  if (!w || !h || !Array.isArray(stops) || stops.length < 2) return []
  const radial = gradient === 'radial'
  const at = (u: number, v: number) => ({ x: box.x + w * u, y: box.y + h * v })
  const start = at(fill.x1 ?? (radial ? 0.5 : 0), fill.y1 ?? (radial ? 0.5 : 0))
  const end = at(fill.x2 ?? (radial ? 0.5 : 1), fill.y2 ?? (radial ? 0.5 : 0))
  const r = fill.r2 ?? 0.5
  const tip = radial ? { x: end.x + w * r, y: end.y } : end
  const delta = { dx: tip.x - start.x, dy: tip.y - start.y }
  const result: Handle[] = []
  if (radial) {
    result.push({
      ...tip,
      label: tr('명암 반경'),
      cursor: 'ew-resize',
      visual: {
        kind: 'colorGrip',
        mode: 'radius',
        color: stops.at(-1)!.color,
        value: r,
        dx: -delta.dx,
        dy: -delta.dy,
        rx: w * r,
        ry: h * r,
      },
      drag: (x, _, shift) => [
        [
          [...p, 'r2'],
          Math.max(0.01, Math.min(2, Math.round((r + x / w) * (shift ? 10 : 1e4)) / (shift ? 10 : 1e4))),
        ],
      ],
    })
  } else {
    for (const first of [true, false]) {
      const u = first ? start : end,
        v = first ? end : start
      const angle = (Math.atan2(delta.dy, delta.dx) * 180) / Math.PI
      result.push({
        ...u,
        label: first ? tr('그라데이션 시작') : tr('그라데이션 끝'),
        cursor: 'grab',
        visual: {
          kind: 'colorGrip',
          mode: first ? 'start' : 'end',
          color: stops[first ? 0 : stops.length - 1].color,
          value: angle,
          dx: v.x - u.x,
          dy: v.y - u.y,
        },
        drag: (x, y, shift) => {
          let dx = u.x + x - v.x,
            dy = u.y + y - v.y
          if (shift) {
            const theta = (Math.round((Math.atan2(dy, dx) * 12) / Math.PI) * Math.PI) / 12
            const length = Math.hypot(dx, dy)
            const clamp = (t: number, base: number, span: number) =>
              Math.abs(t) < 1e-9 ? Infinity : (t > 0 ? span - base : -base) / t
            const c = Math.cos(theta),
              s = Math.sin(theta)
            const l = Math.min(length, clamp(c, v.x - box.x, w), clamp(s, v.y - box.y, h))
            dx = l * c
            dy = l * s
          }
          const fx = fraction((v.x + dx - box.x) / w),
            fy = fraction((v.y + dy - box.y) / h)
          const to = at(fx, fy)
          if (Math.hypot(to.x - v.x, to.y - v.y) * z < 5) return []
          return [
            [[...p, first ? 'x1' : 'x2'], fx],
            [[...p, first ? 'y1' : 'y2'], fy],
          ]
        },
      })
    }
  }
  const d = Math.hypot(delta.dx, delta.dy) * z
  if (d > 35) result.push(...colorGrips(stops, start, tip, (next) => [[[...p, 'stops'], next]]))
  return result
}
