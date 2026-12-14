import type { DialogueGripShape } from './exam-dialogue-handles'

export function DialogueGrip({ shape: s, z }: { shape: DialogueGripShape; z: number }) {
  const w = s.w * z,
    h = s.h * z
  if (s.part === 'slot')
    return (
      <g transform={w < 0 ? 'scale(-1 1)' : undefined}>
        <rect
          className="part-guide"
          x={0}
          y={-h}
          width={Math.abs(w)}
          height={h}
          fill="none"
          pointerEvents="none"
        />
        <path className="part-line" d="M0,-14V0H14" pointerEvents="none" />
        <circle className="handle-target" r={13} />
        <circle r={7} className="control-surface" pointerEvents="none" />
        <path d="M-3 0v3h3M3 0v-3H0M-3 3l6-6" className="glyph-line" pointerEvents="none" />
      </g>
    )
  if (s.part === 'turn')
    return (
      <>
        <path d={'M0 -10h' + w + 'v' + h + 'h' + -w} className="part-guide part-detail" pointerEvents="none" />
        <g transform={'translate(' + (w < 0 ? 11 : -11) + ' 0)'}>
          <rect x={-10} y={-12} width={20} height={24} rx={5} className="handle-target" />
          <rect x={-6} y={-9} width={12} height={18} rx={4} className="control-surface" />
          <g pointerEvents="none">
            {[-4, 0, 4].flatMap((y) =>
              [-2, 2].map((x) => <circle key={x + ',' + y} r={1} cx={x} cy={y} fill="currentColor" />),
            )}
          </g>
        </g>
      </>
    )
  if (s.part === 'indent')
    return (
      <>
        <path className="part-guide part-detail" d={'M0,0V' + h} pointerEvents="none" />
        <rect x={-12} y={-17} width={24} height={22} className="handle-target" />
        <path className="control-surface" d="M-7 -12H7V-6L0 1L-7 -6Z" />
        <path className="glyph-line" d="M-3 -8H3" />
      </>
    )
  return (
    <>
      <path d={'M' + -w / 2 + ' ' + -h + 'h' + w} className="part-guide part-detail" pointerEvents="none" />
      <rect x={-17} y={-12} width={34} height={24} rx={9} className="handle-target" />
      <rect className="control-surface" x={-13} y={-7} width={26} height={14} rx={6} />
      <path d="M-6 -4v8M-8 -2l2-2 2 2M-8 2l2 2 2-2M-1 -3H7M-1 0H5M-1 3H7" className="glyph-line" />
    </>
  )
}
