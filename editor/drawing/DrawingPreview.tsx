import { t } from '../../src/i18n/index'
import { fractionSpacing } from '../../src/print/fraction'
import { verticalRows } from '../../src/print/vertical-text'
import { cellGrid } from '../../src/charts/table-compose'
import { numberLine } from '../../src/charts/number-line'
import { columnChart } from '../../src/charts/column'
import { strata } from '../../src/earth/strata'
import { pendulum } from '../../src/physics/mechanics/pendulum'
import { trajectory } from '../../src/physics/mechanics/trajectory'
import { inclineTrack } from '../../src/physics/mechanics/incline'
import { signalPlot } from '../../src/charts/signal'
import { flowDiagram } from '../../src/diagrams/flow'
import { contourLayout } from '../../src/drawing/contour-geometry'
import { drawingGuide } from '../../src/drawing/guide'
import type { FigureMark } from '../../src/types'
import type { RecordNode } from '../model'

function PreviewStroke({ mark }: { mark: RecordNode }) {
  const e = mark.encode?.update
  if (!e) return null
  const attrs = {
    stroke: e.stroke?.value,
    strokeWidth: e.strokeWidth?.value,
    strokeDasharray: e.strokeDash?.value?.join(' '),
    fill: e.fill?.value ?? 'none',
  }
  const x = e.x?.value ?? 0,
    y = e.y?.value ?? 0
  switch (mark.type) {
    case 'rect':
      return (
        <rect {...attrs} x={x} y={y} width={e.width.value} height={e.height.value} rx={e.cornerRadius?.value} />
      )
    case 'path':
      return <path {...attrs} d={e.path.value} />
    case 'rule':
      return <line {...attrs} x1={x} y1={y} x2={e.x2.value} y2={e.y2.value} />
    case 'symbol':
      return <circle {...attrs} cx={x} cy={y} r={Math.sqrt(e.size.value) / 2} />
    case 'text': {
      const text = String(e.text?.value ?? '')
      const power = /^10\^\{([^}]+)\}$/.exec(text)
      const italic = /^\*[^*]+\*$/.test(text)
      return (
        <text
          x={x}
          y={y}
          fontSize={e.fontSize?.value}
          fontStyle={italic ? 'italic' : undefined}
          fontFamily={italic ? 'Times New Roman, serif' : undefined}
          textAnchor="middle"
          fill={e.fill?.value ?? 'black'}
          dominantBaseline="central"
        >
          {power ? (
            <>
              {'10'}
              <tspan fontSize="72%" dy="-.5em">
                {power[1]}
              </tspan>
            </>
          ) : italic ? (
            text.slice(1, -1)
          ) : (
            text
          )}
        </text>
      )
    }
  }
  return null
}
/** Reuse the same curves and print primitives as the renderer during placement. */
export function DrawingPreview({ mark, z }: { mark: FigureMark; z: number }) {
  if (mark.type === 'table' && mark.rows && !mark.from) {
    const { width, height, xs, ys } = cellGrid(mark)
    return (
      <g
        className="drawing-preview"
        transform={'scale(' + z + ') translate(' + mark.x + ' ' + mark.y + ')'}
        opacity={0.82}
      >
        <rect width={width} height={height} fill="white" />
        {mark.rows[0].fill && <rect width={width} height={ys[1]} fill={mark.rows[0].fill} />}
        <path
          d={xs.map((x) => 'M' + x + ',0V' + height).join('') + ys.map((y) => 'M0,' + y + 'H' + width).join('')}
          stroke={mark.stroke}
          strokeWidth={mark.strokeWidth}
          fill="none"
        />
      </g>
    )
  }
  if (mark.type === 'fraction') {
    const f = fractionSpacing(mark),
      r = f.padding + f.fontSize
    return (
      <g
        className="drawing-preview"
        transform={'scale(' + z + ') translate(' + mark.x + ' ' + mark.y + ')'}
        opacity={0.84}
        textAnchor="middle"
        fill={mark.fill ?? '#222'}
      >
        <text fontSize={f.fontSize} y={f.numeratorBaseline}>
          {t('분자')}
        </text>
        <line x1={-r} x2={r} stroke={mark.fill ?? 'black'} strokeWidth={f.strokeWidth} />
        <text fontSize={f.denominatorSize} y={f.denominatorBaseline}>
          {t('분모')}
        </text>
      </g>
    )
  }
  return (
    <g className="drawing-preview" transform={'scale(' + z + ')'} opacity={0.84}>
      {mark.type === 'verticalText' ? (
        <g transform={'translate(' + mark.x + ' ' + mark.y + ')'} fill={mark.fill ?? '#222'} textAnchor="middle">
          {verticalRows(mark).rows.map((r, i) => (
            <text key={i} fontSize={r.size} y={r.offset}>
              {r.text}
            </text>
          ))}
        </g>
      ) : mark.type === 'numberLine' ||
        mark.type === 'signalPlot' ||
        mark.type === 'columnChart' ||
        mark.type === 'strata' ||
        mark.type === 'pendulum' ||
        mark.type === 'trajectory' ||
        mark.type === 'inclineTrack' ? (
        <g transform={'translate(' + mark.x + ' ' + mark.y + ')'}>
          {(mark.type === 'numberLine'
            ? numberLine(mark)
            : mark.type === 'signalPlot'
              ? signalPlot(mark)
              : mark.type === 'columnChart'
                ? columnChart(mark)
                : mark.type === 'trajectory'
                  ? trajectory(mark)
                  : mark.type === 'pendulum'
                    ? pendulum(mark)
                    : mark.type === 'strata'
                      ? strata(mark)
                      : inclineTrack(mark)
          ).marks?.map((m, i) => (
            <PreviewStroke key={i} mark={m} />
          ))}
        </g>
      ) : mark.type === 'flowDiagram' ? (
        <g transform={'translate(' + mark.x + ' ' + mark.y + ')'}>
          {flowDiagram(mark).marks?.map((m, i) => (
            <PreviewStroke key={i} mark={m} />
          ))}
        </g>
      ) : mark.type === 'contourDrawing' ? (
        <g transform={'translate(' + mark.x + ' ' + mark.y + ')'}>
          {contourLayout(mark).shapes.map(({ shape: s, d }) => (
            <path
              key={s.id}
              d={d}
              fill={s.fill ?? 'none'}
              stroke={s.stroke ?? '#222'}
              strokeWidth={s.strokeWidth ?? mark.strokeWidth}
              strokeDasharray={s.dash?.join(' ')}
            />
          ))}
        </g>
      ) : mark.type === 'drawingGuide' ? (
        <g transform={'translate(' + mark.x + ' ' + mark.y + ')'}>
          {drawingGuide(mark).marks?.map((m, i) => (
            <PreviewStroke key={i} mark={m} />
          ))}
        </g>
      ) : (
        <PreviewStroke mark={mark} />
      )}
    </g>
  )
}
