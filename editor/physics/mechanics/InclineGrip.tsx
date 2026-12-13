import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'
import type { InclineShape } from '../../canvas/gizmo-shapes'
export function InclineGrip({ shape: s, z }: { shape: InclineShape; z: number }) {
  const rotate = 'rotate(' + -s.angle + ')'
  switch (s.kind) {
    case 'slopeContact': {
      const w = (s.w * z) / 2
      return (
        <g transform={rotate}>
          <g transform={'translate(' + -w * s.value + ' 12)'} className="part-detail">
            <line className="part-guide" x1={-w} x2={w} />
            {[-w, 0, w].map((x, i) => (
              <NodeGrip key={i} x={x} r={2.9} />
            ))}
          </g>
          <g transform="translate(0 13)">
            <circle className="handle-target" r={9} />
            <path className="control-surface" d="M0,-6L6,4H-6Z" />
            <circle className="glyph" r={1.4} cy={1} />
          </g>
        </g>
      )
    }
    case 'slopeBody':
    case 'slopeStrip': {
      const mode = s.kind === 'slopeStrip' ? 'rail' : s.mode
      return (
        <>
          <path
            transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}
            className="part-outline"
            vectorEffect="non-scaling-stroke"
            d={s.d}
          />
          <g className="part-detail" transform={mode === 'rope' ? 'rotate(90)' : rotate}>
            <g transform={'translate(0,' + (s.kind === 'slopeStrip' ? 0 : (s.h * z) / 2 + 9) + ')'}>
              <path className="part-line" d="M-14,0H14M-10,-3L-14,0L-10,3M10,-3L14,0L10,3" />
              {mode === 'air' && <path d="M0,-9V9" className="part-line" />}
            </g>
          </g>
        </>
      )
    }
    case 'slopeWheel': {
      const r = s.r * z
      return (
        <>
          <line x2={s.dx * z} y2={s.dy * z} className="part-guide" />
          <circle r={Math.max(7, r)} className="part-outline" />
          <circle r={Math.max(9, r + 3)} className="handle-target" />
          {s.contact < 0.999 * s.r && <circle className="part-guide part-detail" r={s.contact * z} />}
          <NodeGrip r={3.75} />
          <g className="part-detail" transform={'rotate(28)'}>
            <path
              className="part-line"
              d={'M' + (-r - 3) + ',0A' + [r + 3, r + 3, 0, 0, 1, 0, -r - 3] + 'l-4,-3m4,3l-4,3'}
            />
          </g>
        </>
      )
    }
    case 'slopeCut':
      return (
        <g transform={rotate}>
          <circle className="handle-target" r={12} />
          <circle className="control-surface" r={6} />
          <path d="M-4,0 C-3,-5 1,4 4,0M7,-3L10,0L7,3" className="glyph-line" />
        </g>
      )
    case 'slopeGrade':
      return (
        <g transform={rotate}>
          <circle r="13" className="handle-target" />
          <circle r="9" className="control-surface" />
          <path className="glyph-line" d="M-5,3L5,-4M-5,3H5M1,2.8A5,5 0 0,0 0,-.1" />
        </g>
      )
    case 'slopeNode':
      return (
        <g transform={rotate}>
          <circle r={Math.max(11, s.r * z)} className="handle-target" />
          <circle r={Math.max(5, s.r * z + 2)} fill="none" className="part-line" />
          <path className="part-line part-detail" d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" />
        </g>
      )
    case 'slopeSize':
      return (
        <g transform={rotate}>
          {s.mode === 'radius' ? (
            <>
              <line x2={-s.value * z} className="part-guide" />
              <circle r={11} className="handle-target" />
              <NodeGrip />
            </>
          ) : s.mode === 'force' ? (
            <>
              <circle r={12} className="handle-target" />
              <path d="M-7,-5L5,0L-7,5L-4,0Z" className="control-surface" />
            </>
          ) : (
            <>
              <TrackGrip />
              <path className="part-line part-detail" d="M-7,-2L-10,0L-7,2M7,-2L10,0L7,2" />
            </>
          )}
        </g>
      )
  }
}
