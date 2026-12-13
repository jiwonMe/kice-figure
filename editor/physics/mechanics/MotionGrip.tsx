import type { MotionShape } from '../../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'
import { coilPath } from '../../../src/physics/mechanics/motion-body'

export function MotionGrip({ shape, z }: { shape: MotionShape; z: number }) {
  switch (shape.kind) {
    case 'soundMouth':
      return (
        <g transform={'scale(' + shape.sign + ' 1)'}>
          <circle r={9} className="handle-target" />
          <path d="M-4,-4L4,0L-4,4Z" className="control-surface" />
          <path d={'M0,' + (-shape.aperture * z) / 2 + 'V' + (shape.aperture * z) / 2} className="part-line" />
          <path d="M7,-3L10,0L7,3" className="part-line part-detail" />
        </g>
      )
    case 'soundArc':
      return (
        <>
          <g transform={'scale(' + z + ') translate(' + -shape.x + ' ' + -shape.y + ')'}>
            <path vectorEffect="non-scaling-stroke" d={shape.d} className="part-hit" />
            <path vectorEffect="non-scaling-stroke" d={shape.d} className="part-line traced-path" />
          </g>
          {shape.primary && (
            <>
              <circle r={9} className="handle-target" />
              <NodeGrip r={3.75} />
            </>
          )}
          <path className="part-line part-detail" d="M7,-3L11,0L7,3M-7,-3L-11,0L-7,3" />
        </>
      )
    case 'soundSpread':
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <line x1={-shape.radius * z} className="part-guide" />
          <circle r={10} className="handle-target" />
          <path className="control-surface" d="M-3,-4L3,-4L0,4Z" />
          <path className="part-line part-detail" d="M-6,-11Q4,0 -6,11" />
        </g>
      )
    case 'track': {
      const w = (shape.length * z) / 2
      return (
        <>
          <line x1={-w} x2={w} className="part-hit" />
          <line x1={-w} x2={w} className="part-line orbit-stroke" />
          <path d={'M' + -w + ',-4v8M' + w + ',-4v8'} className="part-line part-detail" />
        </>
      )
    }
    case 'sliderBody': {
      const r = (shape.width * z) / 2
      return (
        <>
          <g transform={'scale(' + z + ')'}>
            {shape.paths.map((d, i) => (
              <path d={d} key={i} className="part-outline" vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <rect
            x={-r}
            y={(-shape.height * z) / 2}
            width={r * 2}
            height={shape.height * z}
            className="handle-target"
          />
          <g className="part-detail" transform={'translate(0 ' + ((shape.height * z) / 2 + 7) + ')'}>
            <path
              className="part-line"
              d={'M' + -r + ',0h' + 2 * r + 'l-4,-3m4,3l-4,3M' + -r + ',0l4,-3m-4,3l4,3'}
            />
          </g>
        </>
      )
    }
    case 'contact':
      return (
        <g transform={shape.side === 'top' ? 'rotate(90)' : undefined}>
          <circle r={12} className="handle-target" />
          <NodeGrip r={8} />
          <path
            className="glyph-line"
            strokeWidth={1.4}
            fill="none"
            d="M-2,-3H-3A3,3 0 0,0 -3,3H-2M2,-3H3A3,3 0 0,1 3,3H2M-3,0H3"
          />
        </g>
      )
    case 'motionArrow': {
      const len = Math.abs(shape.length) * z
      const a = (shape.vertical ? -90 : 0) + (shape.length < 0 ? 180 : 0)
      return (
        <g transform={'rotate(' + a + ')'}>
          <line x1={-len} x2={6} className="part-hit" />
          <circle r={11} className="handle-target" />
          <line x1={-len} x2={0} className="part-line" />
          <path className="part-line" d={shape.inward ? 'M' + (-len + 7) + ',-4l-7,4l7,4' : 'M-7,-4L0,0L-7,4'} />
          <NodeGrip />
          <line x1={-len} x2={18} className="part-detail part-guide" />
        </g>
      )
    }
    case 'lift':
      return (
        <>
          <path d="M0,0V-17" className="part-guide" />
          <g transform="translate(0 -17)">
            <circle r={11} className="handle-target" />
            <NodeGrip />
            <path d="M-3,-7L0,-10L3,-7M-3,7L0,10L3,7" className="part-line part-detail" />
          </g>
        </>
      )
    case 'motionInterval':
    case 'wall': {
      const w = shape.width * z,
        h = shape.height * z
      return (
        <>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} className="part-outline" />
          {shape.kind === 'wall' ? (
            <TrackGrip x={((shape.left ? 1 : -1) * w) / 2} />
          ) : (
            <>
              <line x1={-w / 2} x2={w / 2} className="part-hit" />
              <path d={'M' + -w / 2 + ',0h' + w} className="part-guide" />
            </>
          )}
        </>
      )
    }
    case 'trackTick': {
      const h = shape.length * z
      return (
        <>
          <line x2={shape.skew * z} y2={h} className="part-hit" style={{ strokeWidth: 12 }} />
          <line x2={shape.skew * z} y2={h} className="part-line" />
          <NodeGrip y={h > 0 ? h : 0} r={3.1} />
        </>
      )
    }
    case 'spring': {
      const w = (shape.length * z) / 2,
        r = shape.radius * z
      if (shape.d)
        return (
          <>
            <g transform={'scale(' + z + ') translate(' + [-shape.x!, -shape.y!] + ')'}>
              <path d={shape.d} className="part-hit" vectorEffect="non-scaling-stroke" />
              <path d={shape.d} className="part-line orbit-stroke" vectorEffect="non-scaling-stroke" />
            </g>
            <g transform={'rotate(' + shape.angle + ')'}>
              <TrackGrip y={-r} angle={90} />
            </g>
          </>
        )
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <rect x={-w} y={-r - 3} width={w * 2} height={r * 2 + 6} className="handle-target" />
          <path d={coilPath({ x: -w, y: 0 }, { x: w, y: 0 }, r, shape.coils)} className="part-line orbit-stroke" />
          <TrackGrip y={-r} angle={90} />
        </g>
      )
    }
    case 'length':
      return <TrackGrip angle={shape.vertical ? 90 : 0} />
    case 'turn': {
      const r = shape.radius * z
      const d = 'M' + -r + ',' + -r + 'a' + r + ',' + r + ',0,1,1,0,' + 2 * r
      return (
        <>
          <path d={d} className="part-hit" />
          <path d={d} className="part-line orbit-stroke" />
          <line x1={-r} className="part-guide part-detail" />
          <NodeGrip />
        </>
      )
    }
  }
}
