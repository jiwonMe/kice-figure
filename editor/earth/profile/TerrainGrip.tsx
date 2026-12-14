import type { ProfileShape } from './handles'
import './grips.css'

export function TerrainGrip({ shape: s, z }: { shape: ProfileShape; z: number }) {
  const part = s.part
  const to = s.to && { x: s.to.x * z, y: s.to.y * z }
  const guide = to && <line className="pf-guide" x2={to.x} y2={to.y} />
  const spin = 'rotate(' + (s.angle ?? 0) + ')'
  if (s.d)
    return (
      <>
        <g transform={'scale(' + z + ')'}>
          <path d={s.d} vectorEffect="non-scaling-stroke" className={'part-hit pf-hit pf-' + part} />
          <path d={s.d} vectorEffect="non-scaling-stroke" className="pf-ink" />
        </g>
        {part === 'level' && (
          <g className={s.linked ? 'pf-bound' : ''}>
            <circle r={9} className="handle-target" />
            <path className="pf-fill" d="M-6 -3.5H2L6 0 2 3.5H-6Z" />
          </g>
        )}
      </>
    )
  if (part === 'site') {
    const radius = s.radius ? Math.max(5, s.radius * z + 1.85) : 4.2
    return (
      <>
        {guide}
        <circle className="handle-target" r={Math.max(9, radius + 3)} />
        <circle r={radius} className={s.radius ? 'pf-ring' : 'pf-fill'} />
      </>
    )
  }
  if (part === 'tangent')
    return (
      <>
        {guide}
        <circle r={8} className="handle-target" />
        <circle r={3.25} className="pf-arm" />
      </>
    )
  if (part === 'start' || part === 'end' || part === 'gap')
    return (
      <>
        {guide}
        <circle r={9.5} className="handle-target" />
        <g transform={spin}>
          {part === 'end' ? (
            <path d="M2 0 -7 -4.5 -5 0 -7 4.5 Z" className="pf-fill" />
          ) : part === 'start' ? (
            <circle r={3.9} className="pf-fill" />
          ) : (
            <path d="M-5 0L0-4 5 0 0 4Z" className="pf-fill" />
          )}
        </g>
      </>
    )
  return (
    <>
      {guide}
      <circle r={11} className="handle-target" />
      <g className="pf-chip">
        <circle r={9} />
        {part === 'font' ? (
          <path d="M-4-2V-4H4V-2M0-4V4M-2 4H2" />
        ) : part === 'weight' ? (
          <path d="M-4-4H4M-4-1H4M-4 0H4M-4 3H4M-4 4.4H4" />
        ) : part === 'dot' ? (
          <>
            <circle r={3.5} />
            <path d="M0 0H5V-2" />
          </>
        ) : (
          <path d="M0-5V5M-3-2L0-5 3-2M-3 2L0 5 3 2" />
        )}
      </g>
    </>
  )
}
