import { TrackGrip, NodeGrip } from '../canvas/GripPrimitives'
import type { CloudShape } from '../canvas/gizmo-shapes'

export function CloudGrip({ shape: s, z }: { shape: CloudShape; z: number }) {
  switch (s.kind) {
    case 'cloudLayer':
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <ellipse rx={s.rx * z} ry={s.ry * z} className="part-outline" strokeDasharray="3 3" />
          {s.pair &&
            [-1, 1].map((n) => (
              <ellipse
                key={n}
                className="part-guide"
                cx={s.rx * 0.52 * n * z}
                rx={s.rx * 0.48 * z}
                ry={s.ry * z}
              />
            ))}
          <path className="part-line part-detail" d="M-5,0H5M0,-5V5" />
        </g>
      )
    case 'cloudRadius':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line className="part-guide part-detail" x1={-s.length * z} />
          <TrackGrip />
        </g>
      )
    case 'cloudSpread':
      return (
        <>
          <g transform={'translate(' + [s.x * z, s.y * z] + ') rotate(' + -s.angle + ')'}>
            <ellipse className="part-guide" rx={s.rx * z} ry={s.ry * z} />
          </g>
          <circle className="handle-target" r={11} />
          <NodeGrip r={5} />
          <circle r={1.75} fill="currentColor" pointerEvents="none" />
        </>
      )
    case 'cloudAxis':
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <line className="part-line traced-path" x1={-(s.length + s.back) * z} />
          <circle className="handle-target" r={10} />
          <path className="control-surface" d="M-7,-4.5L4,0L-7,4.5L-4,0Z" />
        </g>
      )
  }
}
