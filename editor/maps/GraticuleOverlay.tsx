import { t } from '../../src/i18n/index'
import { coordinateGrid, gridGuides, setGridGuides } from '../../src/maps/coordinate-grid'
import { gridDegree } from '../../src/maps/coordinate-lines'
import { graticuleLayout, degreeText, captionHandle } from '../../src/maps/graticule-layout'
import type { WorldMapMark } from '../../src/maps/world-types'
import type { Studio } from './useMapStudio'
import { MapTextInput } from './MapTextInput'

export function GraticuleOverlay({ m, u }: { m: WorldMapMark; u: number }) {
  return graticuleLayout(m).map(({ i, g, grip, label, text, ends }) => {
    const lat = g.axis === 'lat'
    const knob = captionHandle(label, u, m)
    return (
      <g key={i} className="ms-guide-item">
        {!coordinateGrid(m) && (
          <g
            data-ms="graticule"
            data-key={i}
            transform={'translate(' + grip.x + ' ' + grip.y + ') scale(' + u + ') rotate(' + (lat ? 0 : 90) + ')'}
            style={{ cursor: lat ? 'ns-resize' : 'ew-resize' }}
          >
            <title>
              {t('{0} {1} 이동 · Shift 5° · Ctrl/⌘ 0.01°', degreeText(g), lat ? t('위선') : t('경선'))}
            </title>
            <rect x={-9} y={-9} width={18} height={18} fill="transparent" pointerEvents="all" />
            <path className="ms-ring" d="M-7 0H7 M-3 -3L0 -6L3 -3 M-3 3L0 6L3 3" style={{ strokeWidth: 1.5 }} />
          </g>
        )}
        {text && (
          <rect
            className="ms-label-hit"
            data-ms="graticuleLabel"
            data-key={i}
            x={label.x - label.w / 2}
            y={label.y - label.h / 2}
            width={label.w}
            height={label.h}
            transform={'rotate(' + label.angle + ' ' + label.x + ' ' + label.y + ')'}
            vectorEffect="non-scaling-stroke"
          >
            <title>{t('{0} · 드래그로 기호 이동 · 두 번 클릭해 이름 수정', text)}</title>
          </rect>
        )}
        {text && !coordinateGrid(m) && (
          <g
            data-ms="graticuleAngle"
            data-key={i}
            className="ms-guide-turn"
            transform={'translate(' + knob.x + ' ' + knob.y + ') scale(' + u + ')'}
          >
            <title>{t('{0} 회전 · Shift 15° · 두 번 클릭하면 수평', text)}</title>
            <circle r={10} fill="transparent" pointerEvents="all" />
            <path
              transform={'rotate(' + label.angle + ')'}
              d={'M' + -knob.sign * 16 + ' 0H' + -knob.sign * 6}
              stroke="#0d99ff"
              strokeWidth={1.1}
              pointerEvents="none"
            />
            <circle r={7} fill="white" stroke="#0d99ff" strokeWidth={1.25} />
            <path
              fill="none"
              d="M3 0a3 3 0 1 0-1.15 2.36M.5 0H3V-2.5"
              stroke="#0675cf"
              strokeWidth={1.25}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
        {ends.map((end) => (
          <g
            key={end.part}
            data-ms={end.part}
            data-key={i}
            transform={'translate(' + end.x + ' ' + end.y + ') scale(' + u + ')'}
            style={{ cursor: lat ? 'ew-resize' : 'ns-resize' }}
          >
            <title>
              {degreeText(g)} {end.i ? t('끝점') : t('시작점')} {end.degrees}° · Shift 5° · Ctrl/⌘ 0.01°
            </title>
            <circle pointerEvents="all" fill="transparent" r={9} />
            <circle r={4} fill="white" stroke="#0d99ff" strokeWidth={1.5} />
            <path
              transform={lat ? undefined : 'rotate(90)'}
              d="M-9 -2L-11 0L-9 2M9 -2L11 0L9 2"
              fill="none"
              stroke="#087ddb"
              strokeWidth={1.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}
      </g>
    )
  })
}
export function InlineGraticule({ s, m, i, z }: { s: Studio; m: WorldMapMark; i: number; z: number }) {
  const item = graticuleLayout(m).find((row) => row.i === i)
  if (!item) return null
  const { text, fs, label, g } = item
  return (
    <MapTextInput
      original={text}
      title={t('위경선 기호 편집')}
      x={label.x}
      y={label.y}
      z={z}
      size={fs}
      single
      limit={m.width}
      finishEdit={(value, accept) => {
        if (accept && value !== text) {
          const rows = gridGuides(m).slice()
          rows[i] = {
            ...rows[i],
            label: value === (coordinateGrid(m) ? gridDegree(g) : degreeText(g)) ? undefined : value,
          }
          s.change(setGridGuides(m, rows), s.ids)
        }
        s.edit('')
      }}
    />
  )
}
