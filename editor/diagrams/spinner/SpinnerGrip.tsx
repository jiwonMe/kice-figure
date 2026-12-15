import type { SpinnerGripShape } from './handles'

export function SpinnerGrip({ shape: s, z }: { shape: SpinnerGripShape; z: number }) {
  const r = z * s.length
  if (s.part === 'label')
    return (
      <g>
        {s.offset && (
          <path
            className="part-guide part-detail"
            pointerEvents="none"
            d={`M0 0L${s.offset.x * z} ${s.offset.y * z}`}
          />
        )}
        <circle r="11" className="handle-target" />
        <rect x="-7" y="-6" width="14" height="12" rx="3.8" className="control-surface" />
        <path
          d="M-3 -1.7v-1h6v1M0-2.7v5.5M-1.5 2.8h3"
          className="glyph-line"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </g>
    )
  return (
    <g transform={`rotate(${s.angle})`}>
      <circle r="11.5" className="handle-target" />
      {s.part === 'divider' ? (
        <>
          <path d={`M0 6V${r}`} className="part-line part-detail" pointerEvents="none" />
          <circle r="4.4" className="control-surface" />
          <path d="M-7 -3l-3 3l3 3M7 -3l3 3l-3 3" className="part-line part-detail" pointerEvents="none" />
        </>
      ) : s.part === 'pointer' ? (
        <>
          <path d={`M0 7V${r}`} className="part-guide part-detail" pointerEvents="none" />
          <path d="M-5 -3Q0 -10 5 -3L0 6Z" className="control-surface" strokeLinejoin="round" />
          <circle r="1.7" cy="-2.1" className="glyph" />
        </>
      ) : (
        <>
          <path d="M0 7V25" className="part-line" pointerEvents="none" />
          <circle r={r} cy={r + 25} className="part-guide part-detail" pointerEvents="none" />
          <circle r="7.5" className="control-surface" />
          {s.part === 'disc' ? (
            <path
              d="M3.6 -.5a3.7 3.7 0 1 0 -1 3.1M.8 -.6h3v-3"
              className="glyph-line"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.4"
            />
          ) : (
            <path
              d="M0 -4v8M-2.8 -1.3L0 -4l2.8 2.7M-2.8 1.3L0 4l2.8 -2.7"
              className="glyph-line"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.3"
            />
          )}
        </>
      )}
    </g>
  )
}
