import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'
import type { SectionGripShape } from './section-handles'
import './section.css'

export function SectionGrip({ shape: s, z }: { shape: SectionGripShape; z: number }) {
  const points = (list: NonNullable<typeof s.path>) => list.map((p) => p.x * z + ',' + p.y * z).join(' ')
  const lines = s.path && points(s.path)
  const turn = 'rotate(' + (s.angle ?? 0) + ')'
  const hit = <circle r={11} className="handle-target" />
  const track = s.track && <polyline className="part-guide part-detail" points={points(s.track)} />
  if (s.part === 'label') {
    const h = Math.max(12, Math.min(26, (s.size ?? 18) * z))
    return (
      <g data-solid="label">
        <rect className="handle-target" x={-10} y={-h / 2 - 2} width={20} height={h + 4} />
        <path d={'M-9,' + (h / 2 + 3) + 'h18'} className="part-outline" />
      </g>
    )
  }
  if (s.part === 'rotate')
    return (
      <g data-solid="axis">
        {track}
        {hit}
        <g transform={turn}>
          <NodeGrip r={4} />
          <path d="M-6 -8 A10 10 0 0 1 8 6L8 2M8 6L12 6" className="part-line part-detail" />
        </g>
      </g>
    )
  if (s.part === 'kind')
    return (
      <g data-solid="shape">
        {hit}
        <g className="action-knob">
          <circle r={8.75} className="control-surface" />
          <path
            d={
              s.shape === 'semicircle'
                ? 'M-5 2a5 5 0 0 1 10 0Z'
                : s.shape === 'square'
                  ? 'M-3.8 -3.8H3.8V3.8H-3.8Z'
                  : 'M0 -4.8L4.6 3.4H-4.6Z'
            }
            className="solid-glyph"
          />
        </g>
      </g>
    )
  if (s.part === 'height' || s.part === 'guide')
    return (
      <g data-solid={s.part}>
        {track}
        <TrackGrip angle={s.part === 'height' ? 90 : s.angle} />
      </g>
    )
  const moving = s.part === 'slice'
  // Keep both targets usable when a cut coincides with a boundary.
  const gap = Math.min(...(s.track ?? []).map((p) => z * Math.hypot(p.x, p.y)))
  const lift = moving ? Math.max(0, Math.min(18, (22 - gap) * 2)) : 0
  return (
    <g data-solid={s.part}>
      {track}
      {lines && (
        <>
          <polyline points={lines} className="part-hit" />
          <polygon points={lines} className={'part-outline solid-face' + (moving ? ' moving' : '')} />
        </>
      )}
      {lift > 0 && <line y2={lift} className="part-guide" />}
      <g transform={'translate(0 ' + lift + ')'}>
        {hit}
        {moving ? (
          <g transform={turn}>
            <g className="action-knob">
              <circle r={8.5} className="control-surface" />
              <path d="M-5 0h10m-2.75-2.75L5 0 2.25 2.75m-4.5-5.5L-5 0l2.75 2.75" className="solid-glyph" />
            </g>
          </g>
        ) : (
          <path d="M-5.5 0L0 -5.5L5.5 0L0 5.5Z" className="control-surface" />
        )}
      </g>
    </g>
  )
}
