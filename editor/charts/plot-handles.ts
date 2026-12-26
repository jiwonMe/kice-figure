import { t } from '../../src/i18n/index'
import type { PlotSeriesMark } from '../../src/types'
import type { Handle } from '../canvas/gizmo'
import type { Scale } from '../render'
import type { Path, RecordNode } from '../model'

type Channel = { field: string; project: (value: number) => number; read: (at: number) => number }

// The shorthand "x" binds both the field and the scale named x. Keep fixed
// display offsets out of the underlying data, also for reversed and log scales.
function channel(ref: PlotSeriesMark['x'], find: (key: string) => Scale | undefined): Channel | undefined {
  const r = typeof ref === 'string' ? { field: ref, scale: ref } : ref
  if (!r || typeof r !== 'object' || !('field' in r) || typeof r.field !== 'string') return
  const field = r.field
  const { scale, offset = 0, mult = 1, band } = r as RecordNode
  if (typeof offset !== 'number' || typeof mult !== 'number' || !mult || band !== undefined) return
  if (scale === undefined) return { field, project: (v) => v * mult + offset, read: (n) => (n - offset) / mult }
  const s = find(scale)
  if (!s?.invert) return
  return { field, project: (v) => s(v) * mult + offset, read: (n) => s.invert!((n - offset) / mult) }
}

export function plotHandles(
  m: PlotSeriesMark,
  rows: RecordNode[],
  path: Path,
  find: (name: string) => Scale | undefined,
  ox: number,
  oy: number,
  d: string | undefined,
  z: number,
) {
  const a = channel(m.x, find),
    b = channel(m.y, find)
  if (!a || !b || a.field === b.field) return []
  const points = rows.flatMap((row, i) => {
    const u = row[a.field],
      v = row[b.field]
    if (!Number.isFinite(u) || !Number.isFinite(v)) return []
    const x = a.project(u),
      y = b.project(v)
    if (!Number.isFinite(x) || !Number.isFinite(y)) return []
    const moved = (dx: number, dy: number) => {
      const X = dx ? a.read(x + dx) : u,
        Y = dy ? b.read(y + dy) : v
      if (!Number.isFinite(X) || !Number.isFinite(Y)) return row
      const precise = (n: number) => Number(n.toPrecision(11))
      return { ...row, [a.field]: dx ? precise(X) : u, [b.field]: dy ? precise(Y) : v }
    }
    return [{ i, x, y, u, v, moved }]
  })
  const out: Handle[] = []
  if (d && points.length > 1) {
    const { x, y } = points[0]
    out.push({
      x: x + ox,
      y: y + oy,
      label: t('계열 전체 이동'),
      cursor: 'move',
      visual: { kind: 'curveTrace', motion: 'move', d, x, y, dense: points.length > 40 },
      drag: (dx, dy, shift) => {
        if (shift) {
          if (Math.abs(dx) >= Math.abs(dy)) dy = 0
          else dx = 0
        }
        const values = [...rows]
        for (const p of points) values[p.i] = p.moved(dx, dy)
        return [[path, values]]
      },
    })
  }
  for (const [j, { x, y, u, v, i, moved }] of points.entries()) {
    const neighbor = points[j + 1] ?? points[j - 1]
    const dense = !!neighbor && Math.hypot(x - neighbor.x, y - neighbor.y) * z < 15
    out.push({
      x: ox + x,
      y: oy + y,
      cursor: 'move',
      label: t('데이터 {0}번 점', (i + 1)),
      visual: { kind: 'curveKnot', index: i, smooth: !!m.points, dense, data: { x: u, y: v } },
      drag: (dx, dy) => [[[...path, i], moved(dx, dy)]],
    })
  }
  return out
}
