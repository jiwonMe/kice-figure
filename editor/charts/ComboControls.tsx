import { Plus, Trash2, Scaling, Waves } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { PatternFields } from '../drawing/PatternFields'
import { comboBreak, keepComboBreak } from '../../src/charts/combo-break'
import { CategoryFields } from './CategoryFields'
import { AxisBreakFields } from './AxisBreakFields'
import { SeriesLegendFields } from './SeriesLegendFields'
import { Spreadsheet } from './Spreadsheet'
import type { ComboChartMark as Chart, ComboKind, ComboSide, ComboSeries } from '../../src/charts/combo-types'
import {
  updateComboSeries,
  centerCombo,
  comboSheet,
  comboPart,
  addComboSeries,
  fitCombo,
  setComboValue,
  removeComboPart,
  resizeCombo,
} from '../../src/charts/combo-edit'
import { nameComboSample } from '../../src/charts/combo-selection'
import { comboLayout } from '../../src/charts/combo-geometry'
import type { Path } from '../model'

export const seriesKinds: Record<ComboKind, string> = { bar: '막대', line: '선', point: '점' }
export const axisNames: Record<ComboSide, string> = { left: '왼쪽 축', right: '오른쪽 축' }

function lineStyle(dash: ComboSeries['dash']) {
  if (!dash?.length) return 'solid'
  if (dash.length === 6) return 'doubleChain'
  if (dash.length >= 4) return 'chain'
  return dash[0] <= dash[1] ? 'dots' : 'dash'
}

