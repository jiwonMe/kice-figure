import type { NaturalShape } from '../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'

export function NaturalGrip({ shape: s, z }: { shape: NaturalShape; z: number }) {
  if (s.kind === 'naturalKnot')
    return (
      <>
        <circle r={6.5} className="handle-target" />
        <NodeGrip r={3} />
      </>
    )
  if (s.kind === 'naturalItem')
    return (
      <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
        <path
          className="part-hit"
          d={s.d}
          style={{ pointerEvents: 'all', strokeWidth: 6 }}
          vectorEffect="non-scaling-stroke"
        />
        <path className="part-outline" d={s.d} pointerEvents="none" vectorEffect="non-scaling-stroke" />
      </g>
    )
  if (s.kind === 'naturalSpread') {
    const x = s.dx * z,
      y = s.dy * z,
      n = s.count - 2
    return (
      <>
        <line className="part-guide" x1={-x} y1={-y} x2={x * Math.max(n, 0)} y2={y * Math.max(n, 0)} />
        <circle r={11} className="handle-target" />
        <g transform={'rotate(' + (Math.atan2(y, x) * 180) / Math.PI + ')'}>
          <path className="part-line" d="M-8,-5V5M8,-5V5M-8,0H8" />
          <NodeGrip r={3.75} />
        </g>
      </>
    )
  }
  const turn = 'rotate(' + s.angle + ')'
  if (s.kind === 'naturalCount')
    return (
      <g transform={turn}>
        <path className="part-guide" d={'M' + -s.offset * z + ',0H15'} />
        <g transform="translate(15)">
          <circle r={12} className="handle-target" />
          <path className="control-surface" d="M0,-7L7,0 0,7 -7,0Z" />
          <path className="glyph-line" strokeWidth={1.4} d="M-3,0H3M0,-3V3" />
        </g>
      </g>
    )
  if (s.kind === 'naturalAxis') {
    const l = s.other * z * 0.5
    return (
      <g transform={turn}>
        <path className="part-line" d={'M0,' + -l + 'V' + l} pointerEvents="none" />
        <path className="part-guide part-detail" d={'M0,0H' + -s.size * z} />
        <TrackGrip />
      </g>
    )
  }
  if (s.kind === 'treeCrown')
    return (
      <g transform={turn}>
        <path className="part-guide" d={'M-10,0H' + s.width * z} />
        <g transform="translate(-9)">
          <circle className="handle-target" r={11} />
          <path d="M-5,-5V5L4,0Z" className="control-surface" />
          <path d="M-1,-8V-14M-4,-11L-1,-14L2,-11M-1,8V14M-4,11L-1,14L2,11" className="part-line part-detail" />
        </g>
      </g>
    )
  return (
    <g transform={turn}>
      <g transform="translate(-12)">
        <line className="part-guide" x2={12} />
        <circle r={11} className="handle-target" />
        <NodeGrip r={7} />
        <path d="M-4,0Q-2,-5 0,0T4,0" strokeWidth={1.4} fill="none" className="glyph-line" />
      </g>
    </g>
  )
}
