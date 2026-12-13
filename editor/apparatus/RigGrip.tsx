import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { RigShape } from '../canvas/gizmo-shapes'

function Lift() {
  return <path className="part-line" d="M-3,-8L0,-11L3,-8M-3,8L0,11L3,8" />
}
export function RigGrip({ shape: s, z }: { shape: RigShape; z: number }) {
  switch (s.kind) {
    case 'surfaceCharge':
      return (
        <>
          <g className="part-detail">
            {s.sites.map((q, i) => (
              <circle key={i} className="part-guide" cx={q.x * z} cy={q.y * z} r={8} />
            ))}
            <path transform={'rotate(' + -s.normal + ')'} className="part-line" d="M10,0H16l-3,-3m3,3l-3,3" />
          </g>
          <circle r={12} className="handle-target" />
          <NodeGrip r={6.5} />
          <path d={'M-3,0H3' + (s.positive ? 'M0,-3V3' : '')} className="part-line" />
        </>
      )
    case 'hanger':
      return (
        <>
          <g className="part-detail">
            <line x2={s.dx * z} y2={s.dy * z} className="part-guide" />
            <Lift />
            {s.peer && (
              <g transform={'translate(' + [s.peer.x * z, s.peer.y * z] + ')'}>
                <line y2={-s.peer.length * z} className="joint-path" />
                <Lift />
              </g>
            )}
          </g>
          <circle r={10} className="handle-target" />
          <path d="M-7,0H7" className="part-line" />
          <circle cy={-3} r={3.4} className="control-surface" />
        </>
      )
    case 'coilPitch':
      return (
        <>
          <g className="part-detail">
            <line x1={s.left * z} x2={s.right * z} className="part-guide" />
            {Array.from({ length: s.turns }, (_, i) => {
              const x = (i - (s.turns > 1 ? 1 : 0)) * s.pitch * z
              return <path key={i} d={'M' + [x, -4] + 'v8'} className="part-line" />
            })}
          </g>
          <circle r={11} className="handle-target" />
          <path className="control-surface" d="M-6,3Q-3,-10 0,0Q3,10 6,-3L6,2Q3,13 0,4Q-3,-5 -6,8Z" />
        </>
      )
    case 'standHook':
      return (
        <>
          <line x1={-s.left * z} x2={s.right * z} className="part-guide part-detail" />
          <path d="M-10,-3L-13,0L-10,3M10,-3L13,0L10,3" className="part-line part-detail" />
          <circle r={12} className="handle-target" />
          <path d="M-5,-5H5V0H-5Z" className="control-surface" />
          <path className="part-line" d="M0,0V2C10,7 -4,13 -4,6" />
        </>
      )
    case 'clamp':
      return (
        <>
          <g className="part-detail">
            <line y1={-s.up * z} y2={s.down * z} className="part-guide" />
            <Lift />
          </g>
          <circle r={13} className="handle-target" />
          <path className="control-surface" d="M-7,-5H2L7,0L2,5H-7L-10,0Z" />
          <path d="M-5,-2H1M-5,2H1" className="glyph-line" />
        </>
      )
    case 'pulleyRim': {
      const r = s.radius * z
      return (
        <>
          <circle cy={-r} r={r} className="part-line orbit-stroke" />
          <path d={'M0,0V' + -r + 'H' + r} className="part-guide part-detail" />
          <circle r={11} className="handle-target" />
          <circle r={6} className="control-surface" />
          {s.linked ? (
            <path d="M-2,3V-3L-4,-1M2,-3V3L4,1" fill="none" className="glyph-line" />
          ) : (
            <path d="M-3,0H3" className="glyph-line" />
          )}
        </>
      )
    }
    case 'springEnd': {
      const r = Math.max(8, s.width * z * 0.55)
      return (
        <>
          <g className="part-detail">
            <path d={'M' + -r + ',0V' + -s.travel * z + 'h' + 2 * r + 'V0'} className="part-guide" />
            <g transform={'translate(' + (r + 6) + ' 0)'}>
              <Lift />
            </g>
          </g>
          <rect x={-r - 3} y={-9} height={18} width={r * 2 + 6} className="handle-target" />
          <path d={'M' + -r + ',-4V0H' + r + 'V-4'} className="part-line" />
          <path d="M-6,0Q0,9 6,0Z" className="control-surface" />
        </>
      )
    }
    case 'platform':
      return (
        <>
          <path d={'M0,0h' + -s.width * z + 'v-5'} className="part-guide" />
          <path d="M-8,0H0V-5" className="part-line" />
          <TrackGrip />
        </>
      )
    case 'scalePanel':
      return (
        <>
          <rect
            className="part-outline"
            x={-(s.movable ? 0.5 : 1) * s.width * z}
            y={(-s.height * z) / 2}
            width={s.width * z}
            height={s.height * z}
            rx={3}
          />
          {s.movable ? (
            <g className="part-detail">
              <path d="M-7,0H7M0,-7V7" className="part-line" />
              <NodeGrip r={3} />
            </g>
          ) : (
            <TrackGrip />
          )}
        </>
      )
    case 'magnetSplit':
      return (
        <g transform={s.vertical ? undefined : 'rotate(90)'}>
          <line x1={(-s.span * z) / 2} x2={(s.span * z) / 2} className="part-line" />
          <line x1={(-s.span * z) / 2} x2={(s.span * z) / 2} className="part-hit" />
          <circle r={11} className="handle-target" />
          <circle r={6.5} className="control-surface" />
          <path d="M-2,3V-3L-4,-1M2,-3V3L4,1" strokeWidth={1.2} fill="none" className="glyph-line" />
        </g>
      )
    case 'endCap':
      return (
        <g transform={s.horizontal ? 'rotate(90)' : undefined}>
          <ellipse rx={(s.width * z) / 2} ry={s.arc * z} cy={s.arc * z} className="part-line orbit-stroke" />
          <g className="part-detail">
            <Lift />
          </g>
          <circle r={10} className="handle-target" />
          <NodeGrip />
        </g>
      )
  }
}
