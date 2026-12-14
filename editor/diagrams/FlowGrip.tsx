import type { FlowShape } from '../canvas/gizmo-shapes'
import type { LinkPreview } from '../canvas/gizmo'
import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'

export function LinkTrace({ link, x, y, z }: { link: LinkPreview; x: number; y: number; z: number }) {
  const { origin: o, to: t, angle, d, outline } = link
  return (
    <g
      className={'connection-trace' + (outline ? ' attached' : '')}
      transform={'translate(' + [(x - o.x) * z, (y - o.y) * z] + ')'}
    >
      <g transform={'scale(' + z + ')'}>
        {outline && <path d={outline} className="drop-outline" vectorEffect="non-scaling-stroke" />}
        <path d={d} vectorEffect="non-scaling-stroke" />
      </g>
      <g transform={'translate(' + [t.x * z, t.y * z] + ') rotate(' + angle + ')'}>
        {link.bond ? <circle r={3} fill="currentColor" /> : <path d="M-8,-4L0,0L-8,4" strokeWidth={2} />}
        {outline && <circle r={7} className="port-ring" />}
      </g>
    </g>
  )
}
export function FlowGrip({ shape: s, z }: { shape: FlowShape; z: number }) {
  switch (s.kind) {
    case 'flowNode':
    case 'flowLine': {
      const node = s.kind === 'flowNode',
        trans = 'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'
      return (
        <g transform={trans}>
          {node && s.center && (
            <line
              x1={s.x}
              y1={s.y}
              x2={s.center.x}
              y2={s.center.y}
              className="part-detail part-guide"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path
            d={s.d}
            className="part-hit"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: node ? 6 : 12, pointerEvents: node && !s.container ? 'all' : 'stroke' }}
          />
          <path
            d={s.d}
            className={node ? 'part-outline' : 'part-line'}
            vectorEffect="non-scaling-stroke"
            style={{ pointerEvents: 'none' }}
          />
        </g>
      )
    }
    case 'flowWave':
      return (
        <g>
          <circle r={11} className="handle-target" />
          <path d="M-12,4Q-8,8 -4,4T4,4T12,4" className="part-line" />
          <NodeGrip r={4.5} />
          <path d="M-3,-8L0,-11L3,-8M-3,8L0,11L3,8" className="part-detail part-line" />
        </g>
      )
    case 'flowSpacing': {
      const r = s.half * z
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line y1={-r} y2={r} className="part-guide" />
          {[-1, 1].map((sign) => (
            <g key={sign} transform={'scale(1 ' + sign + ') translate(0 ' + r + ')'}>
              <line y2={10} className="part-guide" />
              <path d="M-4,0H4" className="part-line" />
              <g transform="translate(0 10)">
                <circle r={9.1} className="handle-target" />
                <path className="control-surface" d="M-5,-2H5L0,4Z" />
              </g>
            </g>
          ))}
        </g>
      )
    }
    case 'flowJunction':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle r={9.5} className="handle-target" />
          <path d="M-10,0H10" className="part-line" />
          <NodeGrip r={4.45} />
          <path className="part-detail part-line" d="M-8,-3L-11,0L-8,3M8,-3L11,0L8,3" />
        </g>
      )
    case 'flowPort':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line x2={20 + (s.radius ?? 0) * z} className="part-guide" />
          <g transform={'translate(' + (20 + (s.radius ?? 0) * z) + ')'}>
            <circle r={9.8} className="handle-target" />
            <NodeGrip r={5.7} />
            <path d="M-3,0H3M0,-3V3" className="glyph-line" strokeWidth={1.35} />
          </g>
        </g>
      )
    case 'flowEdge':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          {s.span > 0 && <line y1={(-s.span * z) / 2} y2={(s.span * z) / 2} className="part-detail part-line" />}
          <TrackGrip />
          <path d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" className="part-detail part-line" />
        </g>
      )
    case 'flowDock':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle r={11} className="handle-target" />
          <circle r={8.5} className="part-detail part-guide" />
          {s.start ? (
            <>
              <NodeGrip r={5.1} />
              <circle className="glyph" r={1.6} />
            </>
          ) : (
            <path className="control-surface" d="M-5,-5L5,0L-5,5L-3,0Z" />
          )}
        </g>
      )
    case 'flowBend':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle r={10.3} className="handle-target" />
          {s.corner ? <path className="control-surface" d="M-4.8,0L0,-4.8L4.8,0L0,4.8Z" /> : <NodeGrip r={4.1} />}
          <path className="part-detail part-line" d="M-8,-3L-11,0L-8,3M8,-3L11,0L8,3" />
        </g>
      )
  }
}
