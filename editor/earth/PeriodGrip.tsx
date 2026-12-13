import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { PeriodShape } from '../canvas/gizmo-shapes'
export function PeriodGrip({ shape: s, z }: { shape: PeriodShape; z: number }) {
  if (s.kind === 'periodCell') {
    const w = s.width * z,
      h = s.height * z
    return <rect x={-w / 2} y={-h / 2} width={w} height={h} className="part-outline" />
  }
  const turn = s.vertical ? 'matrix(0 1 1 0 0 0)' : undefined
  if (s.kind === 'periodBreak') {
    const h = s.rowSize * z
    return (
      <g transform={turn}>
        <path d={'M0,' + s.from * z + 'V' + s.to * z} className="part-guide part-detail" />
        <path d={'M0,' + -h / 2 + 'V' + h / 2} className="part-line" />
        <rect x={-6} width={12} y={-Math.max(h / 2, 10)} height={Math.max(h, 20)} className="handle-target" />
        <path className="control-surface" d="M0,-5L5,0 0,5 -5,0Z" />
        {s.shared && <circle r={1.75} className="glyph" />}
        <path className="part-line part-detail" d="M-8,-3L-11,0L-8,3M8,-3L11,0L8,3" />
      </g>
    )
  }
  if (s.kind === 'periodSize') {
    const l = s.length * z,
      d = s.invert ? -1 : 1
    return (
      <g transform={turn}>
        <path className="part-line" d={'M0,' + -l / 2 + 'V' + l / 2} />
        <path className="part-guide part-detail" d={'M0,0H' + -s.value * z * d} />
        <TrackGrip />
      </g>
    )
  }
  return (
    <g transform={turn}>
      <path className="part-guide part-detail" d={'M0,0V' + (s.depth + s.length) * z} />
      <path className="part-line" d={'M0,0V' + s.length * z} />
      <circle r={10} className="handle-target" />
      <NodeGrip r={4} />
      <path className="part-line" d="M-2,7L0,9L2,7" />
    </g>
  )
}
