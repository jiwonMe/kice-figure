import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { NerveShape } from '../canvas/gizmo-shapes'

export function NerveGrip({ shape: s, z }: { shape: NerveShape; z: number }) {
  const horizontal = <path d="M-7,-3L-11,0L-7,3M7,-3L11,0L7,3" className="part-detail part-line" />
  switch (s.kind) {
    case 'fiberGuide': {
      const h = s.height * z
      return (
        <>
          <line y2={h} className="part-hit" style={{ strokeWidth: 10 }} />
          <line y2={h} className="part-line traced-path" strokeDasharray="3 3" />
          {s.tick !== undefined && <path className="part-detail part-guide" d={'M0,' + h + 'V' + s.tick * z} />}
          <g transform="translate(0 -5)">
            <circle className="handle-target" r={10} />
            <path className="control-surface" d="M-4,-4H4V0L0,5L-4,0Z" />
            {horizontal}
          </g>
        </>
      )
    }
    case 'fiberLine': {
      const w = s.width * z,
        y = s.ruler ? 12 : 0
      return (
        <>
          <line x2={w} className="part-hit" style={{ strokeWidth: 12 }} />
          <path className="part-line traced-path" d={'M0,0H' + w} />
          <g transform={'translate(' + (s.ruler ? -17 : 0) + ' ' + y + ')'}>
            <circle className="handle-target" r={Math.max(12, s.radius * z)} />
            {s.ruler ? (
              <path className="part-line" d="M-7,-2H7M-7,2H7" />
            ) : (
              <circle className="part-outline" r={Math.max(6, s.radius * z)} strokeDasharray="7 2" />
            )}
            <path className="part-detail part-line" d="M-3,-9L0,-12L3,-9M-3,9L0,12L3,9" />
          </g>
        </>
      )
    }
    case 'fiberFeature': {
      const w = Math.max(14, s.width * z),
        h = Math.max(14, s.height * z)
      return (
        <>
          {s.links && (
            <g className="part-detail">
              {s.links.map((x, i) => (
                <path key={i} className="part-guide" d={'M0,0H' + x * z + 'm0,-14v28'} />
              ))}
            </g>
          )}
          <rect className="handle-target" x={-w / 2} y={-h / 2} width={w} height={h} />
          {s.feature === 'box' ? (
            <rect className="part-outline" x={-w / 2} y={-h / 2} width={w} height={h} rx={s.corner * z} />
          ) : s.feature === 'stimulus' ? (
            <path className="part-line" d={'M0,' + -h / 2 + 'V' + h / 2 + 'm-4,-7l4,7 4,-7'} />
          ) : s.feature === 'relay' ? (
            <path className="part-line" d={'M' + -w * 0.4 + ',-7q-6,7 0,14M' + w * 0.4 + ',-7q6,7 0,14'} />
          ) : (
            <path className="part-line" d="M-3,-7q3,3 0,7t0,7M3,-7q3,3 0,7t0,7" />
          )}
          <g transform={'translate(0 ' + (h / 2 + 5) + ')'} className="part-detail">
            {horizontal}
          </g>
        </>
      )
    }
    case 'fiberTip': {
      const r = Math.max(8, s.size * z)
      return (
        <>
          <circle className="handle-target" r={12} />
          <path className="part-line" d={'M0,' + -r + 'Q-5,0 0,' + r} />
          <NodeGrip r={3.75} />
          {horizontal}
        </>
      )
    }
    case 'fiberScale':
      return (
        <>
          <line x1={-s.length * z} className="part-detail part-guide" />
          <TrackGrip />
          {horizontal}
        </>
      )
  }
}
