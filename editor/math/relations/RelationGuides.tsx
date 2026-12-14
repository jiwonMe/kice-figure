import { useMemo } from 'react'
import { readSource } from '../../../src/math/source'
import { relations, type Relation } from '../../../src/math/relations/spec'
import type { Vec } from '../../../src/math/types'
import type { Output } from '../math-runtime'

const purple = '#9747ff',
  blue = '#0d99ff'
const rad = Math.PI / 180
const length = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
function Edge({ a, b }: { a: Vec; b: Vec }) {
  return (
    <>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={4.5} strokeOpacity={0.18} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={1.2} />
    </>
  )
}
function Badge({ p, text, color }: { p: Vec; text: string; color: string }) {
  return (
    <g transform={'translate(' + p.x + ' ' + p.y + ')'} stroke="none">
      <rect
        x={-5 - text.length * 3.2}
        width={10 + text.length * 6.4}
        y={-8}
        height={16}
        rx={4}
        fill={color}
        stroke="white"
        strokeWidth={0.8}
      />
      <text fill="white" fontFamily="var(--font)" fontWeight={550} fontSize="10.5px" textAnchor="middle" y={3.5}>
        {text}
      </text>
    </g>
  )
}

function Segment({ a, b, rule, index }: { a: Vec; b: Vec; rule: Relation; index: number }) {
  const d = length(a, b)
  if (d < 2) return null
  const color = rule.end != null && Math.floor(rule.end / 2) === index ? blue : purple
  const x = (b.x - a.x) / d,
    y = (b.y - a.y) / d
  // Length and direction symbols stay apart, even if the same segment
  // occurs in a second condition in the opposite direction.
  const direction = rule.kind === 'ParallelConstraint' || rule.kind === 'PerpendicularConstraint'
  const first = rule.ids[index * 2] < rule.ids[index * 2 + 1]
  const t = direction === first ? 0.66 : 0.34
  const at = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  const labelPoint = { x: at.x + y * 14, y: at.y - x * 14 }
  const { kind, row, value } = rule
  const label =
    kind === 'RatioLength'
      ? index === 1
        ? (row.fields.m ?? '1')
        : (row.fields.n ?? String(+value.toPrecision(4)))
      : undefined
  return (
    <g stroke={color}>
      <Edge a={a} b={b} />
      {d > 42 &&
        (label ? (
          <Badge p={labelPoint} text={label} color={color} />
        ) : (
          <g transform={'translate(' + at.x + ' ' + at.y + ') rotate(' + Math.atan2(y, x) / rad + ')'}>
            <path
              strokeWidth={2}
              d={
                kind === 'ParallelConstraint'
                  ? 'M-4 -4L0 0L-4 4M0 -4L4 0L0 4'
                  : kind === 'EqualLength'
                    ? 'M-1.8 -4.5V4.5M1.8 -4.5V4.5'
                    : 'M-3 -5V2H4'
              }
            />
          </g>
        ))}
    </g>
  )
}
function Sector({ a, v, b, color, value }: { a: Vec; v: Vec; b: Vec; color: string; value?: number }) {
  const r = Math.min(22, 0.36 * length(a, v), 0.36 * length(b, v))
  if (r < 2) return null
  const start = Math.atan2(a.y - v.y, a.x - v.x)
  const diff = Math.atan2(b.y - v.y, b.x - v.x) - start
  const sweep = Math.atan2(Math.sin(diff), Math.cos(diff))
  const pt = (theta: number, size = r) => ({ x: v.x + size * Math.cos(theta), y: v.y + size * Math.sin(theta) })
  const l = pt(start),
    q = pt(start + sweep)
  const right = Math.abs(Math.abs(sweep) - Math.PI / 2) < 0.00001
  const d =
    'M' +
    l.x +
    ' ' +
    l.y +
    (right
      ? 'L' + (q.x + l.x - v.x) + ' ' + (q.y + l.y - v.y) + 'L'
      : 'A' + r + ' ' + r + ' 0 0 ' + +(sweep >= 0) + ' ') +
    q.x +
    ' ' +
    q.y
  return (
    <g stroke={color}>
      <Edge a={v} b={a} />
      <Edge a={v} b={b} />
      <path d={d} strokeWidth={1.7} />
      {value !== undefined && r >= 14 && (
        <Badge
          p={pt(start + sweep / 2, r + (right ? 21 : 15))}
          color={color}
          text={String(+(value / rad).toFixed(2)) + '°'}
        />
      )}
    </g>
  )
}

/** Editor-only overlays use screen pixels, including when zoomed. Blue is
 * the side that adapts. Violet is the reference. A dotted line marks the
 * displacement from the last committed diagram during a preview. */
export function RelationGuides({
  view,
  basis,
  selected,
  z,
}: {
  view: Output
  basis: Output
  selected: string[]
  z: number
}) {
  const rules = useMemo(
    () => (view.dsl.includes('---constraints---') ? relations(readSource(view.dsl)) : []),
    [view.dsl],
  )
  if (!selected.length || !rules.length) return null
  const scale = (p: Vec) => ({ x: p.x * z, y: p.y * z })
  return (
    <g
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      pointerEvents="none"
      transform={'scale(' + 1 / z + ')'}
    >
      {rules
        .filter((r) => r.ids.some((k) => selected.includes(k)))
        .map((r) => {
          const nodes = r.ids.map((id) => view.inspection.points[id])
          if (!nodes.every(Boolean)) return null
          const [a, b, c, d, e, f] = nodes.map(scale)
          const moved = r.target && basis.inspection.points[r.target]
          const from = moved && scale(moved),
            to = r.target && scale(view.inspection.points[r.target])
          const first = (r.end ?? 5) < 3
          return (
            <g key={r.row.id} data-relation={r.kind} data-relation-target={r.target}>
              {r.kind === 'FixedAngle' || r.kind === 'EqualAngle' ? (
                <>
                  <Sector
                    a={a}
                    v={b}
                    b={c}
                    color={first ? blue : purple}
                    value={r.kind === 'FixedAngle' ? r.value : undefined}
                  />
                  {d && <Sector a={d} v={e} b={f} color={first ? purple : blue} />}
                </>
              ) : (
                <>
                  <Segment a={a} b={b} index={0} rule={r} />
                  <Segment a={c} b={d} index={1} rule={r} />
                </>
              )}
              {from &&
                to &&
                length(from, to) > 9 &&
                view.inspection.frame?.width === basis.inspection.frame?.width && (
                  <g stroke={blue} strokeWidth={1.25} data-relation-ghost={r.target}>
                    <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeDasharray="3 4" />
                    <circle cx={from.x} cy={from.y} r={4.5} fill="white" strokeOpacity={0.8} />
                  </g>
                )}
            </g>
          )
        })}
    </g>
  )
}
