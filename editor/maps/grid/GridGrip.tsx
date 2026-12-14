import type { GridGripShape } from './handles'
import './grips.css'

function glyph(part: GridGripShape['part']) {
  switch (part) {
    case 'move':
      return 'M-5 0H5M0-5V5M-3-2L-5 0L-3 2M3-2L5 0L3 2M-2-3L0-5L2-3M-2 3L0 5L2 3'
    case 'font':
      return 'M-4-2V-4H4V-2M0-4V4M-2 4H2'
    case 'key':
      return 'M-4-3H-3M-4 0H-3M-4 3H-3M0-3H4M0 0H4M0 3H4'
    case 'scale':
      return 'M-4-4V4H4M-4 0H-2M0 4V2M4 4V1M-4-4H-1'
    case 'repeat':
      return 'M-5-4V4M-2-4V4M.5 0H5M2.75-2.25V2.25'
    case 'size':
      return 'M-5 0H5M-2-3L-5 0L-2 3M2-3L5 0L2 3'
    case 'weight':
      return 'M-5-4V4M5-4V4M-3 0H3M-1-2L-3 0L-1 2M1-2L3 0L1 2'
    case 'gap':
      return 'M-5-4V4M5-4V4M-2-2H2M-2 2H2'
  }
}
export function GridGrip({ shape: s, z }: { shape: GridGripShape; z: number }) {
  const w = (s.width ?? 0) * z,
    h = (s.height ?? 0) * z,
    r = (s.radius ?? 0) * z
  const rotated = 'rotate(' + (s.angle ?? 0) + ')'
  if (s.part === 'cell' || s.part === 'label' || s.part === 'title') {
    return (
      <g transform={rotated}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} className="handle-target" />
        <rect x={-w / 2} y={-h / 2} width={w} height={h} className="grid-select" />
      </g>
    )
  }
  if (s.part === 'target' || s.part === 'dot' || s.part === 'knot') {
    const knot = s.part === 'knot',
      radius = knot ? 3.65 : Math.max(4, r + 2)
    return (
      <>
        <circle r={Math.max(radius + 2, knot ? 8 : 7)} className="handle-target" />
        <circle r={radius} className={knot ? 'grid-knot' : 'grid-select grid-site'} />
        {s.part === 'target' && (
          <path
            d={
              'M' +
              (-radius - 4) +
              ' 0h7M' +
              (radius - 3) +
              ' 0h7M0 ' +
              (-radius - 4) +
              'v7M0 ' +
              (radius - 3) +
              'v7'
            }
            className="grid-cross"
          />
        )}
      </>
    )
  }
  if (s.part === 'line' && s.offset)
    return (
      <g transform={'scale(' + z + ') translate(' + -s.offset.x + ' ' + -s.offset.y + ')'}>
        <path d={s.d} className="part-hit grid-line-hit" vectorEffect="non-scaling-stroke" />
        <path d={s.d} className="grid-select grid-line" vectorEffect="non-scaling-stroke" />
      </g>
    )
  if (s.part === 'road')
    return (
      <g transform={rotated}>
        <rect x={-Math.max(6, w / 2)} y={-h / 2} width={Math.max(12, w)} height={h} className="handle-target" />
        <rect x={-w / 2} y={-h / 2} width={w} height={h} className="grid-select" />
        <path d="M-5-3L-8 0L-5 3M5-3L8 0L5 3" className="grid-cross" />
      </g>
    )
  if (s.part === 'radius')
    return (
      <>
        <circle r="9" className="handle-target" />
        <path d="M-10 0H-3" stroke="currentColor" pointerEvents="none" />
        <circle r="3.5" className="grid-knot" />
      </>
    )
  const accent = s.part === 'gap' || s.part === 'repeat'
  return (
    <g transform={rotated} className={'grid-tool' + (accent ? ' grid-spacing' : '')}>
      <circle r="11" className="handle-target" />
      {s.part === 'gap' && <rect x={-w / 2} y={-h / 2} width={w} height={h} className="grid-select" />}
      <rect x="-8" y="-8" rx="5" width="16" height="16" className="grid-shell" />
      <path
        d={glyph(s.part)}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        pointerEvents="none"
      />
    </g>
  )
}
