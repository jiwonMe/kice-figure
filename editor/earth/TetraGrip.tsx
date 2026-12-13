import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { TetraShape } from '../canvas/gizmo-shapes'

export function TetraGrip({ shape: s, z }: { shape: TetraShape; z: number }) {
  switch (s.kind) {
    case 'tetraTile':
      return (
        <>
          <g transform={'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'}>
            <path d={s.path} vectorEffect="non-scaling-stroke" className="part-outline" />
          </g>
          <circle r={Math.max(6, z * s.radius)} className="handle-target" />
          <circle r={z * s.radius + 1.7} className="part-line part-detail" />
        </>
      )
    case 'tetraOxygen':
      return (
        <>
          {s.peers.map(({ x, y }, i) => (
            <line key={i} x2={x * z} y2={y * z} className="part-guide" />
          ))}
          <circle r={Math.max(8, s.r * z)} className="handle-target" />
          <circle className="part-line" r={s.r * z + 1.5} />
          <NodeGrip r={4.6} />
          {s.peers.length > 1 && <circle r={1.9} className="glyph" />}
        </>
      )
    case 'tetraRepeat':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line className="part-guide" y1={(-s.span * z) / 2} y2={(s.span * z) / 2} />
          <line className="part-guide" x2={16} />
          <g transform="translate(17)">
            <circle r={12} className="handle-target" />
            <path className="control-surface" d="M-6,-6L0,0L-6,6L-2,6L4,0L-2,-6Z" />
            <path className="part-line" d="M3,-5L8,0L3,5" />
          </g>
        </g>
      )
    case 'tetraPitch':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <path className="part-guide" d={'M-14,0H6M0,0V' + s.length * z + 'h-14'} />
          <TrackGrip />
          <path className="part-line part-detail" d="M7,-3L10,0L7,3M-7,-3L-10,0L-7,3" />
        </g>
      )
  }
}
