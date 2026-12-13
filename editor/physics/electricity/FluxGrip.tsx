import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'
import type { FluxShape } from '../../canvas/gizmo-shapes'

export function FluxGrip({ shape: s, z }: { shape: FluxShape; z: number }) {
  switch (s.kind) {
    case 'fluxPole':
      return (
        <>
          <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
            <path d={s.d} className="part-outline" vectorEffect="non-scaling-stroke" />
          </g>
          <g transform={'rotate(' + s.angle + ')'}>
            <line x2={s.distance * z} className="part-guide part-detail" />
            <path className="part-detail part-line" d="M8,-3L11,0L8,3M-8,-3L-11,0L-8,3" />
            {s.point ? (
              <>
                <circle className="handle-target" r={11} />
                <NodeGrip r={3.4} />
              </>
            ) : (
              <TrackGrip />
            )}
          </g>
        </>
      )
    case 'fluxEdge':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line y1={(-s.length * z) / 2} y2={(s.length * z) / 2} className="part-detail part-line" />
          <line x2={-s.value * z} className="part-detail part-guide" />
          <TrackGrip />
        </g>
      )
    case 'fluxAnchor':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle className="handle-target" r={8} />
          <NodeGrip r={4.5} />
          <circle className="glyph" r={1.7} />
          <path className="part-detail part-line" d="M7,-3L10,0L7,3M-7,-3L-10,0L-7,3" />
        </g>
      )
  }
}
