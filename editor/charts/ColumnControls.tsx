import { t as tr } from '../../src/i18n/index'
import { placeColumnKey } from '../../src/workspace/chart-panels'
import { orderColumnKey } from '../../src/charts/column-key'
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'
import { AxisBreakFields } from './AxisBreakFields'
import { Spreadsheet } from './Spreadsheet'
import { OffsetFields } from '../properties/OffsetFields'
import { PatternFields } from '../drawing/PatternFields'
import type { Path } from '../model'
import type { ColumnChartMark as Chart, ColumnStyle } from '../../src/charts/column-types'
import { displayShare, setPercent } from '../../src/charts/column-share'
import { columnLayout, columnInk, stackedColumns } from '../../src/charts/column-geometry'
import {
  columnSheet,
  columnPart,
  removeColumnPart,
  setColumnValue,
  addColumn,
  packColumns,
  fitColumnDomain,
  arrangeColumns,
  resizeColumnPlot,
  columnBreak,
  showColumnLegend,
} from '../../src/charts/column-edit'

export function ColumnControls(props: ScienceProps<Chart> & { page?: { width: number; height: number } }) {
  const { mark: m, base, update, selectPart, focusPart, dataTab } = props
  if (dataTab) return <Spreadsheet title={tr('막대 데이터')} sheet={columnSheet(m, base)} update={update} />
  const fields = controls(props),
    { num, set, text, choose, toggle, clear, change } = fields
  const l = columnLayout(m),
    { fs, sw, groups, horizontal, legend } = l
  const key = focusPart && columnPart(m, focusPart) ? focusPart : 'chart'
  const { kind, i, j } = columnPart(m, key)!
  const seriesName = (k: number) => m.series[k].label?.text || m.series[k].id
  const groupName = (k: number) => m.groups[k].label?.text || tr('범주 {0}', (k + 1))
  const options: [string, string][] = [
    ['chart', tr('그래프 전체')],
    ['axes', tr('축과 눈금')],
  ]
  if (kind === 'paint') options.push(['paint', tr('막대 그리기')])
  if (m.legend) options.push(['legend', tr('범례')])
  if (m.cut) options.push(['cut', tr('축 생략선')])
  if (m.title) options.push(['title', tr('그래프 제목')])
  if (m.valueTitle) options.push(['valueTitle', tr('수치축 제목')])
  if (m.groupTitle) options.push(['groupTitle', tr('범주축 제목')])
  m.series.forEach((_, k) => options.push(['series:' + k, tr('계열 · {0}', seriesName(k))]))
  groups.forEach(({ i, bars }) => {
    options.push(['group:' + i, tr('범주 · {0}', groupName(i))])
    for (const b of bars) options.push(['cell:' + i + ':' + b.j, groupName(i) + ' · ' + seriesName(b.j)])
  })
  m.ticks?.forEach((t, k) => options.push(['tick:' + k, tr('눈금 · {0}', (t.label?.text || t.at))]))
  const stacked = stackedColumns(m)
  const percent = m.mode === 'percent'
  const allowPercent = !m.groups.some((g) => g.values.some((c) => c.value < 0))
  const layoutOptions: [string, string][] = [
    ['grouped', tr('나란히')],
    ['stacked', tr('누적')],
  ]
  if (allowPercent) layoutOptions.push(['percent', tr('100% 누적')])
  const placeLabel = (i: number, j: number, side: number) => {
    const bar = groups[i].bars[j]
    const cell = bar.cell
    const label = { ...(cell.label ?? { text: seriesName(j) }) }
    delete label.dx
    delete label.dy
    const next = { ...cell, label }
    if (side) {
      label.leader = true
      label.leaderPath = horizontal ? 'yFirst' : 'xFirst'
      next.labelSide = side < 0 ? 'before' : 'after'
    } else {
      delete label.leader
      delete label.leaderPath
      delete next.labelSide
    }
    set(['groups', i, 'values', j], next)
  }
  const drop = (
    <div className="science-row">
      <button
        className="danger"
        onClick={() => selectPart('chart', removeColumnPart(m, key))}
        disabled={(kind === 'group' && groups.length === 1) || (kind === 'series' && m.series.length === 1)}
      >
        <Trash2 />
        {kind === 'cell' ? tr('값 지우기') : tr('{0} 삭제', options.find(([v]) => v === key)?.[1])}
      </button>
    </div>
  )
  const v = (i: number, j: number) => (
    <Numeric
      key={i + '-' + j}
      name={kind === 'cell' ? (percent ? tr('원자료 값') : tr('막대 값')) : seriesName(j)}
      value={m.groups[i].values[j].value}
      bounds={[percent ? 0 : -1e12, 1e12, 0.1]}
      change={(n, k) => update([[base, setColumnValue(m, i, j, n)]], k)}
    />
  )
  const style = (path: Path, s: ColumnStyle, k: number, inherit?: ColumnStyle) => (
    <>
      {text([...path, 'fill'], tr('막대 채우기'), inherit?.fill ?? columnInk[k % columnInk.length])}
      {text([...path, 'stroke'], tr('막대 테두리'), inherit?.stroke ?? 'black')}
      {num([...path, 'strokeWidth'], tr('테두리 굵기'), inherit?.strokeWidth ?? sw, 0, 30, 0.05)}
      {inherit?.pattern && !s.pattern && <p className="science-help">{tr('계열의 무늬를 사용합니다.')}</p>}
      <PatternFields
        fields={fields}
        path={[...path, 'pattern']}
        value={s.pattern}
        radius={Math.hypot(l.barWidth, l.range) / 2}
      />
    </>
  )
  const titles = (name: 'title' | 'valueTitle' | 'groupTitle') => (
    <OffsetFields
      fields={fields}
      p={[name]}
      label={name === 'title' ? tr('그래프 제목') : name === 'valueTitle' ? tr('수치축 제목') : tr('범주축 제목')}
      fs={fs}
      dx={l[name].offset.x}
      dy={l[name].offset.y}
      value={m[name]}
    />
  )
  const ticks = m.ticks ?? l.ticks.map((t) => t.t)
  const limit = m.series.length * m.groups.length
  const addRow = limit + m.series.length <= 4096,
    addSeries = limit + m.groups.length <= 4096
  const pieces = (
    <Section name={tr('막대그래프')}>
      <Pick value={key} label={tr('편집할 부분')} change={(k) => selectPart(k)} options={options} />
      <div className="science-row">
        <button onClick={() => selectPart('chart')} aria-pressed={kind === 'chart'}>
          {tr('전체')}
        </button>
        <button onClick={() => selectPart('axes')} aria-pressed={kind === 'axes'}>
          {tr('축·눈금')}
        </button>
        <button
          aria-pressed={kind === 'legend'}
          onClick={() => selectPart('legend', m.legend ? undefined : showColumnLegend(m))}
        >
          {!m.legend && <Plus />}{tr('범례')}
        </button>
        <button
          aria-pressed={kind === 'cut'}
          onClick={() => selectPart('cut', m.cut ? undefined : { ...m, cut: columnBreak(m) })}
        >
          {!m.cut && <Plus />}{tr('축 생략')}
        </button>
      </div>
    </Section>
  )
  function editor() {
    switch (kind) {
      case 'cell': {
        const bar = l.groups[i].bars[j],
          { cell, label, series } = bar
        const path = ['groups', i, 'values', j]
        return (
          <Section name={groupName(i) + ' · ' + seriesName(j)}>
            {v(i, j)}
            {percent && m.series.length > 1 && (
              <>
                <Numeric
                  name={tr('구성비 (%)')}
                  value={Number((bar.end - bar.start).toFixed(3))}
                  bounds={[0, 100, 0.1]}
                  change={(n, k) => update([[base, setPercent(m, i, j, n)]], k)}
                />
                <p className="science-help">
                  {tr('합계 {0} 중 {1}입니다. 구성비를 입력하면 나머지 구간이 비례해서 바뀝니다.', Number(m.groups[i].values.reduce((s, c) => s + c.value, 0).toPrecision(8)), displayShare(bar.end - bar.start))}
                </p>
              </>
            )}
            {!cell.label && toggle([...path, 'showValue'], tr('이 값 표시'), !!m.showValues)}
            <OffsetFields
              fields={fields}
              p={[...path, 'label']}
              label={tr('값 대신 쓸 글자')}
              leader
              value={cell.label}
              fs={label.size}
              dx={label.offset.x}
              dy={label.offset.y}
            />
            <div className="science-row" role="group" aria-label={tr('막대 이름 위치')}>
              <button onClick={() => placeLabel(i, j, -1)}>{horizontal ? tr('위로 빼기') : tr('왼쪽으로 빼기')}</button>
              <button onClick={() => placeLabel(i, j, 1)}>{horizontal ? tr('아래로 빼기') : tr('오른쪽으로 빼기')}</button>
              {cell.label && <button onClick={() => placeLabel(i, j, 0)}>{tr('기본 위치')}</button>}
            </div>
            {style(path, cell, j, series)}
            <div className="science-row">
              <button onClick={() => selectPart('series:' + j)}>{tr('계열 서식')}</button>
              <button onClick={() => selectPart('group:' + i)}>{tr('범주 편집')}</button>
              <button
                onClick={() => {
                  const q = { ...cell }
                  delete q.fill
                  delete q.stroke
                  delete q.strokeWidth
                  delete q.pattern
                  set(path, q)
                }}
              >
                {tr('계열 서식 복원')}
              </button>
            </div>
            {drop}
          </Section>
        )
      }
      case 'group': {
        const { group, dx, dy } = groups[i]
        return (
          <Section name={tr('범주')}>
            <OffsetFields
              fields={fields}
              p={['groups', i, 'label']}
              value={group.label}
              label={tr('범주 이름')}
              fs={fs}
              dx={dx}
              dy={dy}
            />
            {num(['groups', i, 'at'], tr('축 위치'), (i + 0.5) / groups.length, 0, 1, 0.005)}
            {group.values.map((_, k) => v(i, k))}
            {drop}
          </Section>
        )
      }
      case 'series': {
        const s = m.series[i]
        return (
          <Section name={tr('계열 서식')}>
            <OffsetFields fields={fields} p={['series', i, 'label']} value={s.label} label={tr('계열 이름')} fs={fs} />
            {style(['series', i], s, i)}
            <p className="science-help">{tr('이 계열의 막대와 범례에 적용합니다. 개별 막대 서식은 유지됩니다.')}</p>
            {drop}
          </Section>
        )
      }
      case 'axes':
      case 'title':
      case 'valueTitle':
      case 'groupTitle':
        return (
          <>
            <Section name={tr('수치축')}>
              {percent ? (
                <p className="science-help">{tr('100% 누적 막대는 모든 행에 0~100% 공통 축을 씁니다.')}</p>
              ) : (
                <>
                  {num(['min'], tr('최솟값'), 0, -1e12, l.max, 0.1)}
                  {num(['max'], tr('최댓값'), 0, l.min, 1e12, 0.1)}
                  {num(['baseline'], tr('기준값'), l.base, l.min, l.max, 0.1)}
                  <div className="science-row">
                    <button onClick={() => change(fitColumnDomain(m, true))}>{tr('값 범위에 맞추기')}</button>
                    {m.baseline != null && <button onClick={() => clear(['baseline'])}>{tr('기준값 자동')}</button>}
                  </div>
                </>
              )}
              {choose(['frame'], tr('축 모양'), {
                axes: tr('축'),
                value: tr('수치축만'),
                box: tr('사각 테두리'),
                open: m.horizontal ? tr('오른쪽 열기') : tr('위쪽 열기'),
                none: tr('축 없음'),
              })}
              {(!m.frame || m.frame === 'axes' || m.frame === 'value') && (
                <>
                  {toggle(['arrow'], tr('끝 화살표'), true)}
                  {m.arrow !== false && num(['headSize'], tr('화살촉 길이'), fs * 0.6, 0.1, 100)}
                </>
              )}
              {titles('title')}
              {titles('valueTitle')}
              {titles('groupTitle')}
            </Section>
            <Section name={tr('눈금')}>
              {toggle(['grid'], tr('격자선'))}
              {m.grid && (
                <>
                  <Pick
                    label={tr('격자 모양')}
                    value={m.gridDash?.length ? 'dash' : 'solid'}
                    options={[
                      ['solid', tr('실선')],
                      ['dash', tr('점선')],
                    ]}
                    change={(v) =>
                      change({
                        ...m,
                        gridDash: v === 'dash' ? [4 * sw, 2.5 * sw] : [],
                        gridStroke: m.gridStroke ?? (v === 'dash' ? '#555555' : '#cdcdcd'),
                      })
                    }
                  />
                  {text(['gridStroke'], tr('격자 색'), '#cdcdcd')}
                  {num(['gridWidth'], tr('격자 두께'), sw * 0.7, 0, 10, 0.05)}
                </>
              )}
              {num(['tickLength'], tr('눈금 길이'), fs * 0.35, 0, 100)}
              {groups.length > 1 && (
                <>
                  <Pick
                    label={tr('범주 구분선')}
                    value={m.categoryTickLength ? 'on' : 'off'}
                    options={[
                      ['off', tr('없음')],
                      ['on', tr('막대 사이')],
                    ]}
                    change={(v) =>
                      v === 'on'
                        ? set(['categoryTickLength'], Math.min(l.range, fs * 0.35))
                        : clear(['categoryTickLength'])
                    }
                  />
                  {!!m.categoryTickLength &&
                    num(['categoryTickLength'], tr('구분선 길이'), fs * 0.35, 0, l.range, 0.5)}
                </>
              )}
              {!m.ticks ? (
                <>
                  {num(['divisions'], tr('구간 수'), 4, 0, 100, 1)}
                  <div className="science-row">
                    <button onClick={() => set(['ticks'], ticks)}>{tr('눈금 개별 편집')}</button>
                  </div>
                  <p className="science-help">{tr('구간 수를 0으로 설정하면 눈금과 숫자를 숨깁니다.')}</p>
                </>
              ) : (
                <>
                  <div className="science-row">
                    {ticks.map((t, k) => (
                      <button key={k} onClick={() => selectPart('tick:' + k)}>
                        {t.label?.text || t.at}
                      </button>
                    ))}
                  </div>
                  <div className="science-row">
                    <button
                      onClick={() => {
                        const at = (l.min + l.max) / 2
                        selectPart('tick:' + ticks.length, {
                          ...m,
                          ticks: [...ticks, { at, label: { text: String(at) } }],
                        })
                      }}
                    >
                      <Plus />
                      {tr('눈금')}
                    </button>
                    <button onClick={() => clear(['ticks'])}>{tr('자동 눈금으로 복원')}</button>
                  </div>
                </>
              )}
            </Section>
          </>
        )
      case 'tick': {
        const q = ['ticks', i],
          t = ticks[i],
          g = l.ticks.find((s) => s.i === i)
        return (
          <Section name={tr('눈금 편집')}>
            {num([...q, 'at'], tr('눈금 값'), 0, l.min, l.max, 0.1)}
            <OffsetFields
              fields={fields}
              p={[...q, 'label']}
              label={tr('표시할 글자')}
              fs={fs}
              value={t.label}
              dx={g?.dx}
              dy={g?.dy}
            />
            {num([...q, 'length'], tr('눈금 길이'), g?.length ?? 0, 0, 100)}
            {choose([...q, 'side'], tr('방향'), { positive: tr('안쪽'), negative: tr('바깥쪽'), both: tr('양쪽') })}
            {drop}
          </Section>
        )
      }
      case 'legend':
        return (
          legend && (
            <Section name={tr('범례')}>
              <div className="science-row">
                <button onClick={() => change(placeColumnKey(m, 'bottom', props.page))}>{tr('아래에 맞춤')}</button>
                <button onClick={() => change(placeColumnKey(m, 'right', props.page))}>{tr('오른쪽에 맞춤')}</button>
              </div>
              <p className="science-help">
                {tr('표본을 다른 항목으로 끌면 범례 순서만 바뀝니다. Alt를 누르고 끌면 범례 전체가 이동합니다.')}
              </p>
              {num(['legend', 'columns'], tr('열 수'), legend.columns, 1, Math.min(64, m.series.length), 1)}
              {legend.columns > 1 && num(['legend', 'columnGap'], tr('열 간격'), legend.gutter, 0, 200)}
              {num(['legend', 'width'], tr('범례 너비'), legend.width, legend.minimum, 5000)}
              {m.legend?.width != null && (
                <div className="science-row">
                  <button onClick={() => clear(['legend', 'width'])}>{tr('너비 자동 맞춤')}</button>
                </div>
              )}
              {num(['legend', 'x'], tr('위치 X'), 0, -5000, 5000)}
              {num(['legend', 'y'], tr('위치 Y'), 0, -5000, 5000)}
              {num(['legend', 'swatchWidth'], tr('표본 너비'), legend.w, 0.1, 200)}
              {num(['legend', 'swatchHeight'], tr('표본 높이'), legend.h, 0.1, 200)}
              {num(['legend', 'rowHeight'], tr('행 높이'), legend.space, 0.1, 200)}
              {num(['legend', 'padding'], tr('세로 여백'), legend.pad, 0, 200)}
              {num(['legend', 'paddingX'], tr('가로 여백'), legend.padX, 0, 200)}
              {num(['legend', 'gap'], tr('글자 간격'), fs * 0.36, 0, 200)}
              {toggle(['legend', 'frame'], tr('테두리 표시'), true)}
              {m.legend?.frame !== false && (
                <>
                  {num(['legend', 'corner'], tr('모서리 반경'), 0, 0, 100)}
                  {num(['legend', 'strokeWidth'], tr('선 굵기'), sw * 0.82, 0, 30)}
                </>
              )}
              {toggle(['legend', 'reverse'], tr('역순'))}
              {legend.entries.map(({ s, j, style }, i) => {
                const move = (d: number) => {
                  const order = orderColumnKey(legend, i, i + d)
                  if (order) set(['legend'], { ...m.legend, reverse: false, order })
                }
                return (
                  <div className="science-row column-key-row" key={s.id}>
                    <button onClick={() => selectPart('series:' + j)} data-ui-hint="" aria-description={seriesName(j)}>
                      <span style={{ background: style.fill }} />
                      {seriesName(j)}
                    </button>
                    <button
                      disabled={!i}
                      aria-label={tr('{0} 범례 앞쪽으로', seriesName(j))}
                      data-ui-hint="" aria-description={tr('앞쪽으로')}
                      onClick={() => move(-1)}
                    >
                      <ArrowLeft />
                    </button>
                    <button
                      disabled={i === legend.entries.length - 1}
                      aria-label={tr('{0} 범례 뒤쪽으로', seriesName(j))}
                      data-ui-hint="" aria-description={tr('뒤쪽으로')}
                      onClick={() => move(1)}
                    >
                      <ArrowRight />
                    </button>
                  </div>
                )
              })}
              {m.legend?.order && (
                <div className="science-row">
                  <button
                    onClick={() => {
                      const { order, reverse, ...rest } = m.legend!
                      set(['legend'], rest)
                    }}
                  >
                    {tr('계열 순서로 되돌리기')}
                  </button>
                </div>
              )}
              {drop}
            </Section>
          )
        )
      case 'cut':
        return (
          m.cut && (
            <Section name={tr('수치축 생략')}>
              {num(['cut', 'low'], tr('생략 시작'), 0, l.min, m.cut.high)}
              {num(['cut', 'high'], tr('생략 끝'), 0, m.cut.low, l.max)}
              {choose(['cut', 'span'], tr('범위'), { plot: tr('그래프 전체'), bars: tr('막대와 축') })}
              <AxisBreakFields num={num} fs={fs} sw={sw} />
              {drop}
            </Section>
          )
        )
      default:
        return (
          <>
            <Section name={tr('막대 배치')}>
              <Pick
                label={tr('배치')}
                value={m.mode ?? 'grouped'}
                options={layoutOptions}
                change={(v) => change(arrangeColumns(m, v as NonNullable<Chart['mode']>))}
              />
              {!allowPercent && (
                <p className="science-help">{tr('음수가 있는 데이터는 100% 누적을 사용할 수 없습니다.')}</p>
              )}
              {percent && (
                <p className="science-help">
                  {tr('표에는 원자료를 입력하세요. 구간 경계를 끌면 행 합계를 유지하며 양옆 값을 조절합니다. Shift로 눈금에 맞추고 Ctrl로 미세 조절하세요.')}
                </p>
              )}
              <Toggle
                label={tr('가로 방향')}
                checked={horizontal}
                onChange={(h) => change(arrangeColumns(m, m.mode ?? 'grouped', h))}
              />
              <div className="science-row">
                <button
                  disabled={!addRow}
                  onClick={() => selectPart('group:' + groups.length, addColumn(m, 'group'))}
                >
                  <Plus />
                  {tr('범주 추가')}
                </button>
                <button
                  disabled={!addSeries}
                  onClick={() => selectPart('series:' + m.series.length, addColumn(m, 'series'))}
                >
                  <Plus />
                  {tr('계열 추가')}
                </button>
              </div>
              <div className="science-row">
                {m.series.map((s, k) => (
                  <button key={s.id} onClick={() => selectPart('series:' + k)}>
                    {seriesName(k)}
                  </button>
                ))}
              </div>
              {num(['barWidth'], tr('막대 너비'), l.barWidth, 0.1, 2000)}
              {!stacked && m.series.length > 1 && num(['gap'], tr('계열 간격'), l.gap, 0, 500)}
              <div className="science-row">
                <button onClick={() => change(packColumns(m))}>{tr('너비와 간격 자동 맞춤')}</button>
              </div>
              {toggle(['showValues'], tr('막대에 값 표시'))}
              {m.showValues && num(['valueSize'], tr('숫자 크기'), fs, 1, 150)}
              <p className="science-help">
                {tr('막대 끝을 끌어 값을 바꾸고 더블클릭으로 글자와 숫자를 수정하세요. 데이터 탭에서 표 전체를 편집할 수 있습니다.')}
              </p>
            </Section>
            <Section name={tr('그래프 크기')}>
              <Numeric
                name={tr('너비')}
                value={m.width}
                bounds={[16, 8000, 1]}
                change={(w, k) => update([[base, resizeColumnPlot(m, w, m.height)]], k)}
              />
              <Numeric
                name={tr('높이')}
                value={m.height}
                bounds={[16, 8000, 1]}
                change={(h, k) => update([[base, resizeColumnPlot(m, m.width, h)]], k)}
              />
              {num(['fontSize'], tr('글자 크기'), 18, 1, 150)}
              {num(['strokeWidth'], tr('선 굵기'), 1, 0.01, 50, 0.05)}
            </Section>
          </>
        )
    }
  }
  return (
    <>
      {pieces}
      {editor()}
    </>
  )
}
