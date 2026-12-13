import type { WaveShape } from '../../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'

export function WaveGrip({ shape: s, z }: { shape: WaveShape; z: number }) {
  switch (s.kind) {
    case 'waveField': {
      const w = s.width * z,
        h = s.height * z
      return (
        <>
          <rect x={-w} y={-h} width={w} height={h} className="part-guide" />
          <circle r={13} className="handle-target" />
          <path d="M-11,0H0V-11" className="part-line" />
          <NodeGrip r={3.8} />
        </>
      )
    }
    case 'waveSource':
      if (s.angle !== undefined)
        return (
          <g transform={'rotate(' + s.angle + ')'}>
            {s.span && (
              <rect
                x={(-(s.thickness ?? 1) * z) / 2 - 2}
                y={(-s.span * z) / 2 - 1}
                width={(s.thickness ?? 1) * z + 4}
                height={s.span * z + 2}
                className="part-outline"
              />
            )}
            <circle r={12} className="handle-target" />
            <path d="M-3,-8V8M2,-6V6M7,-4V4" className="part-line" />
            <path d="M11,0H24L20,-3M24,0L20,3" className="part-line part-detail" />
            <NodeGrip r={3.7} x={-3} />
          </g>
        )
      return (
        <>
          <circle r={13} className="handle-target" />
          <path className="part-line" d="M6,-5a8 8 0 0 1 0,10M-6,5a8 8 0 0 1 0,-10" />
          <path className="part-line part-detail" d="M9,-8a12 12 0 0 1 0,16M-9,8a12 12 0 0 1 0,-16" />
          <NodeGrip />
        </>
      )
    case 'waveEdge':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line y1={(-s.length * z) / 2} y2={(s.length * z) / 2} className="part-hit" />
          <line y1={(-s.length * z) / 2} y2={(s.length * z) / 2} className="part-line" />
          <TrackGrip />
          <path className="part-detail part-line" d="M7,0H17L14,-3M17,0L14,3M-7,0H-17L-14,-3M-17,0L-14,3" />
        </g>
      )
    case 'waveFront':
      return (
        <>
          <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
            <path vectorEffect="non-scaling-stroke" d={s.d} className="part-hit" />
            <path
              vectorEffect="non-scaling-stroke"
              d={s.d}
              strokeDasharray={s.crest ? undefined : '5 3'}
              className="part-line traced-path"
            />
          </g>
          <g transform={'rotate(' + s.angle + ')'}>
            {s.principal && (
              <>
                <circle r={10} className="handle-target" />
                <NodeGrip r={3.55} />
              </>
            )}
            <path className="part-detail part-line" d="M-7,0H-17L-14,-3M-17,0L-14,3M7,0H17L14,-3M17,0L14,3" />
          </g>
        </>
      )
    case 'wavePoint': {
      const r = Math.min(10, Math.max(5, s.dot * z + 2))
      return (
        <>
          <g className="part-detail" transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
            {s.paths.map((d, i) => (
              <path key={i} d={d} className="joint-path" vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <circle r={r + 6} className="handle-target" />
          {s.mode === 'free' ? (
            <NodeGrip r={r} />
          ) : s.mode === 'on' ? (
            <>
              <circle className="part-outline" r={r + 1} />
              <NodeGrip r={2.9} />
            </>
          ) : (
            <>
              <path
                className="control-surface"
                d={'M0,' + (-r - 1) + 'L' + [r + 1, 0, 0, r + 1, -r - 1, 0] + 'Z'}
              />
              <circle r={1.85} className="glyph" />
            </>
          )}
        </>
      )
    }
  }
}
