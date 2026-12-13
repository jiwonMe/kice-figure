import type { LatticeShape } from '../canvas/gizmo-shapes'
import { TrackGrip } from '../canvas/GripPrimitives'

export function LatticeGrip({ shape: s, z }: { shape: LatticeShape; z: number }) {
  switch (s.kind) {
    case 'latticeSite':
      return (
        <>
          <g className="part-detail">
            {s.neighbours.map(({ x, y }, i) => (
              <line key={i} x2={x * z} y2={y * z} className="part-line" />
            ))}
          </g>
          <circle className="handle-target" r={Math.max(6.5, z * s.r)} />
          <circle className="part-outline" r={z * s.r + 1.8} />
          <path d="M-4,0H4M0,-4V4" className="part-line part-detail" />
        </>
      )
    case 'latticeBond':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line
            className="part-hit"
            style={{ strokeWidth: 10 }}
            x1={(-s.length * z) / 2}
            x2={(s.length * z) / 2}
          />
          <line className="part-line traced-path" x1={(-s.length * z) / 2} x2={(s.length * z) / 2} />
          <circle className="handle-target" r={5} />
        </g>
      )
    case 'latticeWidth':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line className="part-guide" y1={-14 - s.width * z} y2={16} />
          <g transform="translate(0 13)">
            <TrackGrip angle={90} />
          </g>
        </g>
      )
    case 'latticeLayer': {
      const edge = s.stagger ? -16 : 16
      return (
        <g transform={'translate(' + edge + ' 0)'}>
          <path className="part-guide" d={'M' + -edge + ',0H0L' + [-s.dx * z, -s.dy * z] + 'h' + -edge} />
          <path
            className="part-line"
            d={'M-5,' + -s.dy * z + 'h10'}
            transform={'translate(' + -s.dx * z + ' 0)'}
          />
          <circle className="handle-target" r={11} />
          {s.stagger ? (
            <path className="control-surface" d="M-7,0L-2,-4V-2H2V-4L7,0L2,4V2H-2V4Z" />
          ) : (
            <g>
              <path className="control-surface" d="M-7,0L-2,-3L7,-1L2,2Z" />
              <path className="part-line" d="M-7,3L2,5L7,2M-7,-3L-2,-6L7,-4" />
            </g>
          )}
        </g>
      )
    }
    case 'latticeScale':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line className="part-guide part-detail" x1={-z * s.length} x2={18} />
          <g transform="translate(15)">
            <circle className="handle-target" r={11} />
            <circle className="control-surface" r={4.25} />
            <path d="M7,-3L10,0L7,3M-7,3L-10,0L-7,-3" className="part-line" />
          </g>
        </g>
      )
  }
}
