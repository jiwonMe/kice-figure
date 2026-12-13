import { useId } from 'react'
import type { VennShape } from '../canvas/gizmo-shapes'
import { TrackGrip } from '../canvas/GripPrimitives'

export function VennGrip({ shape: s, z }: { shape: VennShape; z: number }) {
  const id = useId()
  switch (s.kind) {
    case 'vennFrame': {
      const w = s.width * z,
        h = s.height * z
      const b = { x: -w / 2, y: -h / 2, width: w, height: h, rx: s.corner * z }
      return (
        <>
          <rect {...b} className="part-hit" style={{ strokeWidth: 13, pointerEvents: 'stroke' }} />
          <rect {...b} className="part-line traced-path" />
        </>
      )
    }
    case 'vennSet':
      return (
        <>
          <ellipse
            className="part-hit"
            rx={s.rx * z}
            ry={s.ry * z}
            style={{ strokeWidth: 14, pointerEvents: 'stroke' }}
          />
          <ellipse className="part-line traced-path" rx={s.rx * z} ry={s.ry * z} />
          <path className="part-line part-detail" d="M-5,0H5M0,-5V5" />
        </>
      )
    case 'vennTitle':
      return (
        <>
          <ellipse className="part-guide part-detail" cx={s.x * z} cy={s.y * z} rx={s.rx * z} ry={s.ry * z} />
          <rect
            className="handle-target"
            x={(-s.w * z) / 2 - 3}
            y={(-s.h * z) / 2 - 2}
            width={s.w * z + 6}
            height={s.h * z + 4}
          />
          <line
            className="part-line part-detail"
            y1={(s.h * z) / 2}
            y2={(s.h * z) / 2}
            x1={(-s.w * z) / 2}
            x2={(s.w * z) / 2}
          />
        </>
      )
    case 'vennRadius':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line className="part-guide" x1={-s.value * z} x2={-s.clear * z} />
          <g transform={'translate(' + (s.clear ? s.clear * z + 12 : 0) + ' 0)'}>
            <TrackGrip />
            <path className="part-line part-detail" d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" />
          </g>
        </g>
      )
    case 'vennArea': {
      // Nested clip paths implement exact membership including excluded sets.
      let fill = (
        <path d={s.bounds} className="part-outline venn-fill" style={{ stroke: 'none', pointerEvents: 'fill' }} />
      )
      for (let i = 0; i < s.clips.length; i++) fill = <g clipPath={'url(#' + id + '-' + i + ')'}>{fill}</g>
      return (
        <g transform={'scale(' + z + ')'}>
          <defs>
            {s.clips.map((d, i) => (
              <clipPath key={i} id={id + '-' + i}>
                <path clipRule="evenodd" d={d} />
              </clipPath>
            ))}
          </defs>
          {fill}
        </g>
      )
    }
  }
}
