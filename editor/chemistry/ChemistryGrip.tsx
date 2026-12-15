import type { ChemistryShape } from '../canvas/gizmo-shapes'

// Leave the symbol, bond strokes and filled electrons legible under the hover marks.
function Ends({ r, vertical = false }: { r: number; vertical?: boolean }) {
  return (
    <g className="part-detail" transform={vertical ? 'rotate(90)' : undefined}>
      {[-1, 1].map((sign) => (
        <path
          key={sign}
          className="part-line"
          transform={'scale(' + sign + ' 1) translate(' + r + ')'}
          d="M-4,-4L0,0L-4,4"
        />
      ))}
    </g>
  )
}
function Pair({ gap, r, present }: { gap: number; r: number; present: boolean }) {
  return (
    <>
      {[-1, 1].map((k) => (
        <circle
          key={k}
          cy={(k * gap) / 2}
          r={r}
          fill={present ? 'none' : 'white'}
          stroke="currentColor"
          strokeWidth={1.4}
          strokeDasharray={present ? undefined : '3 2'}
        />
      ))}
    </>
  )
}
export function ChemistryGrip({ shape, z }: { shape: ChemistryShape; z: number }) {
  switch (shape.kind) {
    case 'bond': {
      const r = Math.max(4, (shape.length / 2 - shape.trim) * z - 3)
      const step = shape.spacing * z
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <line
            x1={-r}
            x2={r}
            className="part-hit"
            style={{ strokeWidth: Math.max(16, step * (shape.order - 1) + 10) }}
          />
          <g className="chemical-bond">
            {Array.from({ length: shape.order }, (_, j) => {
              const offset = (j - (shape.order - 1) / 2) * step
              return shape.lewis ? (
                <g key={j} transform={'translate(' + offset + ')'}>
                  <Pair gap={shape.pairGap * z} r={Math.max(3, step / 2)} present />
                </g>
              ) : (
                <line key={j} x1={-r} x2={r} y1={offset} y2={offset} className="part-line" />
              )
            })}
          </g>
          <Ends r={r + 1} />
        </g>
      )
    }
    case 'chemicalSite': {
      const a = Math.max(7, (shape.width * z) / 2 + 3),
        b = Math.max(8, shape.size * z * 0.43 + 3)
      return (
        <>
          <ellipse rx={a} ry={b} className="handle-target" />
          <ellipse
            rx={a}
            ry={b}
            className="part-outline"
            strokeDasharray={shape.action === 'branch' ? '5 3' : undefined}
          />
          <Ends r={a + 9} />
          {shape.action !== 'stretch' && <Ends r={b + 9} vertical />}
        </>
      )
    }
    case 'lonePair': {
      const gap = shape.gap * z
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <rect x={-8} y={-gap / 2 - 6} width={16} height={gap + 12} rx={8} className="handle-target" />
          <Pair gap={gap} r={Math.max(3.4, gap * 0.24)} present={shape.present} />
          <Ends r={13} />
        </g>
      )
    }
    case 'addBranch':
      return (
        <>
          <path className="part-guide" d={'M0,0V' + shape.span * z * (shape.up ? 1 : -1) * 0.72} />
          <circle r={12} className="handle-target" />
          <g className="orbit-knob">
            <circle r={7.5} className="control-surface" />
            <path d="M-3.5,0H3.5M0,-3.5V3.5" className="glyph-line" strokeWidth={1.8} strokeLinecap="round" />
          </g>
        </>
      )
    case 'gap': {
      const a = Math.max(9, (Math.abs(shape.width) * z) / 2)
      return (
        <>
          <line x1={-a} x2={a} className="part-hit" />
          <line x1={-a} x2={a} className="part-guide" />
          {[-1, 1].map((t) => (
            <path
              key={t}
              transform={'scale(' + t + ' 1) translate(' + a + ')'}
              d="M0,-5V5M-6,-3L-2,0L-6,3"
              className="part-line"
            />
          ))}
        </>
      )
    }
    case 'nucleus': {
      const r = Math.max(7, shape.radius * z + 3)
      return (
        <>
          <circle r={r} className="part-outline" />
          <circle r={r} className="handle-target" />
          <Ends r={r + 8} />
          <Ends r={r + 8} vertical />
        </>
      )
    }
    case 'shell': {
      const r = shape.radius * z
      return (
        <>
          <circle r={r} className="part-hit orbit-hit" />
          <circle r={r} className="part-line orbit-stroke" />
          <g transform={'rotate(' + shape.angle + ')'}>
            <line x2={r} className="part-detail part-guide" />
            <g transform={'translate(' + r + ')'}>
              <circle r={10} className="handle-target shell-pull" />
              <g className="part-detail">
                <circle r={7.5} fill="white" stroke="currentColor" strokeWidth={1.4} />
                <path
                  d="M-1.7,-2.8L-4.5,0L-1.7,2.8 M1.7,-2.8L4.5,0L1.7,2.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.45}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          </g>
        </>
      )
    }
    case 'electron': {
      const r = Math.max(5, shape.radius * z + 2)
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <circle r={Math.max(9, r + 2)} className="handle-target" />
          <circle r={r} className="part-outline" strokeDasharray={shape.present ? undefined : '3 2'} />
          {!shape.present && <path d="M-2.5,0H2.5M0,-2.5V2.5" stroke="currentColor" strokeWidth={1.4} />}
          <g transform={'translate(0 ' + (-r - 4) + ')'} className="part-detail">
            <path className="part-line" d="M-14,3Q0,-3 14,3M-11,-2L-14,3L-9,5M11,-2L14,3L9,5" />
          </g>
        </g>
      )
    }
    case 'sharedPair': {
      const h = shape.height * z,
        gap = shape.gap * z,
        r = shape.radius * z + 2,
        w = gap * (shape.count - 1) + 2 * r + 6
      return (
        <>
          <rect x={-w / 2} y={-h / 2 - r} width={w} height={h + r * 2} rx={w / 2} className="handle-target" />
          {Array.from({ length: shape.count }, (_, j) => (
            <g key={j} transform={'translate(' + (j - (shape.count - 1) / 2) * gap + ')'}>
              <line y1={-h / 2 + r} y2={h / 2 - r} className="part-guide" />
              <Pair gap={h} r={r} present />
            </g>
          ))}
          <Ends r={h / 2 + r + 8} vertical />
        </>
      )
    }
  }
}
