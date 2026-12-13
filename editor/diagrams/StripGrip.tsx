import type { StripShape } from '../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
export function StripGrip({ shape: s, z }: { shape: StripShape; z: number }) {
  const leftRight = <path className="part-detail part-line" d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" />
  switch (s.kind) {
    case 'stripBand': {
      const trans = 'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'
      return (
        <>
          <path
            d={s.d}
            transform={trans}
            className="part-hit"
            vectorEffect="non-scaling-stroke"
            style={{ pointerEvents: s.axis ? 'stroke' : 'all', strokeWidth: s.axis ? 13 : 6 }}
          />
          <path d={s.d} transform={trans} className="part-line traced-path" vectorEffect="non-scaling-stroke" />
          <path className="part-detail part-line" d="M-3,-7L0,-10L3,-7M-3,7L0,10L3,7" />
        </>
      )
    }
    case 'stripEdge': {
      const h = (s.h * z) / 2
      return (
        <>
          {s.guide ? (
            <path
              transform={'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'}
              vectorEffect="non-scaling-stroke"
              className="part-line traced-path"
              d={s.guide}
            />
          ) : (
            <line y1={-h} y2={h} className="part-line" />
          )}
          <line y1={-h - 4} y2={h + 4} className="part-hit" style={{ strokeWidth: 12 }} />
          {s.end ? (
            <TrackGrip />
          ) : (
            <g transform={'translate(0 ' + (-h - 6) + ')'}>
              <circle className="handle-target" r={9.5} />
              <path className="control-surface" d="M-4.5,-3H4.5V1L0,6L-4.5,1Z" />
              {leftRight}
            </g>
          )}
        </>
      )
    }
    case 'stripReading':
      return (
        <g transform={'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'}>
          <path
            d={s.d}
            className="part-outline"
            strokeDasharray={s.enabled ? undefined : '3 2'}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={s.d}
            className="part-hit"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: 5, pointerEvents: 'all' }}
          />
        </g>
      )
    case 'stripPointer': {
      const d = Math.abs(s.distance * z),
        h = s.length * z
      return (
        <g transform={'scale(1 ' + (s.distance > 0 ? 1 : -1) + ')'}>
          <line y1={-h / 2} y2={d} className="part-guide part-detail" />
          <line y1={-h / 2} y2={h / 2} className="part-line" />
          <rect className="handle-target" width={19} x={-9.5} height={Math.max(17, h)} y={-Math.max(17, h) / 2} />
          <path d={'M-4,' + (h / 2 - 7) + 'h8l-4,8Z'} className="control-surface" />
          <g transform="translate(0 -1)">{leftRight}</g>
        </g>
      )
    }
    case 'stripSite': {
      const r = Math.max(s.radius * z + 2, 4.7),
        a = Math.max((s.tick * z) / 2, r),
        b = Math.max(a, s.tail * z)
      return (
        <>
          <line y1={-a} y2={b} className="part-hit" style={{ strokeWidth: 12 }} />
          {s.tick > 0 && <line y1={-a} y2={a} className="part-line" />}
          <circle className="handle-target" r={9.7} />
          {s.radius ? (
            <circle className="part-outline" r={r} />
          ) : (
            <path d={'M-4,' + (-a - 5) + 'H4L0,' + (-a + 2) + 'Z'} className="control-surface" />
          )}
          <g transform={'translate(0 ' + (-a - 8) + ')'}>{leftRight}</g>
        </>
      )
    }
    case 'stripSpan':
      return (
        <g transform={'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'}>
          <path d={s.d} className="part-hit" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 10 }} />
          <path d={s.d} className="part-line traced-path" vectorEffect="non-scaling-stroke" />
        </g>
      )
    case 'stripEnd':
      return (
        <>
          <line className="part-guide" y1={s.dy * z} />
          <circle className="handle-target" r={10.25} />
          {s.bound ? <path d="M-5,0L0,-5L5,0L0,5Z" className="control-surface" /> : <NodeGrip r={4.5} />}
          <g transform={'translate(0 ' + s.sign * 10 + ')'}>{leftRight}</g>
        </>
      )
    case 'stripRungs': {
      const p = Math.max(4, Math.min(12, s.pitch * z))
      return (
        <>
          <line y1={(-s.height * z) / 2} y2={(s.height * z) / 2} className="part-guide" />
          <circle r={13} className="handle-target" />
          <path className="part-line" d={'M' + -p + ',-5v10M0,-5v10M' + p + ',-5v10'} />
          <g transform="translate(0 -9)">{leftRight}</g>
        </>
      )
    }
  }
}
