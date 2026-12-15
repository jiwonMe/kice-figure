import { useMemo, type PointerEvent, type MouseEvent } from 'react'
import { borderHitIndex } from '../../../src/maps/boundaries/hit'
import type { ProjectedEdge } from '../../../src/maps/boundaries/network'
import type { Studio } from '../useMapStudio'

export type EdgePress = (event: PointerEvent<SVGGraphicsElement>, edge: ProjectedEdge, frame: number) => void
type Props = {
  width: number
  height: number
  edges: ProjectedEdge[]
  frame: number
  u: number
  press: EdgePress
  s: Studio
}

export function EdgeTargets({ width, height, edges, frame, u, press, s }: Props) {
  const b = s.border
  const dense = edges.length > 350
  const hit = useMemo(
    () => (dense ? borderHitIndex(edges, width, height) : undefined),
    [dense, edges, width, height],
  )
  const map = useMemo(() => new Map(edges.map((q) => [q.id, q])), [edges])
  const invisible = useMemo(
    () =>
      edges
        .filter(b.hidden)
        .map((q) => q.d)
        .join(''),
    [edges, b.hidden],
  )
  const selected = useMemo(() => new Set(b.edges), [b.edges])
  const ink = useMemo(() => b.edges.map((id) => map.get(id)?.d ?? '').join(''), [b.edges, map])
  const over = selected.has(b.hot) ? undefined : map.get(b.hot)
  function nearest(e: MouseEvent<SVGGraphicsElement>, radius: number) {
    const matrix = e.currentTarget.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    return hit?.(p.x, p.y, radius * u)
  }
  function context(e: MouseEvent<SVGGraphicsElement>, edge?: ProjectedEdge) {
    if (e.ctrlKey && e.button === 0) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    if (edge && !selected.has(edge.id)) b.choose(edge.id, e.shiftKey || e.ctrlKey || e.metaKey)
  }
  return (
    <>
      <g fill="none" pointerEvents="none">
        {invisible && (
          <path
            d={invisible}
            stroke="#5e879f"
            strokeWidth="1"
            strokeDasharray="3 3"
            strokeOpacity=".55"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {ink && (
          <path
            d={ink}
            data-edge-selection="true"
            stroke="#0d99ff"
            strokeWidth="6"
            strokeOpacity=".28"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {over && (
          <path
            d={over.d}
            stroke="#168aec"
            strokeWidth="4"
            strokeOpacity=".35"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </g>
      {hit ? (
        <rect
          width={width}
          height={height}
          fill="transparent"
          data-border-index={edges.length}
          style={{ cursor: over || b.hot ? 'pointer' : 'default' }}
          onPointerMove={(e) => b.hover(nearest(e, 5)?.id ?? '')}
          onPointerLeave={() => b.hover('')}
          onPointerDown={(e) => {
            const edge = nearest(e, e.pointerType === 'touch' ? 11 : 5)
            if (edge) press(e, edge, frame)
          }}
          onContextMenu={(e) => context(e, nearest(e, 5))}
        />
      ) : (
        edges.map((q) => (
          <path
            key={q.id}
            d={q.d}
            className="mb-hit"
            data-border={q.id}
            data-active={selected.has(q.id) || undefined}
            fill="none"
            stroke="transparent"
            strokeWidth={9}
            vectorEffect="non-scaling-stroke"
            pointerEvents="stroke"
            onPointerEnter={() => b.hover(q.id)}
            onPointerDown={(e) => press(e, q, frame)}
            onContextMenu={(e) => context(e, q)}
          >
            <title>{b.title(q.id)}</title>
          </path>
        ))
      )}
    </>
  )
}
