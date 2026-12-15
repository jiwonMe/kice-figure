import { TrackGrip, NodeGrip } from '../canvas/GripPrimitives'
import type { GlassShape } from '../canvas/gizmo-shapes'

export function GlassGrip({ shape: s, z }: { shape: GlassShape; z: number }) {
  switch (s.kind) {
    case 'cupStem':
      return (
        <>
          <path className="part-guide part-detail" d={'M0,0v' + s.height * z} />
          <circle className="handle-target" r={13} />
          <rect className="control-surface" x={-8.5} y={-10} width={17} height={20} rx={6} />
          <path
            className="glyph-line"
            d={
              s.stir
                ? 'M2,-6V3M2,3a3 1.8 0 1 1 -6,0a3 1.8 0 1 1 6,0M1,-5H3V-2H1Z'
                : 'M-1.5,1V-5a1.5 1.5 0 0 1 3,0V1a2.8 2.8 0 1 1 -3,0ZM0,3V-2M3,-4h1M3,-1h1'
            }
          />
        </>
      )
    case 'cupTip':
      return (
        <>
          <circle className="handle-target" r={11} />
          <NodeGrip r={6} />
          <path
            className="glyph-line"
            d={s.stir ? 'M-3,1Q0,4 3,1L3,-3' : 'M0,-3V3M-2,1L0,3L2,1'}
            style={s.immersed ? undefined : { stroke: '#e56923' }}
          />
        </>
      )
    case 'cupReading':
      return (
        <>
          <path className="part-guide part-detail" d={'M-18,' + s.high * z + 'V' + s.low * z} />
          <circle className="handle-target" cx={-20} r={12} />
          <path className="control-surface" d="M-3,0L-13,-6H-24A3,3 0 0 0 -27,-3V3A3,3 0 0 0 -24,6H-13Z" />
          <path className="glyph-line" d="M-22,0H-14" />
        </>
      )
    case 'glassGraduations':
      return (
        <g transform={'scale(' + s.side + ',1) translate(14,0)'}>
          <path className="part-guide part-detail" d={'M0,' + -s.h * z * 0.26 + 'v' + s.h * z} />
          <circle r={12} className="handle-target" />
          <rect className="control-surface" x={-5.5} y={-9} width={11} height={18} rx={3} />
          <path className="glyph-line" d="M-5,-5h7M-5,-2.5h4M-5,0h7M-5,2.5h4M-5,5h7" />
        </g>
      )
    case 'glassClamp':
      return (
        <>
          <line className="part-guide" x2={s.width * z} />
          <circle className="handle-target" r={12} />
          <NodeGrip r={6.5} />
          <path d="M-4,0H4M0,-4V4" className="glyph-line" strokeWidth={1.5} />
        </>
      )
    case 'glassBody':
      return (
        <path
          transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}
          className="part-outline"
          d={s.d}
          vectorEffect="non-scaling-stroke"
        />
      )
    case 'glassLevel': {
      const a = s.bed ? -1 : 1,
        r = s.r * z,
        d = s.depth * z
      return (
        <>
          <ellipse className="part-line liquid-edge" cx={a * r} rx={r} ry={d} pointerEvents="none" />
          <ellipse className="part-hit" cx={a * r} rx={r} ry={d} style={{ strokeWidth: 9 }} />
          <path className="part-guide part-detail" d={'M0,' + s.high * z + 'V' + s.low * z} />
          {s.peer !== undefined && (
            <line className="part-guide part-detail" x2={s.peer * z} style={{ stroke: 'var(--alignment)' }} />
          )}
          <g transform={'translate(' + -a * 15 + ',0)'}>
            <circle className="handle-target" r={12} />
            <line x2={a * 15} className="part-line" />
            {s.bed ? (
              <g>
                <path className="control-surface" d="M-7,-4H7L4,5H-4Z" />
                <circle className="glyph" cx={-2} r={1.2} />
                <circle cx={2} className="glyph" r={1.2} />
              </g>
            ) : (
              <path className="control-surface" d="M0,-7Q5,-1 5,1A5,5 0 1 1 -5,1Q-5,-1 0,-7Z" />
            )}
            <path className="part-line part-detail" d="M-3,-10L0,-13L3,-10M-3,10L0,13L3,10" />
          </g>
        </>
      )
    }
    case 'glassRim':
      return (
        <>
          <path
            className="part-guide part-detail"
            d={'M' + -s.width * z * 0.5 + ',0h' + s.width * z + 'M0,0V' + s.dy * z}
          />
          <TrackGrip angle={90} y={-6} />
        </>
      )
    case 'glassDepth':
      return (
        <>
          <ellipse cy={-s.depth * z} rx={s.r * z} ry={s.depth * z} className="part-line" pointerEvents="none" />
          <path className="part-guide part-detail" d={'M0,0V' + -s.depth * z * 2} />
          <circle className="handle-target" r={10} />
          <NodeGrip />
        </>
      )
    case 'glassWidth':
      return (
        <>
          <path className="part-guide part-detail" d={'M0,0H' + -s.r * z * (s.wall ? -1 : 2)} />
          <path className="part-line" pointerEvents="none" d={'M0,' + (-s.h * z) / 2 + 'v' + s.h * z} />
          {s.wall ? (
            <g>
              <circle className="handle-target" r={10} />
              <path className="control-surface" d="M0,-5V5L7,0Z" />
            </g>
          ) : (
            <TrackGrip />
          )}
        </>
      )
    case 'glassBase':
      return (
        <>
          <path className="part-guide part-detail" d={'M0,0V' + -s.h * z} />
          <ellipse cy={-s.depth * z} rx={s.r * z} ry={s.depth * z} className="part-line" pointerEvents="none" />
          <TrackGrip angle={90} y={4} />
        </>
      )
    case 'glassBed':
      return (
        <>
          <circle className="part-guide part-detail" r={s.size * z * 0.5} />
          <circle className="handle-target" r={11} />
          <g className="control-surface">
            <ellipse rx={5} ry={3.1} cy={-3.6} />
            <ellipse rx={4} ry={2.4} cx={-4} cy={2.3} />
            <ellipse rx={3.5} ry={3} cx={4.4} cy={2} />
          </g>
        </>
      )
    case 'glassTap':
      return (
        <>
          <path className="part-guide part-detail" d={'M0,' + s.high * z + 'V' + s.low * z} />
          <rect
            x={Math.min(s.left, s.right) * z}
            width={Math.abs(s.right - s.left) * z}
            height={s.size * z}
            y={-s.size * z * 0.5}
            className="part-outline"
          />
          <circle className="handle-target" r={11} />
          <path className="control-surface" d="M-6,-5L6,5V-5L-6,5Z" />
        </>
      )
    case 'glassLift':
      return (
        <>
          <path className="part-guide" d={'M0,0V' + s.lift * z} />
          <circle r={12} className="handle-target" />
          <path className="part-line" d={'M' + -s.w * z * 0.5 + ',0h' + s.w * z} pointerEvents="none" />
          <path className="control-surface" d="M-5,-3H-2V-8H2V-3H5L0,5Z" />
        </>
      )
    case 'glassRuler':
      return (
        <>
          <path className="part-guide" d={'M0,' + -s.height * z * 0.5 + 'v' + s.height * z} />
          <path className="part-guide part-detail" d={'M0,0H' + -s.offset * z} />
          <TrackGrip />
        </>
      )
  }
}
