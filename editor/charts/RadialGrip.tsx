import { NodeGrip, TrackGrip, RotationGrip } from '../canvas/GripPrimitives'
import type { RadialShape } from '../canvas/gizmo-shapes'

export function RadialGrip({ shape: s, z }: { shape: RadialShape; z: number }) {
  switch (s.kind) {
    case 'ringSlice':
    case 'ringGuide':
      return (
        <g transform={'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'}>
          <path
            className="part-hit"
            d={s.d}
            vectorEffect="non-scaling-stroke"
            style={{ pointerEvents: s.kind === 'ringSlice' ? 'fill' : 'stroke', strokeWidth: 11 }}
          />
          <path
            className={s.kind === 'ringSlice' ? 'part-outline' : 'part-line traced-path'}
            d={s.d}
            vectorEffect="non-scaling-stroke"
            style={{ pointerEvents: 'none' }}
          />
        </g>
      )
    case 'ringSeam':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line className="part-line" x1={-s.length * z} x2={s.offset} />
          <g transform={'translate(' + s.offset + ' 0)'}>
            {s.role === 'start' ? (
              <RotationGrip />
            ) : (
              <>
                <circle className="handle-target" r={10} />
                <NodeGrip r={4.42} />
                <path className="part-line part-detail" d="M-3,-7L-1,-10L2,-8M-3,7L-1,10L2,8" />
              </>
            )}
          </g>
        </g>
      )
    case 'ringBand':
      return (
        <>
          <path
            className="part-line traced-path"
            d={s.d}
            vectorEffect="non-scaling-stroke"
            transform={'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'}
          />
          <g transform={'rotate(' + s.angle + ')'}>
            <line x1={-s.value * z} className="part-guide part-detail" />
            {s.inner ? (
              <>
                <circle className="handle-target" r={9} />
                <NodeGrip r={4.7} />
                <circle r={1.8} className="glyph" />
              </>
            ) : (
              <TrackGrip />
            )}
            <path d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" className="part-line part-detail" />
          </g>
        </>
      )
    case 'ringThickness':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <path className="part-guide" d={'M0,0H' + s.width * z} />
          <circle className="handle-target" r={10} />
          <path className="control-surface" d="M-4,0L0,-4L4,0L0,4Z" />
        </g>
      )
    case 'ringGuideTip':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle className="handle-target" r={10} />
          {s.start ? <NodeGrip r={4} /> : <path className="control-surface" d="M-5,-5L5,0L-5,5L-2,0Z" />}
        </g>
      )
  }
}
