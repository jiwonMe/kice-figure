import { t as tr } from '../../src/i18n/index'
import { useMemo } from 'react'
import { Plus, PlusCircle } from 'lucide-react'
import { node } from '../model'
import { useSeriesInk, type SeriesProps } from './useSeriesInk'
import type { RadarChartMark as Chart } from '../../src/charts/radar-types'
import { radarLayout, radarPath, type RadarSample } from '../../src/charts/radar-geometry'
import { nearestSpoke, radarValue, radarPart } from '../../src/charts/radar-edit'
import { addRadarSeries, fitRadar, readRadarTable, resizeSpokes, setRadarValue } from '../../src/charts/radar-data'

export function useRadarInk(props: SeriesProps<Chart>) {
  const { id, enabled, doc, focusPart, z, editPart } = props
  const current = id && enabled ? node(doc, id) : undefined
  const m = current?.type === 'radarChart' ? (current as Chart) : undefined
  const layout = useMemo(() => m && radarLayout(m), [m])
  const ref = focusPart && m ? radarPart(m, focusPart) : undefined
  return useSeriesInk<Chart, RadarSample>(props, {
    mark: m,
    title: tr('방사형 그래프'),
    series: ref?.kind === 'series' || ref?.kind === 'value' ? ref.j : undefined,
    hint: tr('첫 열에 축 이름을 위에서 시계 방향으로 3~24개 넣으세요. 첫 행에 계열 이름을 넣고, 연결하지 않을 값은 비워 둡니다.'),
    placeholder: tr('축\tA\tB\n주거\t35\t21\n녹지\t38\t60\n공업\t27\t19'),
    instruction: tr('축 위에 값 찍기'),
    label: (m, j) => m.series[j].name,
    category: (m, i) => m.spokes[i].text,
    read(m, j, x, y, e, locked) {
      if (!layout) return
      if (locked === undefined && Math.hypot(x / (m.aspect ?? 1), y) > m.radius + 12 / z) return
      const i = locked ?? nearestSpoke(m, { x, y })
      const old = layout.traces[j].samples[i]
      if (e.altKey) return old ? { preview: old, next: setRadarValue(m, j, i, null), erase: true } : undefined
      const value = radarValue(layout, i, { x, y }, e.shiftKey, e.ctrlKey || e.metaKey)
      const distance = layout.scale.position(value)
      const preview = { ...layout.spokes[i].at(distance), value, distance, i, j }
      return { preview, next: setRadarValue(m, j, i, value), erase: false }
    },
    guide(_, j, { preview: q, erase }) {
      if (!layout) return null
      const points = layout.traces[j].samples.slice()
      points[q.i] = erase ? undefined : q
      const t = layout.spokes[q.i].tip
      const d = radarPath(points)
      return (
        <>
          <path strokeDasharray={[4 / z, 3 / z].join(' ')} d={'M0 0L' + [t.x, t.y]} fill="none" />
          {d && <path d={d} fill={points.includes(undefined) ? 'none' : undefined} />}
          <circle cx={q.x} cy={q.y} r={5 / z} />
        </>
      )
    },
    tools(m, _, draw, leave) {
      return (
        <>
          <button
            data-ui-hint=""
            aria-label={tr('축 추가')}
            disabled={m.spokes.length >= 24}
            onClick={() => {
              leave()
              editPart('spoke:' + m.spokes.length, resizeSpokes(m, m.spokes.length + 1))
            }}
          >
            <Plus />
            <span>{tr('축')}</span>
          </button>
          <button
            data-ui-hint=""
            aria-label={tr('새 계열에 값 찍기')}
            disabled={m.series.length >= 64}
            onClick={() => draw(m.series.length, addRadarSeries(m))}
          >
            <PlusCircle />
            <span>{tr('계열')}</span>
          </button>
        </>
      )
    },
    fit: fitRadar,
    paste: readRadarTable,
  })
}
