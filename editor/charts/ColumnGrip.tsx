import type { ColumnShape } from '../canvas/gizmo-shapes'
import { TrackGrip } from '../canvas/GripPrimitives'
export function ColumnGrip({ shape: s, z }: { shape: ColumnShape; z: number }) {
  if (s.kind === 'calloutEnd') {
    return (
      <g transform={s.vertical ? undefined : 'rotate(90)'}>
        <circle className="handle-target" r={8} />
        {s.row ? (
          <>
            <rect x={-3.5} y={-6} width={7} height={12} rx={3.5} className="control-surface" />
            <path className="glyph-line" d="M-1.5 -1.5H1.5M-1.5 1.5H1.5" />
          </>
        ) : (
          <circle className="control-surface" r={3.5} />
        )}
        <path className="part-line part-detail" d="M-2.5 -8L0 -10.5 2.5 -8M-2.5 8L0 10.5 2.5 8" />
      </g>
    )
  }
  if (s.kind === 'categoryNotch') {
    return (
      <g transform={s.horizontal ? 'rotate(90)' : undefined}>
        <rect className="handle-target" x={-9} y={-8} width={18} height={16} />
        <path className="part-line" pointerEvents="none" d={'M0 0V' + s.length * z} />
        <rect className="control-surface" x={-5} y={-2} width={10} height={4} rx={2} />
      </g>
    )
  }
  if (s.kind === 'keySwatch') {
    const width = s.width * z,
      height = s.height * z
    return (
      <g>
        <rect
          className="handle-target"
          x={-Math.max(8, width / 2)}
          y={-Math.max(8, height / 2)}
          width={Math.max(16, width)}
          height={Math.max(16, height)}
        />
        <rect
          className="part-outline"
          x={-width / 2 - 1.5}
          y={-height / 2 - 1.5}
          width={width + 3}
          height={height + 3}
          rx={2}
        />
        <g className="part-detail">
          <rect x={-6} y={-8} width={12} height={16} rx="3" className="control-surface" />
          {[-2, 2].map((x) =>
            [-4, 0, 4].map((y) => <circle key={x + ':' + y} cx={x} cy={y} r={1} className="glyph" />),
          )}
        </g>
      </g>
    )
  }
  if (s.kind === 'keyWidth') {
    const h = (s.height * z) / 2
    return (
      <g>
        <path className="part-line part-detail" d={`M0 ${-h}V${h}M-10 -3l-3 3 3 3M10 -3l3 3 -3 3`} />
        <rect className="handle-target" x="-7" y={-h} width="14" height={2 * h} />
        <rect className="control-surface" x="-3" y="-7" width="6" height="14" rx="3" />
      </g>
    )
  }
  if (s.kind === 'comboAnchor') {
    const len = Math.hypot(s.dx, s.dy)
    const radius = Math.min(Math.max(13, len * z * 0.28), 19)
    const x = len ? (radius * s.dx) / len : 0,
      y = len ? (radius * s.dy) / len : -15
    return (
      <>
        <path d={'M0 0L' + [s.dx * z, s.dy * z]} className="part-guide" pointerEvents="none" />
        <circle r={3.25} className="control-surface" pointerEvents="none" />
        <g transform={'translate(' + [x, y] + ')'}>
          <circle r={10} className="handle-target" />
          <circle r={6.5} className="control-surface" />
          <path d="M-1 -2.5L-4 0 -1 2.5 M1 -2.5L4 0 1 2.5" className="glyph-line" />
        </g>
      </>
    )
  }
  if (s.kind === 'comboCategories') {
    const left = -s.x * z,
      right = (s.width - s.x) * z
    return (
      <g>
        <g pointerEvents="none">
          <path
            className="part-guide part-detail"
            d={`M${left} ${s.zero * z}H${right} M${left} ${s.bottom * z}H${right}`}
          />
          <path className="part-line part-detail" d={`M${left} -4V0H${right}V-4`} />
        </g>
        <rect className="handle-target" x={-21} y={-9} width={42} height={18} />
        <rect className="control-surface" x={-15} y={-5} width={30} height={10} rx={5} />
        <path className="glyph-line" d="M-9 0h4 M-2.6 -1.3L0 -3.6 2.6 -1.3 M-2.6 1.3L0 3.6 2.6 1.3 M5 0h4" />
      </g>
    )
  }
  if (s.kind === 'comboHeading') {
    const w = Math.max(6, s.width * z * 0.5 - 5)
    return (
      <g>
        <path d={'M' + -w + ' 5V0H' + w + 'V5'} className="part-line" pointerEvents="none" />
        <rect className="handle-target" width={2 * w} height={15} x={-w} y={-8} />
        <rect
          className="control-surface"
          x={-Math.min(w, 11)}
          y={-3}
          width={2 * Math.min(w, 11)}
          height={6}
          rx={3}
        />
        <path d="M-3 -6L0 -9 3 -6" className="part-line part-detail" />
      </g>
    )
  }
  if (s.kind === 'comboNode') {
    const r = Math.max(s.dense ? 3 : 4, Math.min(8, s.radius * z + 1.3))
    return (
      <>
        <circle className="handle-target" r={Math.max(s.dense ? 6 : 9, r + 3)} />
        <line x2={s.axis * z} className="part-guide part-detail" />
        <circle className="control-surface" r={r} />
        <circle className="glyph" r={1.4} />
        <path className="part-line part-detail" d={'M-3 ' + (-r - 3) + 'l3 -3 3 3M-3 ' + (r + 3) + 'l3 3 3 -3'} />
      </>
    )
  }
  if (s.kind === 'comboLimit') {
    const sign = s.left ? -1 : 1
    const y = s.max ? -5 : 5
    const x = sign * 42
    return (
      <g>
        <path className="part-guide part-detail" d={'M0 ' + s.span * z * (s.max ? 1 : -1) + 'V0L' + [x, y]} />
        <g transform={'translate(' + [x, y] + ')'}>
          <rect className="handle-target" x={-9} y={-12} width={18} height={24} />
          <rect className="control-surface" x={-5} y={-8} width={10} height={16} rx={5} />
          <path className="glyph-line" d="M-2 -2L0 -4L2 -2M-2 2L0 4L2 2" />
        </g>
      </g>
    )
  }
  if (s.kind === 'columnLegend' || s.kind === 'columnBody') {
    const w = s.width * z,
      h = s.height * z
    return (
      <>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} className="part-outline" />
        <g
          transform={
            s.kind === 'columnLegend'
              ? 'translate(0 ' + (-h / 2 - 9) + ')'
              : s.horizontal
                ? 'rotate(90)'
                : undefined
          }
        >
          {s.kind === 'columnLegend' ? (
            <>
              <rect className="handle-target" x={-21} width={42} y={-10} height={20} />
              <rect className="control-surface" x={-14} width={28} y={-4} height={8} rx={4} />
              {[-4, 0, 4].map((x) => (
                <circle key={x} r={1} className="glyph" cx={x} />
              ))}
            </>
          ) : (
            <path className="part-line part-detail" d="M0,-8V8M-3,-5L0,-8L3,-5M-3,5L0,8L3,5" />
          )}
        </g>
      </>
    )
  }
  if (s.kind === 'columnBreak')
    return (
      <>
        <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
          <path className="part-hit" vectorEffect="non-scaling-stroke" d={s.d} />
          <path className="part-line traced-path" vectorEffect="non-scaling-stroke" d={s.d} />
        </g>
        <g transform={s.horizontal ? 'rotate(90)' : undefined}>
          <rect className="handle-target" x={-15} y={-11} width={30} height={22} />
          <rect className="control-surface" x={-12} y={-6} width={24} height={12} rx={6} />
          <path className="glyph-line" d="M-7,-1Q-3,-5 0,-1T7,-1M-7,2Q-3,-2 0,2T7,2" />
          <path className="part-line part-detail" d="M-3,-10L0,-13L3,-10M-3,10L0,13L3,10" />
        </g>
      </>
    )
  const r = (s.span * z) / 2
  return (
    <g transform={s.horizontal ? 'rotate(90)' : undefined}>
      {s.kind === 'columnGroup' ? (
        <>
          <path d={'M' + -r + ',0v4H' + r + 'v-4M0,4v5'} className="part-guide part-detail" />
          <g transform="translate(0 11)">
            <rect className="handle-target" x={-13} y={-9} width={26} height={18} />
            <rect className="control-surface" x={-10} y={-5} width={20} height={10} rx={5} />
            <path className="glyph-line" d="M-6,0H6M-3,-2.5L-6,0L-3,2.5M3,-2.5L6,0L3,2.5" />
          </g>
        </>
      ) : (
        <>
          <line className="part-line" y1={-r} y2={r} />
          <TrackGrip />
          <path className="part-line part-detail" d="M-10,-3L-13,0L-10,3M10,-3L13,0L10,3" />
        </>
      )}
    </g>
  )
}
