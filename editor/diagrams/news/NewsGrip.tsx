import type { NewsGripShape } from './handles'

export function NewsGrip({ shape: s, z }: { shape: NewsGripShape; z: number }) {
  const w = s.w * z,
    h = s.h * z
  if (s.part === 'margin')
    return (
      <>
        <path className="part-guide part-detail" d={'M0,0v' + h + 'M' + w + ' 0v' + h} pointerEvents="none" />
        <rect className="handle-target" x={-11} y={-17} width={22} height={20} />
        <path className="control-surface" d="M-7-12H7V-6L0 1l-7-7Z" />
        <path className="glyph-line" d="M-3-8H3" />
      </>
    )
  if (s.part === 'blank')
    return (
      <>
        <rect x={-w} y={-h / 2} width={w} height={h} className="part-guide part-detail" pointerEvents="none" />
        <rect className="handle-target" x={-5} y={-9} width={10} height={18} />
        <rect className="control-surface" x={-2.6} y={-6} width={5.2} height={12} rx={2.6} />
      </>
    )
  if (s.part === 'strip')
    return (
      <>
        <path className="part-guide part-detail" d={'M' + -w * 0.57 + ' ' + -h + 'h' + w} pointerEvents="none" />
        <rect className="handle-target" x={-14} y={-8} width={28} height={16} />
        <rect className="control-surface" x={-11} y={-2.6} width={22} height={5.2} rx={2.6} />
      </>
    )
  const icons = {
    type: 'M-5-4H1M-2-4V4M-4 4H0 M4-4V4M2-2L4-4 6-2M2 2L4 4 6 2',
    gap: 'M-5-4H5M-5 4H5 M0-3V3M-2 1L0 3 2 1',
    line: 'M-5-4V4M-7-2L-5-4 -3-2M-7 2L-5 4 -3 2 M-1-3H6M-1 0H4M-1 3H6',
    depth: 'M-6-1Q-3-5 0-1T6-1M0 0V5M-2 3L0 5 2 3',
    period: 'M-6-2Q-3-6 0-2T6-2M-6 3H6M-4 1L-6 3 -4 5M4 1L6 3 4 5',
  }
  const lower = s.part === 'depth' || s.part === 'period'
  const dx = lower ? 0 : s.part === 'gap' ? -15 : 15
  const guide = lower ? 'M' + -w / 2 + ' ' + -h + 'h' + w : s.part === 'gap' ? 'M0,0H' + w : 'M0 0h' + -w
  return (
    <>
      <path d={guide} className="part-guide part-detail" pointerEvents="none" />
      <g transform={'translate(' + dx + ' ' + (lower ? 13 : 0) + ')'}>
        <rect x={-13} y={-11} rx={6} width={26} height={22} className="handle-target" />
        <rect x={-10} y={-8} rx={5} width={20} height={16} className="control-surface" />
        <path d={icons[s.part]} className="glyph-line" pointerEvents="none" />
      </g>
    </>
  )
}
