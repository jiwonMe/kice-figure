import { NodeGrip, TrackGrip } from './GripPrimitives'
import type { ProfileShape } from './gizmo-shapes'

export function ProfileGrip({ shape: s, z }: { shape: ProfileShape; z: number }) {
  switch (s.kind) {
    case 'bedLine':
      return <>
        <g transform={'scale('+z+') translate('+-s.x+' '+-s.y+')'}>
          <path d={s.d} className="part-hit" vectorEffect="non-scaling-stroke" style={{strokeWidth:8}}/>
          <path d={s.d} className="part-line traced-path" vectorEffect="non-scaling-stroke"/>
        </g>
        <g className="part-detail" style={{pointerEvents:'none'}}>
          <path d="M-4 -7L0 -11L4 -7M-4 7L0 11L4 7" className="part-line"/>
        </g>
      </>
    case 'bedEnd':
      return <g transform={s.right?'scale(-1 1)':undefined}>
        <circle r={10} className="handle-target"/>
        <path d="M0 0L-8 -4V4Z" className="control-surface"/>
        <path d="M-9 -7L-6 -10L-3 -7M-9 7L-6 10L-3 7" className="part-line"/>
      </g>
    case 'inkGrip': {
      const length = s.extent * z
      if (s.mode === 'origin')
        return (
          <g transform={'rotate(' + -s.angle + ')'}>
            <circle r={11} className="handle-target" />
            <NodeGrip r={6} />
            <path d="M-9 0H9M0-9V9" className="part-line" />
            <circle className="glyph" r={1.85} />
          </g>
        )
      if (s.mode === 'angle')
        return (
          <g transform={'rotate(' + -s.angle + ')'}>
            <line x1={-length} className="part-guide" />
            <circle className="handle-target" r={12} />
            <NodeGrip r={4.7} />
            <path d="M5 -11Q10 0 5 11M1 -10L5 -11L6 -7M1 10L5 11L6 7" className="part-line" />
          </g>
        )
      return (
        <g transform={'rotate(' + ((s.mode === 'pitch' ? 180 : 90) - s.angle) + ')'}>
          <g style={{ pointerEvents: 'none' }}>
            <line x1={-length} className="part-guide" />
            {Array.from({ length: (s.count ?? 1) - 1 }, (_, i) => (
              <line
                key={i}
                x1={-(i + 1) * s.value * z}
                x2={-(i + 1) * s.value * z}
                y1={-3}
                y2={3}
                className="part-line"
              />
            ))}
          </g>
          <circle r={12} className="handle-target" />
          <path d="M0 -8V8M-8 0H8M-5 -3L-8 0L-5 3M5 -3L8 0L5 3" stroke="white" strokeWidth={4} fill="none" />
          <path d="M0 -8V8M-8 0H8M-5 -3L-8 0L-5 3M5 -3L8 0L5 3" className="part-line" />
        </g>
      )
    }
    case 'gradientStop': {
      const x = -s.dx * z,
        y = -s.dy * z
      return (
        <>
          <g transform={'translate(' + [x, y] + ')'} style={{ pointerEvents: 'none' }}>
            {s.outline ? (
              <path
                transform={'scale(' + s.value * z + ') translate(' + [-s.outline.x, -s.outline.y] + ')'}
                vectorEffect="non-scaling-stroke"
                d={s.outline.d}
                className="part-guide"
              />
            ) : (
              s.radial && <ellipse rx={s.rx * s.value * z} ry={s.ry * s.value * z} className="part-guide" />
            )}
            <line
              x1={s.radial ? 0 : x}
              y1={s.radial ? 0 : y}
              x2={s.radial ? s.rx * z : -x}
              y2={-y}
              className="part-line"
            />
            <circle cx={s.radial ? 0 : x} cy={s.radial ? 0 : y} r={4.5} fill={s.start} stroke="currentColor" />
            {s.radial && <circle cx={s.rx * z} r={4.5} fill={s.end} stroke="currentColor" />}
          </g>
          <circle className="handle-target" r={12} />
          {s.radial ? (
            <path d="M-5,0L0,-6L5,0L0,6Z" className="control-surface" />
          ) : (
            <>
              <NodeGrip r={7} />
              <circle r={4.5} fill={s.end} />
            </>
          )}
        </>
      )
    }
    case 'contourPath':
      return (
        <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
          {!s.filled && <path d={s.d} className="part-hit" vectorEffect="non-scaling-stroke" />}
          <path
            d={s.d}
            className={s.filled ? 'part-outline' : 'part-line traced-path'}
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )
    case 'signalProbe': {
      const r = Math.min(8, Math.max(4.75, z * s.radius + 1.5))
      return (
        <>
          <line y2={s.span * z} className="part-detail part-guide" />
          <circle r={r + 6} className="handle-target" />
          <NodeGrip r={r} />
          <circle className="glyph" r={2.3} />
          <g className="part-detail" transform={'rotate(' + s.angle + ')'}>
            <path className="part-line" d="M-10,-3L-13,0L-10,3M10,-3L13,0L10,3" />
          </g>
        </>
      )
    }
    case 'curveAdd':
      return (
        <>
          <circle r={7} className="handle-target" />
          <circle className="control-surface" r={3.25} style={{ opacity: 0.85 }} />
          <path className="glyph-line" strokeWidth={1.1} d="M-2,0H2M0,-2V2" />
        </>
      )
    case 'curveCenter':
      return (
        <>
          <circle r={9} className="handle-target" />
          <circle r={4.7} className="control-surface" />
          <path className="glyph-line" strokeWidth={1.25} d="M-3,0H3M0,-3V3" />
        </>
      )
    case 'curveTrace':
      return (
        <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
          <path
            d={s.d}
            className="part-hit"
            style={s.dense ? { strokeWidth: 9 } : undefined}
            vectorEffect="non-scaling-stroke"
          />
          <path d={s.d} className="part-line traced-path" vectorEffect="non-scaling-stroke" />
        </g>
      )
    case 'curveKnot':
      return (
        <g className={s.dense ? 'dense-sample' : undefined}>
          <circle r={s.dense ? 5 : 10} className="handle-target" />
          {s.smooth ? (
            <NodeGrip r={4.25} />
          ) : (
            <path d="M0,-5.25L5.25,0L0,5.25L-5.25,0Z" className="control-surface" />
          )}
        </g>
      )
    case 'curveTangent':
      return (
        <>
          <line x1={-s.dx * z} y1={-s.dy * z} className="part-line" style={{ pointerEvents: 'none' }} />
          <circle r={10} className="handle-target" />
          <NodeGrip r={3.45} />
        </>
      )
    case 'waveHeight':
      return (
        <g transform={s.sign < 0 ? 'rotate(180)' : undefined}>
          <line y2={-s.height * z} className="part-guide" />
          <path d={'M-4,' + -s.height * z + 'h8'} className="part-line" />
          <TrackGrip angle={90} />
          <path className="part-detail part-line" d="M-3,10L0,13L3,10M-3,-10L0,-13L3,-10" />
        </g>
      )
    case 'wavePeriod':
      return (
        <g transform={s.sign < 0 ? 'rotate(180)' : undefined}>
          <line x1={-s.length * z} className="part-line" />
          <line x1={-s.length * z} x2={-s.length * z} y1="-4" y2="4" className="part-line" />
          <TrackGrip />
          <path
            className="part-detail part-line"
            d={
              'M' +
              -s.length * z +
              ',0q' +
              [s.length * z * 0.25, -14, s.length * z * 0.5, 0] +
              't' +
              [s.length * z * 0.5, 0]
            }
          />
        </g>
      )
    case 'waterParticle':
      return (
        <>
          <circle r={11} className="handle-target" />
          <g className="part-detail">
            <ellipse cx={s.dx * z} cy={s.dy * z} rx={s.rx * z} ry={s.ry * z} className="part-line" />
            <path d={'M0,0L' + [s.dx * z, s.dy * z]} className="part-guide" />
          </g>
          <NodeGrip r={4.75} />
          <path d="M-10,-3L-13,0L-10,3M10,-3L13,0L10,3" className="part-line part-detail" />
        </>
      )
    case 'sounding':
      return (
        <>
          {s.length !== undefined && (
            <g>
              <line y2={s.length * z} className="part-hit" />
              <line y2={s.length * z} className="part-line" />
              <path d={'M-4,' + s.length * z + 'h8'} className="part-line" />
            </g>
          )}
          {s.tree && (
            <path
              className="part-outline"
              d={
                'M0,' +
                -s.tree.height * z +
                'l' +
                [s.tree.width * z * 0.48, s.tree.height * z * 0.73] +
                'h' +
                -s.tree.width * z * 0.96 +
                'Z'
              }
            />
          )}
          <circle r={10} className="handle-target" />
          <path d="M0,-6L5,-1L0,5L-5,-1Z" className="control-surface" />
          <path className="part-detail part-line" d="M9,-3L12,0L9,3M-9,-3L-12,0L-9,3" />
        </>
      )
  }
}
