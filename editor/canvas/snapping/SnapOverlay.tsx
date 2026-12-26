import { t as tr } from '../../../src/i18n/index'
import { edgePath } from '../../../src/graphics/snap/edges'
import type { Snap } from '../../../src/graphics/snap/pick'

const accent = '#f24822'
export function snapCaption(s: Snap) {
  const [a, b] = s.contacts.map((c) => c.target)
  if (s.kind === 'intersection')
    return (
      tr('교점 · {0}', (a.id === b.id ? [a] : [a, b]).map((t) => (t.id.startsWith('@') ? t.label : t.id)).join(' × '))
    )
  if (s.kind === 'vertex') return tr('꼭짓점 · {0}', a.label)
  return a.label
}
/** Red alignment guides are in document space. The mark and its
 * white keyline keep the same apparent size at every zoom. */
export function SnapOverlay({ snap, z, label }: { snap: Snap; z: number; label?: string }) {
  const { at, contacts, kind } = snap
  const paths = contacts.map(
    ({ target, edge }) => target.path ?? (edge ? edgePath(edge) : target.edges.map(edgePath).join('')),
  )
  const crossing = kind === 'intersection'
  return (
    <g
      pointerEvents="none"
      data-point-snap={kind}
      data-snap-targets={contacts.map((c) => c.target.id).join(' ')}
      aria-label={label ?? snapCaption(snap)}
      fill="none"
      stroke={accent}
    >
      {[...new Set(paths)].map((d, i) =>
        d ? (
          <g key={i}>
            <path d={d} opacity={0.14} strokeWidth={5 / z} />
            <path d={d} strokeWidth={1.2 / z} />
          </g>
        ) : null,
      )}
      <g transform={'translate(' + at.x + ' ' + at.y + ') scale(' + 1 / z + ')'} strokeLinecap="round">
        <circle r={crossing ? 6.25 : 4.6} fill="white" strokeWidth={1.5} />
        {crossing ? (
          <path d="M-2.5-2.5L2.5 2.5M-2.5 2.5L2.5-2.5" strokeWidth={1.5} />
        ) : (
          <circle r={1.65} fill={accent} stroke="none" />
        )}
      </g>
    </g>
  )
}
