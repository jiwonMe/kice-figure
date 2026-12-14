import { useMemo } from 'react'
import { ChartColumn, ChartLine, ChartScatter } from 'lucide-react'
import { useSeriesInk, type SeriesProps } from './useSeriesInk'
import { node } from '../model'
import type { ComboChartMark as Chart, ComboKind } from '../../src/charts/combo-types'
import { comboLayout, type ComboSample } from '../../src/charts/combo-geometry'
import {
  comboPart,
  moveComboValue,
  readComboTable,
  fitCombo,
  setComboValue,
  updateComboSeries,
} from '../../src/charts/combo-edit'

export function useComboInk(props: SeriesProps<Chart>) {
  const { id, enabled, doc, focusPart, z, editPart } = props
  const current = id && enabled ? node(doc, id) : undefined
  const m = current?.type === 'comboChart' ? (current as Chart) : undefined
  const layout = useMemo(() => (m ? comboLayout(m) : undefined), [m])

  const ref = focusPart && m ? comboPart(m, focusPart) : undefined
  return useSeriesInk<Chart, ComboSample>(props, {
    mark: m,
    title: '복합 그래프',
    series: ref?.kind === 'series' || ref?.kind === 'value' ? ref.j : undefined,
    hint: '첫 열에 월·연령 등 범주를 넣으세요. 첫 행에 계열 이름이 있으면 같은 이름의 축과 스타일이 유지됩니다. 빈칸은 결측으로 처리됩니다.',
    placeholder: '월\t기온\t강수량\n1\t-3\t28\n2\t1\t45',
    instruction: '높이를 클릭하거나 끌기',
    label: (m, j) => m.series[j].name + ' · ' + (m.series[j].axis === 'right' ? '오른쪽' : '왼쪽'),
    category: (m, i) => m.categories[i],
    read(m, j, x, y, e, locked) {
      if (!layout) return
      if (locked === undefined && (x < 0 || x > m.width || y > 0 || y < -m.height)) return
      const row = layout.traces[j]
      const i =
        locked ?? Math.max(0, Math.min(m.categories.length - 1, Math.round((x - layout.center(0)) / layout.step)))
      const prior = row.samples[i]
      if (e.altKey) return prior ? { preview: prior, next: setComboValue(m, j, i, null), erase: true } : undefined
      const seeded = prior ? m : setComboValue(m, j, i, m.stacked && row.s.kind === 'bar' ? 0 : row.scale.base)
      const l = prior ? layout : comboLayout(seeded)
      const q = l.traces[j].samples[i]!
      const next = moveComboValue(seeded, l, q, y, e.shiftKey, e.ctrlKey || e.metaKey)
      return { preview: comboLayout(next).traces[j].samples[i]!, next, erase: false }
    },
    guide(m, j, { preview: q }) {
      if (!layout) return null
      return (
        <>
          <path
            strokeDasharray={[4 / z, 3 / z].join(' ')}
            d={'M' + [q.side === 'left' ? 0 : m.width, q.y] + 'H' + q.x + 'V0'}
            fill="none"
          />
          {layout.traces[j].s.kind === 'bar' ? (
            <rect
              x={q.x - layout.bar / 2}
              width={layout.bar}
              y={Math.min(q.base, q.y)}
              height={Math.abs(q.y - q.base)}
            />
          ) : (
            <circle cx={q.x} cy={q.y} r={4 / z} />
          )}
        </>
      )
    },
    tools(m, j, _, leave) {
      const series = m.series[j]
      function switchKind(kind: ComboKind) {
        if (kind === series.kind) return
        editPart('series:' + j, updateComboSeries(m, j, { kind }))
        leave()
      }

      return (
        <>
          {' '}
          {(
            [
              ['bar', '막대', ChartColumn],
              ['line', '선', ChartLine],
              ['point', '점', ChartScatter],
            ] as const
          ).map(([kind, title, Icon]) => (
            <button
              key={kind}
              title={title + ' 계열로 전환'}
              aria-label={title + ' 계열로 전환'}
              aria-pressed={series.kind === kind}
              onClick={() => switchKind(kind)}
            >
              <Icon />
            </button>
          ))}
        </>
      )
    },
    fit: fitCombo,
    paste: readComboTable,
  })
}
