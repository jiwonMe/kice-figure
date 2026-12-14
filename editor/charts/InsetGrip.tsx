import { FrameCorner } from '../canvas/GripPrimitives'
import type { PlotInsetGrip } from './signal-inset-handles'
export function InsetGrip({ shape: s, z }: { shape: PlotInsetGrip; z: number }) {
  switch (s.part) {
    case 'view':
    case 'region': {
      const width = s.width! * z,
        height = s.height! * z
      const box = { x: -width / 2, y: -height / 2, width, height }
      const source = s.part === 'region'
      return (
        <>
          <rect
            {...box}
            className={source ? 'part-hit' : 'handle-target'}
            style={source ? { strokeWidth: 12 } : undefined}
          />
          <rect
            {...box}
            className="part-outline"
            pointerEvents="none"
            strokeDasharray={source ? '4 3' : undefined}
          />
          {!source && width > 40 && (
            <g className="plot-inset-move" transform={'translate(0 ' + (-height / 2 - 9) + ')'}>
              <rect x={-16} y={-8} width={32} height={18} rx={5} className="handle-target" />
              <rect x={-12} y={-5} width={24} height={10} rx={4} fill="currentColor" pointerEvents="none" />
              <path
                d="M-5 -1.8h.1M0 -1.8h.1M5 -1.8h.1M-5 1.8h.1M0 1.8h.1M5 1.8h.1"
                pointerEvents="none"
                stroke="white"
                strokeWidth={1.7}
                strokeLinecap="round"
              />
            </g>
          )}
        </>
      )
    }
    case 'corner':
      return (
        <>
          <circle r={9} className="handle-target" />
          <FrameCorner />
        </>
      )
    case 'bend':
      return (
        <>
          <circle r={10} className="handle-target" />
          <path d="M0 -5L5 0L0 5L-5 0Z" className="control-surface" />
        </>
      )
    case 'point': {
      const r = Math.max(3.5, (s.radius ?? 0) * z + 1.8)
      return (
        <>
          <circle r={Math.max(8, r + 1.2)} className="handle-target" />
          <circle r={r} className="part-outline" pointerEvents="none" />
          <path
            d={'M' + (-r - 4) + ' 0h4M' + r + ' 0h4M0 ' + (-r - 4) + 'v4M0 ' + r + 'v4'}
            className="part-detail part-line"
            pointerEvents="none"
          />
        </>
      )
    }
  }
}
