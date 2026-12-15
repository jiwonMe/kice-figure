import type { PresenterGripShape } from './handles'
export function PresenterGrip({ shape: s, z }: { shape: PresenterGripShape; z: number }) {
  const half = (s.width * z) / 2
  if (s.part === 'target')
    return (
      <g>
        <circle r="13" className="handle-target" />
        <circle r="6.5" className="control-surface" />
        <path d="M-11 0h7M4 0h7M0-11v7M0 4v7" className="part-line" pointerEvents="none" />
        <circle r="1.7" className="glyph" />
        <circle r="11" className="part-guide part-detail" pointerEvents="none" />
      </g>
    )
  if (s.part === 'size')
    return (
      <g>
        <path className="part-line part-detail" pointerEvents="none" d={`M${-half} 6V0H${half}v6`} />
        <rect x="-18" y="-11" width="36" height="22" className="handle-target" />
        <rect x="-12" y="-3.5" width="24" height="7" rx="3.5" className="control-surface" />
        <path d="M-5.5 0h11" className="glyph-line" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M-3 -7L0 -10L3 -7M-3 7L0 10L3 7" className="part-line part-detail" />
      </g>
    )
  return (
    <g>
      <path d={`M${-half} -5V0H${half}v-5`} className="part-line part-detail" pointerEvents="none" />
      <rect x="-16" y="-12" width="32" height="24" className="handle-target" />
      <rect x="-12" y="-8" width="24" height="16" rx="5" className="control-surface" />
      <path
        className="glyph-line"
        d="M0 -5V5 M-7 4h4v-8Z M7 4H3v-8Z"
        fill="none"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
    </g>
  )
}
