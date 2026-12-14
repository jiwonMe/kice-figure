import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import type { CurveRuler } from '../../../src/graphics/curve-ruler'
import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'
import './isoline.css'

type PathGrip = Point & { d: string }
type Symbol =
  | (PathGrip & { kind: 'isoTrace'; ink: string; nearest: CurveRuler['nearest'] })
  | (PathGrip & { kind: 'isoArea'; width: number; height: number; stroke: number })
  | { kind: 'isoSite'; radius: number; attached: boolean; summit?: boolean }
  | { kind: 'isoLabel'; width: number; height: number; angle: number; from?: Point }
  | (PathGrip & { kind: 'isoKey' })
  | (PathGrip & { kind: 'isoDial'; part: 'rotate' | 'stretch' | 'width' | 'spacing' | 'attach'; angle: number })
export type FieldGripShape = Symbol & { tip: string; value: string }

export function IsolineGrip({ shape: s, z }: { shape: FieldGripShape; z: number }) {
  const map = (v: Point) => 'scale(' + z + ') translate(' + -v.x + ' ' + -v.y + ')'
  switch (s.kind) {
    case 'isoTrace':
    case 'isoArea':
    case 'isoKey':
      return (
        <g transform={map(s)}>
          <path
            d={s.d}
            className="part-hit"
            style={{
              strokeWidth: s.kind === 'isoTrace' ? 11 : s.kind === 'isoArea' ? Math.max(13, s.stroke * z + 6) : 18,
            }}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={s.kind === 'isoTrace' ? s.ink : s.d}
            className="part-line traced-path"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )
    case 'isoLabel': {
      const w = Math.max(12, s.width * z + 3),
        h = Math.max(12, s.height * z + 3)
      return (
        <>
          {s.from && Math.hypot(s.from.x, s.from.y) > 4 && (
            <line x2={s.from.x * z} y2={s.from.y * z} className="part-guide part-detail" strokeDasharray="3 3" />
          )}
          <g transform={'rotate(' + s.angle + ')'}>
            <rect x={-w / 2} y={-h / 2} width={w} height={h} className="handle-target" />
            <path d={'M' + -w / 2 + ',' + h / 2 + 'h' + w} className="part-line iso-baseline" />
            <rect x={-w / 2} y={-h / 2} width={w} height={h} className="part-guide iso-text-outline" />
          </g>
        </>
      )
    }
    case 'isoSite': {
      const r = Math.max(5, s.radius * z + 2.25)
      return (
        <>
          <circle r={Math.max(10, r + 2)} className="handle-target" />
          {s.summit ? (
            <path
              d={'M0,' + (-r - 2) + 'L' + (r + 1) + ',' + (r * 0.8 + 1) + 'H' + (-r - 1) + 'Z'}
              className="part-line iso-site"
              strokeLinejoin="round"
            />
          ) : (
            <circle r={r} className="part-line iso-site" strokeDasharray={s.attached ? undefined : '3 2'} />
          )}
          {s.attached && (
            <g className="part-detail" transform={'translate(0 ' + (r + 8) + ')'}>
              <rect x="-8" y="-5.5" width="16" height="11" rx="5.5" fill="currentColor" />
              <path
                d="M-1 2h-1.8a2 2 0 0 1 0-4h1.8M1 2h1.8a2 2 0 0 0 0-4H1M-2 0H2"
                fill="none"
                stroke="white"
                strokeWidth="1.05"
                strokeLinecap="round"
              />
            </g>
          )}
        </>
      )
    }
    case 'isoDial':
      return (
        <>
          {s.d && (
            <path
              transform={map(s)}
              d={s.d}
              className="part-guide"
              vectorEffect="non-scaling-stroke"
              strokeDasharray="3 2"
            />
          )}
          <g transform={'rotate(' + s.angle + ')'}>
            {s.part === 'rotate' ? (
              <>
                <circle r={12} className="handle-target" />
                <NodeGrip r={4.5} />
                <path d="M3,-8A9,9 0 0 1 3,8M7,8H3V4" className="part-line part-detail" />
              </>
            ) : s.part === 'attach' ? (
              <>
                <circle r={11} className="handle-target" />
                <circle r={4.8} className="control-surface" />
                <circle r={2} fill="currentColor" pointerEvents="none" />
              </>
            ) : s.part === 'stretch' ? (
              <>
                <circle r="11" className="handle-target" />
                <path d="M-6 0L0 -5L6 0L0 5Z" className="control-surface" />
                <path className="part-line part-detail" d="M-9 0h-5m3 -3l-3 3 3 3M9 0h5m-3 -3l3 3 -3 3" />
              </>
            ) : (
              <TrackGrip />
            )}
          </g>
        </>
      )
  }
}
