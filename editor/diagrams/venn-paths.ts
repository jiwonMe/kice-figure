import type { SetDiagramMark } from '../../src/types'
import { corner } from '../../src/diagrams/venn-universe'
import type { Universe } from '../../src/diagrams/venn-universe'

type Point = { x: number; y: number }
export function framePath(b: Universe, origin: Point) {
  const x = b.x - origin.x,
    y = b.y - origin.y,
    r = corner(b)
  const w = b.width - 2 * r,
    h = b.height - 2 * r
  const arc = (dx: number, dy: number) => (r ? 'a' + [r, r, 0, 0, 1, dx, dy] : '')
  return (
    'M' +
    [x + r, y] +
    'h' +
    w +
    arc(r, r) +
    'v' +
    h +
    arc(-r, r) +
    'h' +
    -w +
    arc(-r, -r) +
    'v' +
    -h +
    arc(r, -r) +
    'Z'
  )
}
export function areaPaths(m: SetDiagramMark, members: string[], origin: Point) {
  const s = m.sets.find((q) => q.name === members[0])
  const bounds = s
    ? framePath({ x: s.x - s.rx, y: s.y - s.ry, width: 2 * s.rx, height: 2 * s.ry }, origin)
    : framePath(m.universe!, origin)
  const clips = m.sets.map((t) => {
    const arc = 'a' + [t.rx, t.ry, 0, 1, 0] + ','
    const d = 'M' + [t.x - origin.x - t.rx, t.y - origin.y] + arc + [2 * t.rx, 0] + arc + [-2 * t.rx, 0] + 'Z'
    return members.includes(t.name) ? d : bounds + d
  })
  return { clips, bounds }
}
