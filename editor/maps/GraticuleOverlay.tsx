import { coordinateGrid, gridGuides, setGridGuides } from '../../src/maps/coordinate-grid'
import { gridDegree } from '../../src/maps/coordinate-lines'
import { graticuleLayout, degreeText } from '../../src/maps/graticule-layout'
import type { WorldMapMark } from '../../src/maps/world-types'
import type { Studio } from './useMapStudio'
import { MapTextInput } from './MapTextInput'

export function GraticuleOverlay({ m, u }: { m: WorldMapMark; u: number }) {
  return graticuleLayout(m).map(({ i, g, grip, label, text }) => {
    const lat = g.axis === 'lat'
    return (
      <g key={i}>
        {!coordinateGrid(m) && (
          <g
            data-ms="graticule"
            data-key={i}
            transform={'translate(' + grip.x + ' ' + grip.y + ') scale(' + u + ') rotate(' + (lat ? 0 : 90) + ')'}
            style={{ cursor: lat ? 'ns-resize' : 'ew-resize' }}
          >
            <title>
              {degreeText(g)} {lat ? '위선' : '경선'} 이동 · Shift 5° · Ctrl/⌘ 0.01°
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
            vectorEffect="non-scaling-stroke"
          >
            <title>{text} · 드래그로 기호 이동 · 두 번 클릭해 이름 수정</title>
          </rect>
        )}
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
      title="위경선 기호 편집"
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
