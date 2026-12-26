import type { LivingShape } from '../canvas/gizmo-shapes'
import { TrackGrip, NodeGrip } from '../canvas/GripPrimitives'

export function LivingGrip({ shape: s, z }: { shape: LivingShape; z: number }) {
  const across = <path className="part-detail part-line" d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" />
  switch (s.kind) {
    case 'cladeLabel': {
      const w = Math.max(17, s.w * z),
        h = Math.max(14, s.h * z)
      return (
        <>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} className="handle-target" />
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={1} className="part-outline" />
          <path d={'M' + -Math.min(w / 2, 8) + ',' + (h / 2 + 2) + 'h' + Math.min(w, 16)} className="part-line" />
          <g transform={s.horizontal ? 'translate(' + (w / 2 + 7) + ' 0) rotate(90)' : 'translate(0 ' + (-h / 2 - 6) + ')'}>{across}</g>
        </>
      )
    }
    case 'cladeNode':
      return (
        <>
          {s.children.map(([x, y], i) => (
            s.horizontal
              ? <path key={i} d={'M0,0V' + y * z + 'H' + x * z} className="part-line" fill="none" />
              : <line key={i} x2={x * z} y2={y * z} className="part-line" />
          ))}
          <circle r={11} className="handle-target" />
          <NodeGrip r={s.root ? 5.8 : 4.4} />
          <path
            className="part-detail part-line"
            d="M-9,-7Q0,-14 9,-7L8,-11M9,-7L5,-7 M9,7Q0,14 -9,7L-8,11M-9,7H-5"
          />
        </>
      )
    case 'siteSlot': {
      const w = s.w * z,
        h = s.h * z
      return (
        <>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} className="handle-target" />
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            className="part-outline"
            strokeDasharray={s.enabled ? undefined : '3 3'}
          />
          <g className="part-detail" transform={'translate(' + (w / 2 - 1) + ' ' + (1 - h / 2) + ')'}>
            <NodeGrip r={6.5} />
            <path className="glyph-line" strokeWidth={1.5} d={s.enabled ? 'M-3,0H3' : 'M-3,0H3M0,-3V3'} />
          </g>
        </>
      )
    }
    case 'filamentEdge': {
      const p = s.pitch * z,
        cy = ((s.rows - 1) * p) / 2
      return (
        <>
          <path
            className="part-guide"
            d={'M0,' + -cy + 'V' + cy + ' M' + s.mirror * z + ',' + -cy + 'v' + 2 * cy}
          />
          <line y1={-cy} y2={cy} className="part-hit" style={{ strokeWidth: 12 }} />
          {Array.from({ length: s.rows }, (_, i) => (
            <path
              key={i}
              className="part-line"
              style={{ strokeWidth: s.thick ? 2.6 : 1.4 }}
              d={'M0,' + (p * i - cy) + 'h' + s.sign * Math.min(s.length * z, 11)}
            />
          ))}
          <g transform={'scale(' + s.sign + ',1)'}>
            <circle r={11} className="handle-target" />
            {s.thick ? <path className="control-surface" d="M-6,0L-1,-5H5V5H-1Z" /> : <NodeGrip r={4.2} />}
          </g>
          <g transform={'translate(0 ' + (-cy - 8) + ')'}>{across}</g>
        </>
      )
    }
    case 'columnGrip': {
      const h = s.height * z
      return (
        <>
          <line y1={-5} y2={h} className="part-guide" />
          {s.pair != null && <path className="part-guide" d={'M0,-6H' + s.pair * z + 'V' + h} />}
          <g transform="translate(0 -9)">
            <circle r={10} className="handle-target" />
            <path className="control-surface" d="M-4,-4H4V1L0,6L-4,1Z" />
            {across}
          </g>
        </>
      )
    }
    case 'rowInterval': {
      const n = Math.min(5, s.count ?? 2),
        h = Math.max(9, s.extent * z)
      return (
        <>
          <rect x={-11} y={-h / 2 - 4} width={22} height={h + 8} className="handle-target" />
          <line y1={-h / 2} y2={h / 2} className="part-guide" />
          {Array.from({ length: n }, (_, i) => (
            <line
              key={i}
              className="part-line"
              x1={-4}
              x2={4}
              y1={h * (i / (n - 1) - 0.5)}
              y2={h * (i / (n - 1) - 0.5)}
            />
          ))}
          {!s.count && <TrackGrip angle={90} />}
          <g transform={'translate(0 ' + (-h / 2 - 6) + ') rotate(' + (s.count ? 0 : 90) + ')'}>{across}</g>
        </>
      )
    }
  }
}
