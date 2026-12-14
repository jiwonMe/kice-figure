import type { RelationPick } from '../../../src/math/relations/edit'
import { useMotionPosition } from '../motion-position'
import { RelationAction, useRelations, type RelationProps } from './RelationAction'

type Props = Pick<RelationProps, 'source' | 'output' | 'mark' | 'preview' | 'apply'> & {
  parts: RelationPick
  z: number
  opened: boolean
  set: (v: boolean) => void
}

export function EdgeRelations({ parts, z, opened, set, ...rest }: Props) {
  const { ids, label, rule } = parts
  const { output, source } = rest
  const info = useRelations(source, ids, rule)
  const points = ids.map((id) => output.inspection.points[id]).filter(Boolean)
  const xs = points.map((p) => p.x)
  const center = points.length
    ? { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: Math.min(...points.map((p) => p.y)) }
    : undefined
  const width = Math.min(218, Math.max(117, 76 + label.length * 7))
  const { bar, placement: p } = useMotionPosition(center, source, output, z, width, 'relations')
  if (!p) return null
  return (
    <div
      ref={bar}
      className="mc-motion-bar mc-edge-relations"
      style={{ left: p.left, top: p.top, width }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <RelationAction
        {...rest}
        ids={ids}
        summary={label}
        state={{ ...info, width, opened, set }}
        offset={p.offset}
        side={p.side}
        align={p.align}
      />
    </div>
  )
}
