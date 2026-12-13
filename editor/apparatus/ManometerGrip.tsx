import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { ManometerShape } from '../canvas/gizmo-shapes'

export function ManometerGrip({ shape: s, z }: { shape: ManometerShape; z: number }) {
  const r = (s.width * z) / 2
  switch (s.kind) {
    case 'liquidLevel':
      return (
        <>
          <g className="part-detail">
            <line y1={-s.up * z} y2={s.down * z} className="part-guide" />
            <path d={'M-5,' + -s.up * z + 'h10M-5,' + s.down * z + 'h10'} className="part-line" />
            {s.peer && (
              <>
                <path d={'M0,0H' + s.peer.x * z + 'V' + s.peer.y * z} className="part-guide" />
                <path
                  transform={'translate(' + [s.peer.x * z, s.peer.y * z] + ')'}
                  d="M-3,-9L0,-12L3,-9M-3,9L0,12L3,9"
                  className="part-line"
                />
              </>
            )}
          </g>
          <line x1={-r} x2={r} className="part-hit" />
          <line x1={-r - 4} x2={r + 4} className="part-line" />
          <circle r={11} className="handle-target" />
          <path d="M-5,0Q-5,-2 0,-8Q5,-2 5,0A5,5 0 1,1 -5,0Z" className="control-surface" />
          <path d="M-2,1Q-2,2.5 0,2.5" fill="none" className="glyph-line" />
        </>
      )
    case 'tubeMouth':
      return (
        <>
          <circle r={11} className="handle-target" />
          {s.rim ? (
            <ellipse rx={Math.max(7, r * 1.2)} ry={3.2} className="control-surface" />
          ) : (
            <TrackGrip angle={90} />
          )}
          <path d="M-3,-7L0,-10L3,-7M-3,7L0,10L3,7" className="part-line part-detail" />
        </>
      )
    case 'tubeSpan':
      return (
        <>
          <line x2={s.other * z} className="part-guide part-detail" />
          <path d="M-8,-3L-11,0L-8,3M8,-3L11,0L8,3" className="part-line part-detail" />
          <TrackGrip />
        </>
      )
    case 'tubeBore':
      return (
        <>
          <line x1={-r * 2} className="part-guide" />
          <line x1={-r * 2} x2={-r * 2} y1={-5} y2={5} className="part-line" />
          <TrackGrip />
        </>
      )
    case 'tubeBend':
      return (
        <>
          <path
            className="part-guide part-detail"
            d={'M' + -r + ',' + -s.depth * z + 'A' + [r, s.depth * z, 0, 0, 0, r, -s.depth * z]}
          />
          <path className="part-line" d="M-10,-2Q0,2 10,-2" />
          <circle r={11} className="handle-target" />
          <NodeGrip />
        </>
      )
  }
}
