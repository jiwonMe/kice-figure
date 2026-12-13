import type { ApparatusShape } from '../canvas/gizmo-shapes'
import { TrackGrip } from '../canvas/GripPrimitives'

export function ApparatusGrip({ shape: s, z }: { shape: ApparatusShape; z: number }) {
  switch (s.kind) {
    case 'deviceBody':
      return (
        <>
          <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
            <path d={s.d} className="part-outline" vectorEffect="non-scaling-stroke" />
          </g>
          <circle r={9} className="handle-target" />
          <path className="part-detail part-line" d="M-5,0H5M0,-5V5" />
        </>
      )
    case 'deviceDepth':
      return (
        <>
          <line x1={-s.dx * z} y1={-s.dy * z} className="part-guide" />
          <circle r={11} className="handle-target" />
          <g transform={'rotate(' + (Math.atan2(s.dy, s.dx) * 180) / Math.PI + ')'}>
            <path className="control-surface" d="M-6,-4H1L7,0L1,4H-6L-2,0Z" />
            <path className="part-line part-detail" d="M9,-3L12,0L9,3M-9,-3L-12,0L-9,3" />
          </g>
        </>
      )
    case 'deviceEdge':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <TrackGrip />
          <path d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" className="part-detail part-line" />
        </g>
      )
    case 'cablePlug':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle r={12} className="handle-target" />
          <circle r={7.5} className="part-guide part-detail" />
          <circle r={5} className="control-surface" />
          {s.linked ? (
            <path className="glyph-line" strokeWidth={1.3} d="M-2,-1.7H1V1.7H-2M1,0H3.8" />
          ) : (
            <circle className="glyph" r={1.8} />
          )}
        </g>
      )
  }
}
