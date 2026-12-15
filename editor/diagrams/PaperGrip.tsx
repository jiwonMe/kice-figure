import type { PaperGripShape } from './exam-paper-handles'

export function PaperGrip({ shape: s, z }: { shape: PaperGripShape; z: number }) {
  if (s.part === 'body') {
    const w = s.w! * z,
      h = s.h! * z
    return (
      <g>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} className="part-outline" pointerEvents="none" />
        <path
          d={'M' + -w / 2 + ',' + -h / 2 + 'v' + h + 'h' + w + 'v' + -h + (s.title ? '' : 'Z')}
          fill="none"
          stroke="transparent"
          strokeWidth={8}
          pointerEvents="stroke"
        />
      </g>
    )
  }
  if (s.part === 'header')
    return (
      <g>
        <path d="M-31 0H31" className="part-line" pointerEvents="none" />
        <rect x={-26} y={-9} width="52" height="18" className="handle-target" />
        <rect x={-13} y={-3} width="26" height="6" rx="3" className="control-surface" />
        <path d="M-3 -5L0 -8L3 -5M-3 5L0 8L3 5" className="part-line part-detail" />
      </g>
    )
  if (s.part === 'edge')
    return (
      <g transform={'rotate(' + s.angle + ')'}>
        <rect x={-16} y={-9} width="32" height="18" className="handle-target" />
        <rect x={-11} y={-2.75} width="22" height="5.5" rx="2.75" className="control-surface" />
        <path d="M-3 -6L0 -9L3 -6M-3 6L0 9L3 6" className="part-line part-detail" />
      </g>
    )
  const paths = {
    clip: 'M-1 2L3 -2C5 -4 2 -6 0 -4L-4 0C-8 5 -3 8 1 5L6 0',
    pull: 'M-5 5L5 -5M0 -5H5V0M-5 0V5H0',
    rings: 'M-6 1H6M-4 3V-2Q-3 -6 -1 -2V3M1 3V-2Q3 -6 4 -2V3',
    inset: 'M-6 -5V5M6 -5V5M-4 0H4M-2 -2L-4 0L-2 2M2 -2L4 0L2 2',
    space: 'M-6 -4V4M6 -4V4M-3 0H3M-1 -2L-3 0L-1 2M1 -2L3 0L1 2',
    stack: 'M-6 -3L0 -6L6 -3L0 0Z M-6 0L0 3L6 0M-6 3L0 6L6 3',
    roller: 'M-6 -2H6V2H-6Z M-2 -4L0 -6L2 -4 M-2 4L0 6L2 4',
    board: 'M-5 5V-5H5M-1 5V-1H5M-5 -5L-1 -1',
    fold: 'M6 -6H-5V5ZM-4 -5L1 0',
    title: 'M-5 -3V-5H5V-3M0 -5V5M-2 5H2',
    rules: 'M-6 -5H6M-6 0H0M-6 5H6M4 -3V3',
  }
  return (
    <g transform={'rotate(' + (s.angle ?? 0) + ')'}>
      <circle className="handle-target" r={12} />
      <circle className="control-surface" r={8.5} />
      <path className="part-line" d={paths[s.part]} pointerEvents="none" />
    </g>
  )
}
