import { t } from '../../src/i18n/index'
import { axesInfo, endpoints } from '../../src/math/axes'
import { coordinates } from '../../src/math/coordinates'
import type { Source } from '../../src/math/source'
import type { Output } from './math-runtime'

export function AxisGrips({
  source,
  output,
  z,
  show,
}: {
  source: Source
  output: Output
  z: number
  show: boolean
}) {
  const a = axesInfo(source, output.labels)
  const frame = output.inspection.frame
  if (!a || !frame) return null
  const c = coordinates(frame, output.scene)
  return (
    <g className="mc-axis-grips" pointerEvents="none" data-show={show || undefined}>
      {endpoints.map((key, i) => {
        const value = a.bounds[key],
          isX = i < 2
        const p = c.canvas(isX ? { x: value, y: 0 } : { x: 0, y: value })
        return (
          <g
            key={key}
            className="mc-axis-end"
            data-mid={key}
            data-part="axisEnd"
            transform={
              'translate(' + p.x + ' ' + p.y + ') scale(' + 1 / z + ') rotate(' + [180, 0, 90, -90][i] + ')'
            }
            style={{ cursor: isX ? 'ew-resize' : 'ns-resize' }}
            pointerEvents="all"
            aria-label={[t('x축 시작'), t('x축 끝'), t('y축 시작'), t('y축 끝')][i]}
            aria-description={t('끌어서 범위 조절 · Shift 0.5씩')}
            data-value={value}
          >
            <rect x={-9} y={-10} width={16} height={20} fill="transparent" />
            <g className="mc-axis-handle">
              <path
                d="M-2 -5L5 0 -2 5"
                fill="none"
                stroke="white"
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M-2 -5L5 0 -2 5M-6 -5V5"
                fill="none"
                stroke="#0d99ff"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        )
      })}
      {a.labels.map(({ key, box: b, value }) => (
        <rect
          key={key}
          className="mc-axis-text"
          data-mid={key}
          data-part="axisLabel"
          pointerEvents="all"
          fill="transparent"
          style={{ cursor: 'text' }}
          x={b.x - 2 / z}
          y={b.y - 2 / z}
          width={b.width + 4 / z}
          height={b.height + 4 / z}
          strokeWidth={1 / z}
          aria-label={t('{0} 축 라벨', value)}
          aria-description={t('두 번 클릭해 수정 · 드래그해 독립 라벨로 이동')}
        />
      ))}
    </g>
  )
}
