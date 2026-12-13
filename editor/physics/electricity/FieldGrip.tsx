import { NodeGrip } from '../../canvas/GripPrimitives'
import type { FieldShape } from '../../canvas/gizmo-shapes'

export function FieldGrip({ shape, z }: { shape: FieldShape; z: number }) {
  switch (shape.kind) {
    case 'particle': {
      const r = Math.max(7, shape.radius * z + 3.5)
      const arrows = <path d={`M${r + 3},0h8l-3,-3m3,3l-3,3M${-r - 3},0h-8l3,-3m-3,3l3,3`} className="part-line" />
      return (
        <g transform={`rotate(${shape.angle ?? 0})`}>
          <circle r={r + 4} className="handle-target" />
          <circle
            r={r}
            className="part-outline"
            strokeDasharray={shape.positive || shape.negative ? undefined : '7 2'}
          />
          <g className="part-detail">
            {arrows}
            {shape.angle === undefined && <g transform="rotate(90)">{arrows}</g>}
          </g>
        </g>
      )
    }
    case 'rippleHeight':
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <circle className="handle-target" r={10} />
          <line y2={shape.height * z} className="part-guide" />
          <path d="M-9,3Q0,-4 9,3" className="part-line" />
          <NodeGrip r={3.75} />
        </g>
      )
    case 'ripplePitch': {
      const length = shape.length * z
      return (
        <g transform={'rotate(' + shape.angle + ') translate(0 15)'}>
          <path className="part-guide" d={'M0,-15V4M' + -length + ',-15V4'} />
          <path className="part-line" d={'M0,0H' + -length} />
          <circle className="handle-target" r={10} />
          <NodeGrip r={3.75} />
        </g>
      )
    }
    case 'vectorTrail':
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <circle className="handle-target" r={11} />
          <line x1={-shape.length * z} className="part-guide part-detail" />
          <path className="part-line" d="M0,-7V7M-10,0H0" />
          <NodeGrip r={3.25} />
        </g>
      )
    case 'vector': {
      const w = shape.length * z,
        head = Math.max(10, Math.min(shape.head * z, 24))
      return (
        <g transform={`rotate(${shape.angle})`}>
          <g className="part-detail">
            <circle cx={-w} r={w} className="part-guide" />
            <path d={`M${-w - 6},0H4M${-w},-7v14`} className="part-guide" />
            <path d={`M${-w},0h${w * 0.7}`} className="part-line" />
            <path d="M-1,10v9l-3,-3m3,3l3,-3M-1,-10v-9l-3,3m3,-3l3,3" className="part-line" />
          </g>
          <path
            d={`M2,0L${-head},${-head * 0.48}L${-head * 0.73},0L${-head},${head * 0.48}Z`}
            className="orbit-head"
          />
          <circle r={Math.max(13, head * 0.85)} className="handle-target" />
        </g>
      )
    }
    case 'axis':
      return (
        <g transform={`rotate(${shape.angle})`}>
          <line x1={-shape.length * z} x2={8} className="part-guide part-detail" />
          <path d="M-1,-6L6,0L-1,6M5,-6L12,0L5,6" className="part-line" />
          <circle cx={4} r={12} className="handle-target" />
        </g>
      )
    case 'region':
      if (shape.sector) {
        const { x, y, d } = shape.sector
        return (
          <path
            d={d}
            transform={'scale(' + z + ') translate(' + -x + ' ' + -y + ')'}
            className="part-outline"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="5 3"
          />
        )
      }
      return (
        <polygon
          points={shape.corners.map(({ x, y }) => x * z + ',' + y * z).join(' ')}
          className="part-outline"
          strokeDasharray="5 3"
        />
      )
    case 'parallelArrow': {
      const w = shape.length * z
      return (
        <g transform={'rotate(' + -shape.angle + ')'}>
          <path d={'M' + -w + ',0H0'} className="part-guide part-detail" />
          <g className="part-detail">
            <path d="M-3,-10Q3,0 -3,10M-7,-8L-3,-11L-1,-6M-7,8L-3,11L-1,6" className="part-line" />
          </g>
          <circle r={11} className="handle-target" />
          <path d="M-8,-5L2,0L-8,5L-6,0Z" className="control-surface" />
        </g>
      )
    }
    case 'momentNeedle': {
      const r = shape.radius * z,
        theta = shape.angle
      return (
        <g transform={'rotate(' + -(theta ?? 90) + ')'}>
          <circle r={Math.max(10, r + 3)} className="handle-target" />
          <circle r={r + 2} className="part-outline" strokeDasharray={theta === null ? '4 3' : undefined} />
          {theta !== null && (
            <g className="part-detail">
              <line x1={-r * 0.75} x2={r + 2} className="part-line" />
              <NodeGrip r={3} x={r + 2} />
              <path
                d={
                  'M' +
                  r +
                  ',-8L' +
                  (r + 4) +
                  ',-11L' +
                  (r + 5) +
                  ',-6M' +
                  r +
                  ',8L' +
                  (r + 4) +
                  ',11L' +
                  (r + 5) +
                  ',6'
                }
                className="part-line"
              />
            </g>
          )}
          {theta === null && <path className="part-line part-detail" d="M-4,0H4M0,-4V4" />}
        </g>
      )
    }
    case 'fieldCell': {
      const r = Math.min(14, Math.max(5, shape.size * z * 0.5 + 2))
      return (
        <>
          <circle r={Math.max(r + 2, 8)} className="handle-target" />
          <circle
            r={r}
            strokeDasharray={shape.visible ? undefined : '2 2'}
            className={'part-outline' + (shape.visible ? ' part-detail' : '')}
          />
          {!shape.visible && (
            <g className="part-detail">
              {shape.dot ? (
                <circle r={r * 0.6} className="glyph" />
              ) : (
                <path d="M-3,-3L3,3M-3,3L3,-3" className="part-line" />
              )}
            </g>
          )}
        </>
      )
    }
    case 'fieldSign':
      return (
        <g transform="translate(0 -1)" className="orbit-knob">
          <circle r={11} className="handle-target" />
          <NodeGrip r={7} />
          {shape.direction === 'out' ? (
            <circle r={2} className="glyph" />
          ) : shape.direction === 'into' ? (
            <path d="M-3,-3L3,3M3,-3L-3,3" strokeWidth={1.5} strokeLinecap="round" className="glyph-line" />
          ) : (
            <text textAnchor="middle" y={4} fontSize={11} className="glyph">
              ?
            </text>
          )}
        </g>
      )
    case 'wire': {
      const r = (shape.length * z) / 2
      return (
        <g transform={`rotate(${shape.angle})`}>
          <path d={`M${-r},-4H${r}M${-r},4H${r}`} className="part-line orbit-stroke" />
          <line x1={-r} x2={r} className="part-hit" />
          <path d="M-3,-9L0,-13L3,-9M-3,9L0,13L3,9" className="part-detail part-line" />
        </g>
      )
    }
    case 'wireEnd':
      return (
        <g transform={`rotate(${shape.angle})`}>
          <circle r={12} className="handle-target" />
          <path d="M-6,-5H0V5H-6" className="part-line" />
          <NodeGrip r={3.75} />
        </g>
      )
    case 'current': {
      const r = (shape.length * z) / 2
      return (
        <g transform={`rotate(${shape.angle})`}>
          <line x1={-r} x2={r} className="part-hit" />
          <path d={`M${-r},0H${r}l-8,4m8,-4l-8,-4`} className="part-line" />
          <path d={`M${r},-8H${-r}l8,4m-8,-4l8,-4`} className="part-line part-detail" />
        </g>
      )
    }
  }
}
