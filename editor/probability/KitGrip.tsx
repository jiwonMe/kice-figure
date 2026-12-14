import type { KitGripShape } from './kit-handles'
import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'

export function KitGrip({ shape: s, z }: { shape: KitGripShape; z: number }) {
  const w = (s.width ?? 0) * z,
    h = (s.height ?? 0) * z,
    angle = s.angle ?? 0
  if (s.part === 'cell' || s.part === 'label' || s.part === 'pips') {
    if (s.outline) {
      const points = s.outline.map((p) => p.x * z + ',' + p.y * z).join(' ')
      return (
        <>
          <polygon points={points} className="handle-target" />
          <polygon points={points} strokeLinejoin="round" className="part-outline kit-outline" />
        </>
      )
    }
    const radius = s.round ? w / 2 : Math.min(4, w * 0.06)
    return (
      <g transform={angle ? 'rotate(' + angle + ')' : undefined}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={radius} className="handle-target" />
        <rect
          className={'part-outline kit-outline' + (s.part === 'pips' ? ' kit-face' : '')}
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={radius}
        />
        {s.part === 'pips' && (
          <g className="part-detail">
            <NodeGrip x={w * 0.35} y={-h * 0.35} r={4} />
          </g>
        )}
      </g>
    )
  }
  const icon = <circle r={8} className="control-surface" />
  const hit = <circle r={11} className="handle-target" />
  if (s.part === 'rotation') {
    const a = s.arc ?? 0
    return (
      <>
        {s.arc != null && (
          <ellipse rx={w} ry={h} cx={-Math.cos(a) * w} cy={-Math.sin(a) * h} className="part-guide" />
        )}
        {hit}
        <g transform={'rotate(' + (angle + 90) + ')'}>
          <g className="action-knob">
            {icon}
            <path className="kit-icon" d="M-4.25 1a4.5 4.5 0 1 1 7.3 2.45M3 0v3.5h3.5" />
          </g>
        </g>
      </>
    )
  }
  return (
    <g transform={'rotate(' + angle + ')'}>
      {s.part === 'gap' ? (
        <>
          <rect x="-10" y="-10" width="20" height="20" rx="5" className="handle-target" />
          <g className="part-detail">
            <rect
              x={-Math.abs(w) / 2}
              y={-h / 2}
              width={Math.abs(w)}
              height={h}
              fill="var(--alignment)"
              fillOpacity=".19"
            />
            <path
              className="kit-gap"
              d={'M' + -w / 2 + ' ' + -h / 2 + 'v' + h + 'M' + w / 2 + ' ' + -h / 2 + 'v' + h}
            />
          </g>
          <rect className="kit-rib" x="-2.25" y="-7.5" width="4.5" height="15" rx="2.25" />
          <path className="kit-gap part-detail" d="M-5 0h-6l3 -3m-3 3 3 3 M5 0h6l-3 -3m3 3-3 3" />
        </>
      ) : s.part === 'repeat' ? (
        <>
          {hit}
          <rect className="control-surface" x="-8.5" y="-8.5" width="17" height="17" rx="5" />
          <path className="kit-icon" d="M-4 0h8M0 -4v8" />
          <path className="part-line part-detail" d="M-11 0h-5l3 -3m-3 3 3 3M11 0h5l-3 -3m3 3-3 3" />
        </>
      ) : s.part === 'side' || s.part === 'width' || s.part === 'tilt' ? (
        <>
          {s.part === 'side' && <line y1={-h / 2} y2={h / 2} className="part-line part-detail" />}
          {s.part === 'width' && <line x1="0" x2={w} className="part-guide part-detail" />}
          <TrackGrip />
          <path className="part-detail part-line" d="M-5 0h-6l3 -3m-3 3 3 3M5 0h6l-3 -3m3 3-3 3" />
        </>
      ) : s.part === 'depth' ? (
        <>
          <line className="part-guide" x2={-w} y2={h} />
          {hit}
          <path d="M-5 1v-6h6l4 4v6h-6z" className="control-surface" />
          <path d="M-5 -5l4 4h6M-1 -1v6" className="kit-icon" />
        </>
      ) : s.part === 'corner' ? (
        <>
          {hit}
          <path className="part-line part-detail" d={'M0 ' + -w + 'Q' + w + ' ' + -w + ' ' + w + ' 0'} />
          <NodeGrip r={4.5} />
          <circle r={1.5} className="glyph" />
        </>
      ) : s.part === 'scale' ? (
        <>
          {hit}
          <NodeGrip r={4} />
          <path className="kit-icon part-detail" d="M-2 0h4M0 -2l2 2-2 2" />
        </>
      ) : (
        <>
          {hit}
          <g className="action-knob">
            {icon}
            <path
              className="kit-icon"
              d={
                s.part === 'flip'
                  ? 'M-5 1C-6 -4 1 -4 4 -2L2 -5M4 -2H1M5 -1C6 4 -1 4 -4 2L-2 5M-4 2H-1'
                  : s.part === 'font'
                    ? 'M-4 -2v-2h8v2M0 -4v8M-2 4h4'
                    : 'M-5 0h10M0 -5v10M-3 -2l-2 2 2 2M3 -2l2 2-2 2M-2 -3l2 -2 2 2M-2 3l2 2 2-2'
              }
            />
          </g>
        </>
      )}
    </g>
  )
}
