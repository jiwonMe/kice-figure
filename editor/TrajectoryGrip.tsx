import type { TrajectoryShape } from './gizmo-shapes'
import { NodeGrip, TrackGrip } from './GripPrimitives'
export function TrajectoryGrip({ shape: s, z }: { shape: TrajectoryShape; z: number }) {
  switch (s.kind) {
    case 'timeArc':
      return (
        <g transform={`scale(${z}) translate(${-s.x} ${-s.y})`}>
          <path className="part-hit" vectorEffect="non-scaling-stroke" d={s.d} />
          <path className="part-line traced-path" vectorEffect="non-scaling-stroke" d={s.d} />
        </g>
      )
    case 'timeHeight': {
      const dy = (s.rise < 0 ? 1 : -1) * (s.radius * z + 20)
      return (
        <>
          <line className="part-guide" x2={-s.sway * z} y2={s.rise * z} />
          <line className="part-line" y2={dy} />
          <g transform={'translate(0 ' + dy + ')'}>
            <circle r={12} className="handle-target" />
            <circle r={8.5} className="control-surface" />
            <path className="glyph-line" d="M-3,-1L0,-4L3,-1M-3,1L0,4L3,1" />
          </g>
        </>
      )
    }
    case 'timeEnd': {
      const d = s.radius ? s.radius * z + 17 : 0
      return (
        <g transform={'rotate(' + (s.first ? 180 - s.angle : -s.angle) + ')'}>
          {d > 0 && <line x2={d} className="part-guide" />}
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
          <circle r={r} className="part-outline" />
          <path className="part-detail part-guide" d={`M${-r - 26},0H${r + 26}`} />
          <g className="part-detail">
            <path className="part-line" d={`M${-r - 4},-3l-3,3 3,3 M${r + 4},-3l3,3 -3,3`} />
          </g>
          {s.peak && <path d={`M-5,${-r - 3}l5,-3 5,3`} className="part-line" />}
        </g>
      )
    }
    case 'timeRadius':
      return <TrackGrip angle={45} />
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