export function ComboControls(props: ScienceProps<Chart>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  const sheet = comboSheet(m, base)
  if (dataTab)
    return (
      <>
        <Spreadsheet title="복합 그래프 데이터" sheet={sheet} update={update} />
        <p className="science-help">
          첫 열은 범주입니다. 빈 값은 표시하지 않습니다. 표 전체를 바꾸려면 위 도구에서 표 붙여넣기를 선택하세요.
        </p>
      </>
    )
  const fields = controls(props),
    { num, text, toggle, choose, optional, set, clear, change } = fields
  const l = comboLayout(m),
    { fs, sw, axes } = l
  const key = focusPart && comboPart(m, focusPart) ? focusPart : 'chart'
  const { kind, j, i } = comboPart(m, key)!
  const s = m.series[j]
  const label = (i: number) => m.categories[i]?.replaceAll('\n', '') || String(i + 1)
  const options: [string, string][] = [
    ['chart', '그래프 전체'],
    ['left', '왼쪽 축'],
    ['categories', '가로축·묶음'],
  ]
  if (m.right) options.push(['right', '오른쪽 축'])
  if (m.cut) options.push(['cut', '축 생략선'])
  if (m.legend) options.push(['legend', '범례'])
  m.series.forEach((s, index) =>
    options.push(['series:' + index, index + 1 + ' · ' + s.name + ' (' + axisNames[s.axis ?? 'left'] + ')']),
  )
  if (kind === 'value') options.push([key, label(i) + ' · ' + s.name])
  if (kind === 'group') options.push([key, label(i)])
  function remove(name: string, disabled = false) {
    return (
      <div className="science-row">
        <button onClick={() => selectPart('chart')}>전체 보기</button>
        <button
          className="remove"
          disabled={disabled}
          onClick={() => selectPart('chart', removeComboPart(m, key))}
        >
          <Trash2 />
          {name} 삭제
        </button>
      </div>
    )
  }
  function add(kind: ComboKind) {
    const side = kind === 'bar' ? m.series.find((q) => q.kind === 'bar')?.axis : undefined
    selectPart('series:' + m.series.length, addComboSeries(m, kind, side))
  }
  function editSeries(patch: Partial<ComboSeries>) {
    change(updateComboSeries(m, j, patch))
  }
  const axisFields = (side: ComboSide) => {
    const axis = m[side]!,
      scale = axes[side]!
    return (
      <>
        <p className="science-help">
          {m.series
            .filter((s) => (s.axis ?? 'left') === side)
            .map((s) => s.name)
            .join(' · ') || '연결된 계열 없음'}
        </p>
        {m.zeroLine === 'center' && !m.cut ? (
          <Numeric
            name="양쪽 범위 ±"
            bounds={[0.0001, 1e9, 0.1]}
            value={scale.max}
            change={(max) => change(fitCombo({ ...m, [side]: { ...axis, min: -max, max } }))}
          />
        ) : (
          <>
            {num([side, 'min'], '최솟값', 0, -1e9, scale.max - 0.0001)}
            {num([side, 'max'], '최댓값', 100, scale.min + 0.0001, 1e9)}
          </>
        )}
        {num([side, 'step'], '눈금 간격', scale.step, 0.00001, 1e9)}
        {num([side, 'subdivisions'], '눈금 사이 분할', 1, 1, 64, 1)}
        {(axis.subdivisions ?? 1) > 1 &&
          num([side, 'labelOffset'], '첫 숫자까지 칸 수', 0, 0, (axis.subdivisions ?? 1) - 1, 1)}
        {axis.labels && (
          <div className="science-row">
            <button onClick={() => clear([side, 'labels'])}>직접 쓴 눈금 초기화</button>
          </div>
        )}
        {num([side, 'tickLength'], '눈금 길이', fs * 0.34, 0, 200)}
        {num([side, 'labelGap'], '글자 간격', fs * 0.18, -100, 200)}
        {num([side, 'minLabelInset'], '최솟값 글자 올리기', 0, -100, 200)}
        {toggle([side, 'hideZero'], '0 표기 숨기기')}
        {toggle([side, 'hidden'], '이 축 숨기기')}
        <OffsetFields fields={fields} p={[side, 'title']} label="축 제목" value={axis.title} fs={fs} />
        {side === 'right' && !m.series.some((s) => s.axis === 'right') && (
          <div className="science-row">
            <button
              className="remove"
              onClick={() => {
                const next = { ...m }
                delete next.right
                if (next.grid === 'right') delete next.grid
                if (next.zeroLine === 'right') delete next.zeroLine
                selectPart('chart', keepComboBreak(next))
              }}
            >
              <Trash2 />
              오른쪽 축 삭제
            </button>
          </div>
        )}
      </>
    )
  }
  function seriesFields() {
    const p: Path = ['series', j],
      { style } = l.traces[j]
    const alignments: [string, string][] = m.series.flatMap((row, k) =>
      row.kind === 'bar' ? [[String(k), row.name]] : [],
    )
    return (
      <>
        {text([...p, 'name'], '계열 이름')}
        <Pick
          label="표현"
          options={Object.entries(seriesKinds)}
          value={s.kind}
          change={(v) => editSeries({ kind: v as ComboKind })}
        />
        <Pick
          label="기준 축"
          options={Object.entries(axisNames)}
          value={s.axis ?? 'left'}
          change={(v) => editSeries({ axis: v as ComboSide })}
        />
        {s.kind !== 'bar' && alignments.length > 0 && (
          <Pick
            label="가로 위치"
            value={s.alignBar === undefined ? 'center' : String(s.alignBar)}
            options={[['center', '범주 가운데'], ...alignments]}
            change={(v) => (v === 'center' ? clear([...p, 'alignBar']) : editSeries({ alignBar: Number(v) }))}
          />
        )}
        {s.kind === 'line' && (
          <>
            {choose([...p, 'interpolation'], '연결', { linear: '직선', smooth: '곡선', step: '계단' })}
            <Pick
              label="선 종류"
              value={lineStyle(s.dash)}
              options={[
                ['solid', '실선'],
                ['dash', '파선'],
                ['dots', '점선'],
                ['chain', '일점쇄선'],
                ['doubleChain', '이점쇄선'],
              ]}
              change={(v) => {
                if (v === 'solid') return clear([...p, 'dash'])
                const w = Math.max(0.5, style.strokeWidth)
                const ratio = {
                  doubleChain: [7, 2, 1, 2, 1, 2],
                  chain: [7, 2, 1, 2],
                  dots: [1, 1.2],
                }[v] ?? [4, 2]
                set(
                  [...p, 'dash'],
                  ratio.map((n) => Number((n * w).toFixed(2))),
                )
              }}
            />
            {!!s.dash?.length && (
              <>
                {num([...p, 'dash', 0], '선 길이', 4, 0.05, 300, 0.1)}
                {s.dash.length > 1 && num([...p, 'dash', 1], '빈 간격', 2, 0.05, 300, 0.1)}
                {s.dash.length > 2 && num([...p, 'dash', 2], '짧은 선 길이', 1, 0.05, 300, 0.1)}
                {s.dash.length > 3 && num([...p, 'dash', 3], '다음 간격', 2, 0.05, 300, 0.1)}
                {s.dash.length === 6 && num([...p, 'dash', 4], '두 번째 짧은 선 길이', 1, 0.05, 300, 0.1)}
                {s.dash.length === 6 && num([...p, 'dash', 5], '마지막 간격', 2, 0.05, 300, 0.1)}
              </>
            )}
          </>
        )}
        {s.kind !== 'bar' && (
          <>
            {choose([...p, 'marker'], '점 모양', {
              circle: '원',
              square: '네모',
              diamond: '마름모',
              triangle: '삼각형',
            })}
            {num([...p, 'radius'], '점 반지름', style.radius, 0, 100)}
          </>
        )}
        {text([...p, 'fill'], s.kind === 'bar' ? '막대 색' : '점 색', style.fill)}
        {text([...p, 'stroke'], '선 색', style.stroke)}
        {num([...p, 'strokeWidth'], '선 두께', s.kind === 'point' ? 0 : style.strokeWidth, 0, 20, 0.05)}
        {s.kind === 'bar' && (
          <PatternFields
            fields={fields}
            path={[...p, 'pattern']}
            value={s.pattern}
            radius={Math.hypot(l.bar, m.height) / 2}
          />
        )}
        {toggle([...p, 'showValues'], '값 표시')}
        {m.legend && toggle([...p, 'hideLegend'], '범례에서 제외')}
        <OffsetFields
          label="계열 이름표"
          p={[...p, 'label']}
          fields={fields}
          value={s.label}
          fs={fs}
          dx={fs * 1.4}
          dy={0}
          leader
        />
        {s.label && (
          <>
            <Pick
              label="가리킬 값"
              value={s.labelAt === undefined ? 'last' : String(s.labelAt)}
              options={[
                ['last', '마지막 관측값'],
                ...(s.labelAt !== undefined && !Number.isInteger(s.labelAt)
                  ? [
                      [
                        String(s.labelAt),
                        '선 위 · ' + label(Math.floor(s.labelAt)) + ' ~ ' + label(Math.ceil(s.labelAt)),
                      ] as [string, string],
                    ]
                  : []),
                ...s.values.flatMap((v, i): [string, string][] =>
                  v === null ? [] : [[String(i), label(i) + ' · ' + v]],
                ),
              ]}
              change={(v) => (v === 'last' ? clear([...p, 'labelAt']) : editSeries({ labelAt: Number(v) }))}
            />
            <p className="science-help">
              이름표를 끌어 글자를 옮기고 연결 고리를 좌우로 끌어 가리킬 곳을 바꾸세요. Shift로 관측값에 맞춥니다.
            </p>
          </>
        )}
        {remove('계열', m.series.length === 1)}
      </>
    )
  }
  function layout() {
    return (
      <>
        <p className="science-help">
          막대 끝이나 점을 위아래로 끌어 값을 바꿉니다. Shift는 눈금에, Ctrl/⌘는 포인터에 맞춥니다.
        </p>
        <div className="science-row">
          <button onClick={() => selectPart('left')}>왼쪽 축</button>
          <button
            onClick={() =>
              m.right
                ? selectPart('right')
                : selectPart('right', keepComboBreak({ ...m, right: { max: 100, step: 20 } }))
            }
          >
            {m.right ? '오른쪽 축' : '+ 오른쪽 축'}
          </button>
          <button data-ui-hint="" aria-description="축을 자료 범위에 맞춤" onClick={() => change(fitCombo(m, true))}>
            <Scaling />
            맞춤
          </button>
        </div>
        <div className="science-row">
          <button onClick={() => selectPart('categories')}>가로축·묶음</button>
          <button
            onClick={() =>
              selectPart(
                'cut',
                m.cut
                  ? undefined
                  : { ...m, ...(m.zeroLine === 'center' && { zeroLine: 'left' as const }), cut: comboBreak(m) },
              )
            }
            data-ui-hint="" aria-description="자료가 없는 구간을 찾아 축을 줄입니다"
          >
            <Waves />
            {m.cut ? '생략선 설정' : '축 생략'}
          </button>
        </div>
        {m.series.map((s, j) => (
          <div className="science-row" key={j}>
            <button onClick={() => selectPart('series:' + j)}>
              {s.name} · {seriesKinds[s.kind]} · {axisNames[s.axis ?? 'left']}
            </button>
          </div>
        ))}
        <Numeric
          name="그림 너비"
          value={m.width}
          bounds={[10, 8000, 0.1]}
          change={(v) => change(resizeCombo(m, v, m.height))}
        />
        <Numeric
          name="그림 높이"
          value={m.height}
          bounds={[10, 8000, 0.1]}
          change={(v) => change(resizeCombo(m, m.width, v))}
        />
        {m.series.some((s) => s.kind === 'bar') && (
          <>
            <Toggle
              label="막대 누적"
              checked={!!m.stacked}
              onChange={(stacked) => change(fitCombo({ ...m, stacked }))}
            />
            {num(['barWidth'], '막대 너비', l.bar, 0.01, 1000)}
            {num(['barGap'], '막대 사이', l.gap, 0, 500)}
          </>
        )}
        {num(['inset'], '양끝 여백 (칸)', 0.5, 0, 5, 0.05)}
        {choose(['frame'], '테두리', { box: '상자', open: '위쪽 열기', axes: '축만' })}
        <Pick
          label="0 기준선"
          value={m.zeroLine ?? 'off'}
          options={[
            ['off', '없음'],
            ['left', '왼쪽 축'],
            ...(m.right ? [['right', '오른쪽 축'] as [string, string]] : []),
            ['center', m.cut ? '생략 해제 후 가운데 정렬' : m.right ? '두 축 가운데 맞춤' : '가운데 맞춤'],
          ]}
          change={(v) =>
            v === 'off' ? clear(['zeroLine']) : v === 'center' ? change(centerCombo(m)) : set(['zeroLine'], v)
          }
        />
        {m.zeroLine && (
          <Toggle
            label="0 기준선 점선"
            checked={!!m.zeroDash?.length}
            onChange={(v) => (v ? set(['zeroDash'], [4 * sw, 2 * sw]) : clear(['zeroDash']))}
          />
        )}
        {optional(['grid'], '격자 기준', m.right ? axisNames : { left: '왼쪽 축' })}
        {m.grid && (
          <>
            <Toggle
              label="보조 눈금에도 격자"
              checked={!!m.gridMinor && (m[m.grid]?.subdivisions ?? 1) > 1}
              onChange={(v) => {
                const side = m.grid!
                const axis = m[side]
                if (v && axis && (axis.subdivisions ?? 1) < 2)
                  change({ ...m, gridMinor: true, [side]: { ...axis, subdivisions: 2 } })
                else set(['gridMinor'], v)
              }}
            />
            {num(['gridEvery'], '격자 간격 (칸)', 1, 1, 512, 1)}
            {num(['gridWidth'], '격자 두께', sw * 0.7, 0, 10, 0.05)}
            <Toggle
              label="격자 점선"
              checked={m.gridDash?.length !== 0}
              onChange={(v) => set(['gridDash'], v ? [4, 3] : [])}
            />
          </>
        )}
        {optional(['categoryTicks'], '가로 눈금', { center: '범주 중앙', between: '범주 사이' })}
        {num(['strokeWidth'], '테두리 두께', sw, 0.01, 20, 0.05)}
        {num(['fontSize'], '기본 크기', fs, 1, 180)}
        {num(['tickSize'], '수치 크기', fs, 1, 180)}
        {num(['categorySize'], '범주 크기', fs, 1, 180)}
        {num(['categoryGap'], '범주 간격', fs * 0.35, -50, 200)}
        {num(['categoryLeading'], '범주 줄 간격', l.leading, 0.1, 200)}
        <OffsetFields fields={fields} p={['title']} label="그래프 제목" value={m.title} fs={fs} />
        <OffsetFields fields={fields} p={['categoryTitle']} label="가로축 단위" value={m.categoryTitle} fs={fs} />
        <div className="science-row">
          <button
            onClick={() =>
              m.legend
                ? selectPart('legend')
                : selectPart('legend', {
                    ...m,
                    legend: { x: m.width * 0.08, y: fs * 2.2, columns: Math.min(m.series.length, 3) },
                  })
            }
          >
            {m.legend ? '범례 설정' : '+ 범례'}
          </button>
        </div>
      </>
    )
  }
  const cutFields = () =>
    m.cut && (
      <>
        <p className="science-help">
          각 축에서 생략할 값의 범위를 정합니다. 물결선을 끌면 위치가 바뀌고 Shift를 누르면 중앙에 맞습니다. 생략
          구간에 새 자료를 입력하면 전체 축을 표시합니다.
        </p>
        {num(['cut', 'low'], m.right ? '왼쪽 생략 시작' : '생략 시작', 0, axes.left.min, m.cut.high)}
        {num(['cut', 'high'], m.right ? '왼쪽 생략 끝' : '생략 끝', 0, m.cut.low, axes.left.max)}
        {m.cut.right && axes.right && (
          <>
            {num(['cut', 'right', 'low'], '오른쪽 생략 시작', 0, axes.right.min, m.cut.right.high)}
            {num(['cut', 'right', 'high'], '오른쪽 생략 끝', 0, m.cut.right.low, axes.right.max)}
          </>
        )}
        <div className="science-row">
          <button onClick={() => change({ ...m, cut: { ...m.cut, ...comboBreak(m) } })}>빈 구간 다시 찾기</button>
        </div>
        <AxisBreakFields num={num} fs={fs} sw={sw} />
        {remove('생략선')}
      </>
    )
  const legend = () => (
    <>
      <SeriesLegendFields fields={fields} fs={fs} legend={m.legend} keys={l.keys} bar />
      {remove('범례')}
    </>
  )
  return (
    <Section name="복합 그래프">
      <Pick label="편집 대상" value={key} change={selectPart} options={options} />
      <div className="science-row">
        {(Object.keys(seriesKinds) as ComboKind[]).map((type) => (
          <button key={type} data-ui-hint="" aria-description={seriesKinds[type] + ' 계열 추가'} onClick={() => add(type)}>
            <Plus />
            {seriesKinds[type]}
          </button>
        ))}
      </div>
      {kind === 'value' && (
        <>
          {text(['categories', i], '범주')}
          <Numeric
            name="관측값"
            value={s.values[i] ?? 0}
            bounds={[-1e9, 1e9, 0.1]}
            change={(v) => change(setComboValue(m, j, i, v))}
          />
          <Toggle
            label="결측 처리"
            checked={s.values[i] === null}
            onChange={(v) => change(setComboValue(m, j, i, v ? null : 0))}
          />
          {s.values[i] !== null && (
            <div className="science-row">
              <button onClick={() => selectPart('series:' + j, nameComboSample(m, j, i))}>
                {s.label ? '이름표를 이 값에 연결' : '이 값에 계열 이름 붙이기'}
              </button>
            </div>
          )}
          <button className="science-help" onClick={() => selectPart('group:' + i)}>
            이 범주 편집
          </button>
        </>
      )}
      {kind === 'group' && (
        <>
          {text(['categories', i], '범주 이름')}
          {remove('범주', m.categories.length === 1)}
        </>
      )}
      {kind === 'chart' ? (
        layout()
      ) : kind === 'categories' ? (
        <CategoryFields {...props} layout={l} />
      ) : kind === 'left' || kind === 'right' ? (
        axisFields(kind)
      ) : kind === 'legend' ? (
        legend()
      ) : kind === 'cut' ? (
        cutFields()
      ) : kind === 'group' ? null : (
        seriesFields()
      )}
      <div className="science-row">
        <button
          onClick={() => {
            const [[, next]] = sheet.append!()
            selectPart('group:' + m.categories.length, next as Chart)
          }}
        >
          <Plus />
          범주 추가
        </button>
      </div>
    </Section>
  )
}
