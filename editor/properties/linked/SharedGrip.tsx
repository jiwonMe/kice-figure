import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'

export type SharedShape = {
  kind: 'sharedGrip'
  title: string
  value: string
} & SharedGeometry
export type SharedGeometry =
  | { part: 'turn'; angle: number; radius: number; step: number; full: boolean }
  | { part: 'sectors'; radius: number; angle: number; step: number }
  | { part: 'lens'; span: number }
  | { part: 'curve'; slope: number; dy: number; dx: number }
  | { part: 'datum'; offset: number; marker: number }
  | { part: 'point'; horizontal: boolean }

function arc(r: number, center: number, sweep: number) {
  const coords = (angle: number) => {
    const a = (angle * Math.PI) / 180
    return [r * Math.cos(a), r * Math.sin(a)].join(' ')
  }
  return 'M' + coords(center - sweep / 2) + ' A' + r + ' ' + r + ' 0 0 1 ' + coords(center + sweep / 2)
}
export function SharedGrip({ s, z }: { s: SharedShape; z: number }) {
  if (s.part === 'turn' || s.part === 'sectors') {
    const r = s.radius * z,
      half = s.step / 2
    const tick = (degrees: number, k: number) => {
      const angle = (degrees * Math.PI) / 180
      return (
        <line
          key={k}
          className="part-line"
          x1={(r - 3) * Math.cos(angle)}
          y1={(r - 3) * Math.sin(angle)}
          x2={(r + 3) * Math.cos(angle)}
          y2={(r + 3) * Math.sin(angle)}
        />
      )
    }
    const sweep = s.part === 'turn' && !s.full ? 48 : 360
    return (
      <>
        <g transform={'rotate(' + s.angle + ') translate(' + -r + ' 0)'} pointerEvents="none">
          <g className="part-detail">
            {sweep === 360 ? (
              <circle r={r} className="part-guide" />
            ) : (
              <path d={arc(r, 0, sweep)} className="part-guide" />
            )}
            {sweep === 360 && Array.from({ length: Math.round(360 / s.step) }, (_, k) => tick(k * s.step, k))}
            {s.part === 'turn' && <line className="part-line" x1={0} x2={r} />}
          </g>
          {s.part === 'sectors' && <path d={arc(r, 0, Math.min(half, 20))} className="part-line" />}
        </g>
        {s.part === 'turn' ? (
          <>
            <circle className="handle-target" r={13} />
            <NodeGrip r={4.4} />
            <path
              className="part-line"
              transform={'rotate(' + s.angle + ')'}
              d="M-1,-7 L1,-10 L3,-7 M-1,7 L1,10 L3,7"
            />
          </>
        ) : (
          <>
            <circle className="handle-target" r={12} />
            <rect className="control-surface" x={-8} y={-5} width={16} height={10} rx={5} />
            <path className="part-line" d="M-4,-2V2 M0,-2V2 M4,-2V2" />
          </>
        )}
      </>
    )
  }
  if (s.part === 'datum')
    return (
      <>
        <rect className="handle-target" x={-8} y={-10} width={16} height={20} rx={4} />
        {!!s.offset && <line x2={-s.offset} className="part-line" pointerEvents="none" />}
        <g className="part-detail" pointerEvents="none">
          <path d="M0,-30V-9M0,9V30" className="part-guide" />
          <path d="M-3,-7L0,-10L3,-7M-3,7L0,10L3,7" className="part-line" />
        </g>
        {s.marker === 1 ? (
          <NodeGrip r={4.1} />
        ) : s.marker === 2 ? (
          <rect className="control-surface" x={-3.8} y={-3.8} width={7.6} height={7.6} rx={1} />
        ) : (
          <path className="control-surface" d="M0,-5L4.75,3.5H-4.75Z" />
        )}
      </>
    )
  if (s.part === 'lens')
    return (
      <>
        <path
          className="part-guide part-detail"
          pointerEvents="none"
          d={'M0,-6 V6 M0,0H' + -s.span * z + 'v-6v12'}
        />
        <TrackGrip />
        <path className="part-line" d="M-6,-3L-9,0L-6,3M6,-3L9,0L6,3" />
      </>
    )
  if (s.part === 'curve')
    return (
      <>
        <g className="part-detail" pointerEvents="none">
          <path className="part-guide" d={'M0,0L' + s.dx * z + ' ' + s.dy * z} />
          <path className="part-line" transform={'rotate(' + s.slope + ')'} d="M-17,0H17" />
        </g>
        <TrackGrip angle={90} />
        <path className="part-line" d="M-3,-6L0,-9L3,-6M-3,6L0,9L3,6" />
      </>
    )
  return (
    <g transform={s.horizontal ? undefined : 'rotate(90)'}>
      <circle className="handle-target" r={12} />
      <path className="part-guide part-detail" pointerEvents="none" d="M-32,0H32" />
      <NodeGrip r={4} />
      <path className="part-line" d="M-7,-2L-9,0L-7,2M7,-2L9,0L7,2" />
    </g>
  )
}
