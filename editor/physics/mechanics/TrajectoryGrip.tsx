import type { TrajectoryShape } from '../../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'
export function TrajectoryGrip({ shape: s, z }: { shape: TrajectoryShape; z: number }) {
  switch (s.kind) {
    case 'timeArc':
      return (
        <g transform={`scale(${z}) translate(${-s.x} ${-s.y})`}>
          <path className="part-hit" vectorEffect="non-scaling-stroke" d={s.d} />
          <path className="part-line traced-path" vectorEffect="non-scaling-stroke" d={s.d} />
        </g>
      )
    case 'timeBend': {
      const sign = s.bend < 0 ? -1 : 1
      const cy = -sign * s.radius * z,
        grip = sign * (21 + s.arm * z)
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <line className="part-guide" y2={-s.bend * z} />
          {s.radius > 0 && Math.abs(cy) < 450 && (
            <g className="part-detail">
              <line className="part-guide" y2={cy} />
              <path d={'M-5,' + cy + 'h10m-5,-5v10'} className="part-line" />
            </g>
          )}
          <line className="part-line" y2={grip} />
          <g transform={'translate(0 ' + grip + ') scale(1 ' + -sign + ')'}>
            <circle className="handle-target" r={13} />
            <circle r={9.5} className="control-surface" />
            <path d="M-6,4Q0,-7 6,4 M0,-1V-6 M-2,-4L0,-6L2,-4" className="glyph-line" />
          </g>
        </g>
      )
    }
    case 'timeHeight': {
      const dy = (s.rise < 0 ? 1 : -1) * (s.radius * z + 20)
      return (
        <>
          <line className="part-guide" x2={-s.sway * z} y2={s.rise * z} />
          <line className="part-line" y2={dy} />
          <g transform={'translate(0 ' + dy + ')'}>
            <circle r={12} className="handle-target" />
            <circle r={8.5} className="control-surface" />
            {s.axis === 'xy' ? (
              <path
                className="glyph-line"
                d="M0,-5V5M-5,0H5M-1.6,-3.2L0,-5L1.6,-3.2M3.2,-1.6L5,0L3.2,1.6M1.6,3.2L0,5L-1.6,3.2M-3.2,1.6L-5,0L-3.2,-1.6"
              />
            ) : (
              <path
                transform={s.axis === 'x' ? 'rotate(90)' : undefined}
                className="glyph-line"
                d="M-3,-1L0,-4L3,-1M-3,1L0,4L3,1"
              />
            )}
          </g>
        </>
      )
    }
    case 'timeEnd': {
      const d = s.radius ? s.radius * z + 17 : 0
      return (
        <g transform={'rotate(' + (s.first ? 180 - s.angle : -s.angle) + ')'}>
          {d > 0 && <line x2={d} className="part-guide" pointerEvents="none" />}
          <g transform={'translate(' + d + ' 0)'}>
            <circle r={11} className="handle-target" />
            <NodeGrip r={5.4} />
            {s.first ? (
              <circle className="glyph" r={2} />
            ) : (
              <path className="glyph-line" d="M-1.4,-2.7L1.8,0L-1.4,2.7" />
            )}
            <path d="M-5,-9V-16M-5,9V16" className="part-line part-detail" />
          </g>
        </g>
      )
    }
    case 'timeSample': {
      const r = Math.max(6, s.radius * z + 2)
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <circle r={Math.max(10, r)} className="handle-target" />
          {s.heading ? (
            <path className="part-outline" d={`M${r},0L${-r},${-r * 0.8}L${-r * 0.5},0L${-r},${r * 0.8}Z`} />
          ) : (
            <circle r={r} className="part-outline" />
          )}
          <path className="part-detail part-guide" d={`M${-r - 26},0H${r + 26}`} />
          <g className="part-detail">
            <path className="part-line" d={`M${-r - 4},-3l-3,3 3,3 M${r + 4},-3l3,3 -3,3`} />
          </g>
          {s.peak && <path d={`M-5,${-r - 3}l5,-3 5,3`} className="part-line" />}
        </g>
      )
    }
    case 'timeRadius':
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <line className="part-guide" x2={18} pointerEvents="none" />
          <TrackGrip x={18} />
        </g>
      )
    case 'timeContact': {
      const arm = s.radius * z * 2 + 22
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <g pointerEvents="none">
            <path d={'M0,-9V9 M0,0 H' + arm} className="part-guide" />
            <circle r={2.75} className="control-surface" />
          </g>
          <g transform={'translate(' + arm + ' 0)'}>
            <circle className="handle-target" r={12} />
            <circle r={8.5} className="control-surface" />
            <path className="glyph-line" d="M-2,-5 Q4,0 -2,5 M-2,-2L-2,-5H1 M-2,2L-2,5H1" />
          </g>
        </g>
      )
    }
    case 'timeVector':
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <path className="part-hit" d={'M0,0H' + -Math.abs(s.length) * z} />
          <path className="part-line" d={'M0,0H' + -Math.abs(s.length) * z} />
          <circle className="handle-target" r={10} />
          <path d="M-6,-6L7,0L-6,6L-3,0Z" className="control-surface" />
        </g>
      )
  }
}
