import { NodeGrip } from '../canvas/GripPrimitives'
import type { PrimitiveShape } from '../canvas/gizmo-shapes'

export function PrimitiveGrip({ shape: s, z }: { shape: PrimitiveShape; z: number }) {
  switch (s.kind) {
    case 'resizeSide': {
      if (s.sx && s.sy)
        return (
          <g transform={'scale(' + s.sx + ' ' + s.sy + ')'}>
            <circle r={9} className="handle-target" />
            <path d="M-11,0H0V-11" className="part-line" />
            <NodeGrip r={3.9} />
            <path className="part-line part-detail" d="M-1,8H8V-1M4,4L8,8" />
          </g>
        )
      const span = ((s.sx ? s.h : s.w) * z) / 2
      const reach = Math.max(4, span - 6)
      return (
        <g transform={'rotate(' + (s.sy ? 90 : 0) + ')'}>
          <line y1={-reach} y2={reach} className="part-hit" style={{ strokeWidth: 8 }} />
          <circle r={7} className="handle-target" />
          <path
            className="part-line part-detail"
            d={'M0,' + -span + 'V' + span + ' M-5,-3L-8,0L-5,3M5,-3L8,0L5,3'}
          />
          <rect className="control-surface" width="4" height="11" x="-2" y="-5.5" rx="2" />
        </g>
      )
    }
    case 'lineEnd':
      return (
        <g>
          <circle r={10} className="handle-target" />
          <line x2={s.dx * z} y2={s.dy * z} className="part-line part-detail" />
          <g transform={'rotate(' + s.angle + ')'}>
            <path d="M-2,-8Q6,0 -2,8 M-5,5L-2,8L1,5" className="part-line part-detail" />
            <NodeGrip />
          </g>
        </g>
      )
    case 'fillet': {
      const offset = s.offset * z
      return (
        <g>
          <circle r={8} className="handle-target" />
          <path
            d={'M' + -offset + ',0A' + offset + ',' + offset + ' 0 0,1 0,' + -offset}
            className="part-guide part-detail"
          />
          <NodeGrip r={4.4} />
          <circle r={1.5} fill="currentColor" pointerEvents="none" />
        </g>
      )
    }
    case 'fontScale':
      return (
        <g transform="translate(5 4)">
          <circle r={11} className="handle-target" />
          <rect x={-7} y={-7} width={14} height={14} rx={4} className="control-surface" />
          <path className="part-line" d="M-3.5,-2V-4H3.5V-2M0,-4V4M-2.5,4H2.5" />
        </g>
      )
    case 'colorGrip': {
      const r = s.mode === 'point' ? 4 : 6
      return (
        <g>
          {s.mode === 'radius' && (
            <ellipse className="part-guide" cx={-(s.rx ?? 0) * z} rx={(s.rx ?? 0) * z} ry={(s.ry ?? 0) * z} />
          )}
          {(s.mode === 'start' || s.mode === 'radius') && (
            <g pointerEvents="none">
              <line x2={s.dx * z} y2={s.dy * z} stroke="white" strokeWidth={3} />
              <line x2={s.dx * z} y2={s.dy * z} stroke="currentColor" />
            </g>
          )}
          <circle className="handle-target" r={r + 4} />
          <circle r={r + 1.5} fill="white" stroke="currentColor" strokeWidth={1.5} />
          <circle r={r - 1} fill={s.color} stroke="#0002" />
        </g>
      )
    }
    case 'lightSource':
      return (
        <g>
          <path
            className="part-guide"
            d={'M0,0L' + (0.5 - s.px) * s.width * z + ',' + (0.5 - s.py) * s.height * z}
          />
          <circle r={12} className="handle-target" />
          <circle r={5} className="control-surface" />
          <circle r={2} fill="currentColor" pointerEvents="none" />
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} className="part-line" transform={'rotate(' + 45 * i + ')'} d="M7,0H9" />
          ))}
        </g>
      )
    case 'dashPhase':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <rect x={-15} y={-11} width={30} height={22} rx={7} className="handle-target" />
          <rect x={-11} y={-5} width={22} height={10} rx={5} className="control-surface" />
          <path className="part-line" d="M-7,0H-4M-1,0H2M5,0H7" />
          <path className="part-line part-detail" d="M-15,-4L-19,0L-15,4M15,-4L19,0L15,4" />
        </g>
      )
    case 'symbolRadius':
      return (
        <g>
          {s.circle && (
            <ellipse
              rx={s.rx * z}
              ry={s.ry * z}
              cx={-s.rx * z}
              className="part-line"
              style={{ opacity: 0.85, pointerEvents: 'none' }}
            />
          )}
          <path d={'M' + -s.rx * z + ',0H0'} className="part-guide" />
          <path className="part-hit" d={'M' + -s.rx * z * 0.6 + ',0H0'} />
          <circle cx={-s.rx * z} r={1.9} fill="currentColor" pointerEvents="none" />
          <circle r={10} className="handle-target" />
          <NodeGrip />
          <path d="M-8,-3L-11,0L-8,3M8,-3L11,0L8,3" className="part-line part-detail" />
        </g>
      )
  }
}
