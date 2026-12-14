import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { SurfaceShape } from '../canvas/gizmo-shapes'
export function SurfaceGrip({ shape: s, z }: { shape: SurfaceShape; z: number }) {
  return (
    <>
      {s.d && (
        <path
          d={s.d}
          className="part-guide part-detail"
          vectorEffect="non-scaling-stroke"
          transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}
        />
      )}
      <circle className="handle-target" r={10} />
      {s.part === 'site' ? (
        <>
          <NodeGrip r={3.7} />
          <circle className="part-line part-detail" r={7.2} strokeDasharray="2 3" />
        </>
      ) : s.part === 'angle' ? (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle r={7.8} className="control-surface" />
          <path className="part-line" d="M-3.7,1a4,4 0 1,1 3,3M-4,-2V1H-1" />
        </g>
      ) : s.part === 'light' ? (
        <>
          <circle r={4.8} className="control-surface" />
          <path
            d="M0,-10V-7M7,-7L5,-5M7,0H10M5,5L7,7M0,7V10M-5,5L-7,7M-7,0H-10M-5,-5L-7,-7"
            className="part-line"
          />
        </>
      ) : s.part === 'opening' ? (
        <>
          <ellipse rx={8} ry={4.5} className="control-surface" />
          <path d="M-5,0Q0,-3 5,0" className="part-line" />
        </>
      ) : s.part === 'phase' ? (
        <>
          <path d="M-7,0l7,-5l7,5l-7,5Z" className="control-surface" />
          <circle r={1.8} className="glyph" />
        </>
      ) : (
        <g transform={'rotate(' + s.angle + ')'}>
          <TrackGrip />
          <path className="part-line part-detail" d="M-7,-2L-9,0L-7,2M7,-2L9,0L7,2" />
        </g>
      )}
    </>
  )
}
