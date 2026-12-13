import type { RulerShape } from '../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'

export function NumberLineGrip({ shape: s, z }: { shape: RulerShape; z: number }) {
  if (s.kind === 'rangeBand')
    return (
      <>
        <rect
          x={(-s.width * z) / 2}
          y={(-s.height * z) / 2}
          width={s.width * z}
          height={s.height * z}
          className="part-outline"
        />
        <g transform={s.vertical ? 'rotate(-90)' : undefined} className="part-detail">
          <path className="part-guide" d={'M0,0V' + -s.offset * z} />
          <path className="part-line" d="M-10,0h20m-4,-4 4,4 -4,4M-6,-4 -10,0 -6,4" />
        </g>
      </>
    )
  const rotate = s.vertical ? 'rotate(-90)' : undefined
  const content = () => {
    switch (s.kind) {
      case 'rulerSpine': {
        const w = (s.length * z) / 2,
          d = 'M' + -w + ',0H' + w
        return (
          <>
            <path d={d} className="part-hit" />
            <path className="part-line" d={d} />
          </>
        )
      }
      case 'rulerTip':
        return (
          <g transform={s.first ? 'scale(-1,1)' : undefined}>
            <circle r={11} className="handle-target" />
            <path d="M-4,-6 5,0 -4,6" className="part-line" />
            <path d="M1,-6 10,0 1,6" className="part-line part-detail" />
          </g>
        )
      case 'rulerMark': {
        const r = s.size * z
        if (s.shape === 'tick' || s.shape === 'minor') {
          const a = ((s.dir - 1) * r) / 2,
            b = a + r
          return (
            <>
              <path className="part-hit" d={'M0,' + a + 'V' + b} />
              <path className="part-line" d={'M0,' + a + 'V' + b} />
              <g className="part-detail">
                <path className="part-line" d="M-10,0H10M-7,-3 -10,0 -7,3M7,-3 10,0 7,3" />
              </g>
            </>
          )
        }
        return (
          <>
            <circle r={Math.max(10, r + 4)} className="handle-target" />
            <circle r={Math.max(3, r) + 1.5} className="part-line" style={{ fill: 'none' }} />
            <g className="part-detail">
              <path className="part-line" transform={'translate(' + (-r - 7) + ' 0)'} d="M2,-3 -1,0 2,3" />
              <path className="part-line" transform={'translate(' + (r + 7) + ' 0)'} d="M-2,-3 1,0 -2,3" />
            </g>
          </>
        )
      }
      case 'markSize':
        return (
          <g transform={'translate(0 ' + s.sign * 9 + ')'}>
            <TrackGrip angle={90} />
          </g>
        )
      case 'rangeSize':
        return (
          <>
            <path d={'M' + (-s.span * z) / 2 + ',0h' + s.span * z} className="part-guide" />
            <TrackGrip angle={90} />
          </>
        )
      case 'rangeLink':
        return (
          <>
            <rect className="handle-target" x={-10} y={-12} width={20} height={24} />
            <path className="part-line" d={'M' + (-s.width * z) / 2 + ',0h' + s.width * z} />
            <NodeGrip r={3.2} />
          </>
        )
      case 'rangeEnd': {
        const a = Math.max(5, (s.height * z) / 2)
        return (
          <g transform={s.first ? undefined : 'scale(-1,1)'}>
            <rect x={-10} y={-a - 5} width={20} height={2 * a + 10} className="handle-target" />
            {s.zoomed ? (
              <path className="control-surface" d="M0,-4 4,0 0,4 -4,0Z" />
            ) : (
              <>
                <path d={'M5,' + -a + 'H0V' + a + 'h5'} className="part-line" />
                <TrackGrip />
              </>
            )}
          </g>
        )
      }
    }
  }
  return <g transform={rotate}>{content()}</g>
}
