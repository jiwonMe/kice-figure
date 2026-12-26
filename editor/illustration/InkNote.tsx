import { t } from '../../src/i18n/index'
import { memo } from 'react'
import { plateGeometry } from '../../src/illustration/bitmap-geometry'
import type { PlateNote } from '../../src/illustration/bitmap-types'
import type { Size } from '../../src/illustration/bitmap-edit'

type Props = Size & {
  n: PlateNote
  i: number
  strokeWidth?: number
  fontSize?: number
  z: number
  active: boolean
  handles: boolean
  editable: boolean
}
const family = {
  'kice:gothic': '"SM JGothic10 Std", AppleGothic, Pretendard, sans-serif',
  'kice:serif': '"SM JMyungJo Std", AppleMyungjo, "Noto Serif KR", serif',
  'kice:math': '"Latin Modern Math", "STIX Two Text", "Times New Roman", serif',
}
export function captionFamily(font: string) {
  return family[font as keyof typeof family]
}
export const InkNote = memo(function InkNote(p: Props) {
  const { n, i, z, active, handles, editable } = p
  const { ink, label, grips } = plateGeometry(p, n)
  const canSelect = editable && !n.locked
  const a = grips.a,
    b = grips.b
  const secondText = n.kind === 'leader'
  return (
    <g
      className="art-note"
      data-note={i}
      data-active={active}
      data-fixed={n.locked}
      pointerEvents={canSelect ? 'auto' : 'none'}
    >
      {ink.map(({ d, width, fill, dash, stroke }, k) => (
        <path
          key={k}
          d={d}
          strokeWidth={width}
          stroke={stroke}
          strokeDasharray={dash?.join(' ')}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={fill ?? 'none'}
        />
      ))}
      {label && (
        <g data-type="caption" data-handle={secondText ? 'b' : n.kind === 'dimension' ? 'offset' : 'a'}>
          <rect
            x={label.x - label.width / 2 - 3 / z}
            y={label.y - label.height / 2 - 2 / z}
            width={label.width + 6 / z}
            height={label.height + 4 / z}
            fill="transparent"
            stroke={active ? '#0d99ff' : 'none'}
            strokeWidth={1 / z}
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={label.size}
            fill={label.color}
            fontFamily={captionFamily(label.font)}
            fontStyle={label.italic ? 'italic' : undefined}
            stroke={label.halo ? 'white' : undefined}
            strokeWidth={label.halo * 2}
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {label.lines.map((line, j) => (
              <tspan key={j} x={label.x} y={label.y + (j - (label.lines.length - 1) / 2) * label.lineHeight}>
                {line}
              </tspan>
            ))}
          </text>
        </g>
      )}
      {canSelect && (
        <>
          {ink.length > 0 && (
            <path
              className="art-hit"
              d={ink.map((v) => v.d).join('')}
              fill="none"
              strokeWidth={11 / z}
              stroke="transparent"
              pointerEvents="stroke"
            />
          )}
          {active && ink.length > 0 && (
            <path
              d={ink.map((v) => v.d).join('')}
              fill="none"
              stroke="#0d99ff"
              strokeWidth={1.45 / z}
              pointerEvents="none"
            />
          )}
          {active && grips.via && b && n.kind !== 'point' && 'curve' in n && n.curve && (
            <path
              d={`M${a.x},${a.y}L${grips.via.x},${grips.via.y}L${b.x},${b.y}`}
              stroke="#0d99ff"
              strokeWidth={1 / z}
              strokeDasharray={`${4 / z} ${3 / z}`}
              fill="none"
              pointerEvents="none"
            />
          )}
          {handles &&
            Object.entries(grips).map(([key, p]) => {
              if (!p || (!b && key === 'a' && n.kind === 'label') || (secondText && key === 'b')) return null
              const target = (key === 'a' && n.kind === 'leader') || n.kind === 'point'
              const name = target
                ? t('가리키는 곳')
                : key === 'via'
                  ? t('지시선 꺾임')
                  : key === 'offset'
                    ? t('치수선 간격')
                    : key === 'a'
                      ? t('시작점')
                      : t('끝점')
              return (
                <g
                  key={key}
                  aria-label={name}
                  data-handle={key}
                  className="art-grip"
                  transform={`translate(${p.x},${p.y}) scale(${1 / z})`}
                >
                  <title>{name}</title>
                  <circle r="10" fill="transparent" />
                  <g fill="white" stroke="#0d99ff" strokeWidth="1.6">
                    {key === 'via' ? (
                      <path d="M0 -5L5 0L0 5L-5 0Z" />
                    ) : key === 'offset' ? (
                      <path d="M-7 -3H7Q10 0 7 3H-7Q-10 0-7-3Z" />
                    ) : target ? (
                      <>
                        <circle r="5.5" fill="none" stroke="white" strokeWidth="3" />
                        <circle r="5.5" fill="none" />
                        <path d="M-9 0H-3M3 0H9M0-9V-3M0 3V9" />
                      </>
                    ) : (
                      <circle r="4.2" />
                    )}
                  </g>
                </g>
              )
            })}
        </>
      )}
    </g>
  )
})
