import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { StateShape } from '../canvas/gizmo-shapes'

export function StateGrip({ shape: s, z }: { shape: StateShape; z: number }) {
  switch (s.kind) {
    case 'stateNode': {
      const r = Math.min(9, Math.max(4.25, z * s.radius + 1.3))
      return (
        <>
          {s.linked.map((v, i) => (
            <line key={i} x2={v.x * z} y2={v.y * z} className="part-guide part-detail" />
          ))}
          <circle r={Math.max(11, r + 2)} className="handle-target" />
          <NodeGrip r={r} />
          <circle r={Math.max(1.65, r * 0.47)} className="glyph" />
        </>
      )
    }
    case 'axisCross': {
      const half = (s.length * z) / 2
      const x = s.offset * z
      const y = s.side * 17
      return (
        <g transform={s.horizontal ? undefined : 'rotate(-90)'}>
          <path className="part-hit" d={'M' + -half + ',0H' + half} style={{ strokeWidth: 9 }} />
          <path className="part-line" d={'M' + -half + ',0H' + half + 'M' + x + ',0V' + y} />
          {s.stops.map((stop, i) => (
            <path key={i} className="part-guide part-detail" d={'M' + (x - 7) + ',' + stop * z + 'h14'} />
          ))}
          <g transform={'translate(' + x + ' ' + y + ')'}>
            <TrackGrip angle={90} />
            <path className="part-line" d="M-3,6L0,9L3,6M-3,-6L0,-9L3,-6" />
          </g>
        </g>
      )
    }
    case 'plotSide': {
      const half = (s.length * z) / 2,
        sign = s.sign
      return (
        <g transform={s.horizontal ? undefined : 'rotate(90)'}>
          <path className="part-hit" d={'M' + -half + ',0H' + half} style={{ strokeWidth: 10 }} />
          <path className="part-line" d={'M' + -half + ',0H' + half} />
          <path
            className="part-guide part-detail"
            d={'M' + -half + ',0v' + -sign * s.offset * z + 'M' + half + ',0v' + -sign * s.offset * z}
          />
          <g transform={'translate(0 ' + sign * 12 + ')'}>
            <TrackGrip angle={90} />
            <path className="part-line part-detail" d="M-3,6L0,9L3,6M-3,-6L0,-9L3,-6" />
          </g>
        </g>
      )
    }
    case 'axisFoot':
      return (
        <g transform={s.horizontal ? undefined : 'rotate(-90)'}>
          {s.stops ? (
            <>
              <line
                y1={Math.min(0, ...s.stops) * z}
                y2={Math.max(0, ...s.stops) * z}
                className="part-hit"
                style={{ strokeWidth: 8 }}
              />
              <line
                y1={Math.min(0, ...s.stops) * z}
                y2={Math.max(0, ...s.stops) * z}
                className="part-guide part-detail"
              />
              {s.stops.slice(0, 64).map((v, i) => (
                <circle key={i} cy={v * z} r={5.5} fill="none" className="part-line part-detail" />
              ))}
              <circle className="handle-target" r={10} />
            </>
          ) : (
            <line y2={s.span * z} className="part-guide part-detail" />
          )}
          <TrackGrip />
        </g>
      )
    case 'axisOrigin':
      return (
        <>
          <circle r={10} className="handle-target" />
          <path d="M-5,0H10M0,5V-10" className="part-line" />
          <NodeGrip r={3.25} />
        </>
      )
    case 'plotCut': {
      // Keep the controls in screen pixels as the graph zooms. Rotate only
      // the local drag direction, so a vertical break reads like its horizontal peer.
      const half = (s.length * z) / 2
      return (
        <g transform={s.horizontal ? 'rotate(-90)' : undefined}>
          {s.mode === 'position' ? (
            <>
              <line x1={-half} x2={half} className="part-guide part-detail" />
              <rect
                x={-Math.min(half, 30)}
                y={-10}
                width={Math.min(half * 2, 60)}
                height={20}
                rx={7}
                className="handle-target"
              />
              <path d="M-12,-5 Q-6,-10 0,-5 T12,-5 L12,5 Q6,10 0,5 T-12,5 Z" className="control-surface" />
              <path d="M-8,0 Q-4,-4 0,0 T8,0 M-4,-10L0,-14L4,-10 M-4,10L0,14L4,10" className="part-line" />
            </>
          ) : s.mode === 'waves' ? (
            <>
              <rect x={-13} y={-9} width={26} height={18} rx={8} className="handle-target" />
              <rect x={-11} y={-6} width={22} height={12} rx={5} className="control-surface" />
              <path d="M-8,0 Q-6,-6 -4,0 T0,0 T4,0 T8,0" className="part-line" />
              <path d="M-14,-3L-17,0L-14,3 M14,-3L17,0L14,3" className="part-line part-detail" />
            </>
          ) : (
            <TrackGrip angle={s.mode === 'height' ? 90 : 0} />
          )}
        </g>
      )
    }
    case 'axisBreak':
      return (
        <g transform={s.horizontal ? undefined : 'rotate(-90)'}>
          <circle r={11} className="handle-target" />
          <path
            d={s.slashes ? 'M-4,7L0,-7M0,7L4,-7' : 'M-2,-7C5,-2 -9,2 -2,7M2,-7C9,-2 -5,2 2,7'}
            className="part-line"
          />
          <path d="M-8,-3L-11,0L-8,3M8,-3L11,0L8,3" className="part-line part-detail" />
        </g>
      )
    case 'pathArrow':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle r={10} className="handle-target" />
          <path d="M-6.5,-5L6.5,0L-6.5,5L-4,0Z" className="orbit-head" />
          <path className="part-detail part-line" d="M-13,-3L-16,0L-13,3M12,-3L15,0L12,3" />
        </g>
      )
  }
}
