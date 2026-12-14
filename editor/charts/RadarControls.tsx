import { Plus, Trash2, RotateCcw, RotateCw, Scaling } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { RadarChartMark as Chart } from '../../src/charts/radar-types'
import { radarPart, removeRadarPart } from '../../src/charts/radar-edit'
import { radarDashes, radarLayout } from '../../src/charts/radar-geometry'
import {
  radarSheet,
  setRadarValue,
  fitRadar,
  resizeSpokes,
  addRadarSeries,
  moveSpoke,
} from '../../src/charts/radar-data'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { SeriesLegendFields } from './SeriesLegendFields'
import { Spreadsheet } from './Spreadsheet'
import type { Path } from '../model'

export function RadarControls(props: ScienceProps<Chart>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  if (dataTab)
    return (
      <>
        <Spreadsheet title="방사형 그래프 데이터" sheet={radarSheet(m, base)} update={update} />
        <p className="science-help">첫 행의 축부터 시계 방향으로 이어집니다. 빈칸의 양옆은 연결하지 않습니다.</p>
      </>
    )
  const fields = controls(props)
  const { set, change, num, text, toggle, choose, clear } = fields
  const l = radarLayout(m),
    { fs, sw, spokes, traces, scale } = l
  const n = spokes.length
  const key = focusPart && radarPart(m, focusPart) ? focusPart : 'chart'
  const { kind, i, j } = radarPart(m, key)!
  const { s, style } = traces[j]
  const name = (i: number) => spokes[i].name.text.replaceAll('\n', ' ') || '축 ' + (i + 1)
  const options: [string, string][] = [
    ['chart', '그래프 전체'],
    ['axis', '눈금과 단위'],
  ]
  if (m.legend) options.push(['legend', '범례'])
  m.series.forEach((s, k) => options.push(['series:' + k, '계열 · ' + s.name]))
  spokes.forEach(({ i }) => options.push(['spoke:' + i, '축 ' + (i + 1) + ' · ' + name(i)]))
  if (kind === 'value') options.push([key, name(i) + ' · ' + s.name])
  function remove(label: string, disabled = false) {
    return (
      <div className="science-row">
        <button onClick={() => selectPart('chart')}>전체 보기</button>
        <button
          className="remove"
          disabled={disabled}
          onClick={() => selectPart('chart', removeRadarPart(m, key))}
        >
          <Trash2 />
          {label} 삭제
        </button>
      </div>
    )
  }
  function layout() {
    return (
      <>
        <p className="science-help">
          꼭짓점을 축을 따라 끌거나 위의 값 찍기 도구로 입력하세요. 이름과 눈금은 더블클릭해서 바꿉니다.
        </p>
        <Numeric name="축 개수" value={n} bounds={[3, 24, 1]} change={(v) => change(resizeSpokes(m, v))} />
        {num(['radius'], '반지름', m.radius, 1, 3000)}
        {num(['aspect'], '가로 비율', 1, 0.05, 10, 0.01)}
        {num(['rotation'], '회전 (°)', 0, -360, 360)}
        <div className="science-row">
          <button onClick={() => selectPart('axis')}>눈금과 단위</button>
          <button
            onClick={() =>
              selectPart(
                'legend',
                m.legend
                  ? undefined
                  : {
                      ...m,
                      autoLegend: true,
                      legend: { x: m.radius * (m.aspect ?? 1) * 0.89, y: m.radius * 0.44, swatchWidth: fs * 1.7 },
                    },
              )
            }
          >
            {m.legend ? '범례 설정' : '+ 범례'}
          </button>
        </div>
        {choose(['grid'], '격자', { polygon: '다각형', circle: '동심원', none: '없음' })}
        {m.grid !== 'none' && (
          <>
            {num(['gridWidth'], '격자 두께', sw * 0.7, 0, 10, 0.05)}
            <Toggle
              label="격자 점선"
              checked={!!m.gridDash?.length}
              onChange={(v) => (v ? set(['gridDash'], [4, 3]) : clear(['gridDash']))}
            />
          </>
        )}
        {toggle(['arrow'], '축 화살표')}
        {num(['extend'], '축 끝 연장', m.arrow ? fs * 1.32 : 0, 0, 400)}
        {m.arrow && num(['headSize'], '화살촉 크기', fs * 0.61, 0.1, 180)}
        {num(['strokeWidth'], '축 두께', sw, 0.01, 20, 0.05)}
        {num(['fontSize'], '기본 크기', fs, 1, 180)}
      </>
    )
  }
  function axisFields() {
    const a = m.axis,
      values = m.series.flatMap((s) => s.values.filter((v): v is number => v !== null))
    return (
      <>
        <div className="science-row">
          <button onClick={() => change(fitRadar(m, true))}>
            <Scaling />
            축을 데이터에 맞추기
          </button>
        </div>
        {num(['axis', 'min'], '최솟값', 0, -1e9, Math.min(scale.max - 1e-8, ...values))}
        {num(['axis', 'max'], '최댓값', scale.max, Math.max(scale.min + 1e-8, ...values), 1e9)}
        {num(
          ['axis', 'step'],
          '눈금 간격',
          scale.step,
          ((scale.max - scale.min) * (a.subdivisions ?? 1)) / 511,
          1e9,
        )}
        {num(
          ['axis', 'subdivisions'],
          '눈금 사이 분할',
          1,
          1,
          Math.max(1, Math.min(64, Math.floor((511 * scale.step) / (scale.max - scale.min)))),
          1,
        )}
        {(a.subdivisions ?? 1) > 1 &&
          num(['axis', 'labelOffset'], '첫 숫자까지 칸 수', 0, 0, (a.subdivisions ?? 1) - 1, 1)}
        <Pick
          label="수치 표시 축"
          value={String(m.numberSpoke ?? 0)}
          options={spokes.map(({ i }) => [String(i), name(i)])}
          change={(v) => set(['numberSpoke'], Number(v))}
        />
        {choose(['numberSide'], '축 기준 위치', { left: '왼쪽', right: '오른쪽' })}
        {choose(['ticks'], '눈금 표시', { all: '모든 축', one: '수치 축', none: '없음' })}
        {num(['axis', 'tickLength'], '눈금 길이', fs * 0.4, 0, 200)}
        {num(['axis', 'labelGap'], '글자 간격', fs * 0.24, -100, 200)}
        {num(['axis', 'minLabelInset'], '첫 값 위치', fs * 0.55, -200, 200)}
        {num(['tickSize'], '수치 크기', l.tickSize, 1, 180)}
        {num(['tickHalo'], '글자 여백', sw * 2.25, 0, 50)}
        {toggle(['repeatMaximum'], '각 축에 최댓값 쓰기')}
        {toggle(['axis', 'hideZero'], '0 표기 숨기기')}
        {toggle(['axis', 'hidden'], '눈금과 단위 숨기기')}
        <OffsetFields
          fields={fields}
          label="단위"
          value={a.title}
          p={['axis', 'title']}
          fs={fs}
          dx={fs * 1.9}
          leader
        />
        <p className="science-help">이 탭에서 숫자를 끌어 겹침을 피할 수 있습니다.</p>
        <div className="science-row">
          {a.labels && <button onClick={() => clear(['axis', 'labels'])}>눈금 글자 초기화</button>}
          {m.tickOffsets && <button onClick={() => clear(['tickOffsets'])}>숫자 위치 초기화</button>}
        </div>
      </>
    )
  }
  function spokeFields() {
    const q = spokes[i]
    const move = (d: number) => selectPart('spoke:' + ((i + d + n) % n), moveSpoke(m, i, d))
    return (
      <>
        <OffsetFields
          fields={fields}
          label="축 이름"
          p={['spokes', i]}
          value={q.name}
          dx={q.dx}
          dy={q.dy}
          fs={fs}
          leader
        />
        <div className="science-row">
          <button onClick={() => move(-1)}>
            <RotateCcw />
            반시계 방향
          </button>
          <button onClick={() => move(1)}>
            <RotateCw />
            시계 방향
          </button>
        </div>
        <div className="science-row">
          <button onClick={() => selectPart('axis', { ...m, numberSpoke: i })}>이 축에 수치 표시</button>
        </div>
        {m.series.map((t, k) => (
          <Numeric
            key={k}
            name={t.name + (t.values[i] === null ? ' (빈칸)' : '')}
            value={t.values[i] ?? scale.min}
            bounds={[-1e9, 1e9, 0.1]}
            change={(v) => change(setRadarValue(m, k, i, v))}
          />
        ))}
        {remove('축', n <= 3)}
      </>
    )
  }
  function seriesFields() {
    const p: Path = ['series', j]
    const d = style.dash
    const k = d.length === 0 ? 0 : d.length >= 4 ? 3 : d[0] <= d[1] ? 2 : 1
    return (
      <>
        {kind === 'value' && (
          <>
            <Numeric
              name="관측값"
              value={s.values[i] ?? scale.min}
              bounds={[-1e9, 1e9, 0.1]}
              change={(v) => change(setRadarValue(m, j, i, v))}
            />
            <Toggle
              label="결측 처리"
              checked={s.values[i] === null}
              onChange={(v) => change(setRadarValue(m, j, i, v ? null : scale.base))}
            />
            <div className="science-row">
              <button onClick={() => selectPart('spoke:' + i)}>{name(i)} 축 편집</button>
            </div>
          </>
        )}
        {text([...p, 'name'], '계열 이름')}
        <Pick
          label="선 모양"
          value={String(k)}
          options={['실선', '파선', '점선', '일점쇄선'].map((t, i) => [String(i), t])}
          change={(v) => set([...p, 'dash'], radarDashes[+v])}
        />
        {text([...p, 'stroke'], '선 색', style.stroke)}
        {num([...p, 'strokeWidth'], '선 두께', style.strokeWidth, 0, 20, 0.05)}
        {text([...p, 'fill'], '채움', 'none')}
        <Pick
          label="점 모양"
          value={style.radius ? style.marker : ''}
          options={[
            ['', '없음'],
            ['circle', '원'],
            ['square', '네모'],
            ['diamond', '마름모'],
            ['triangle', '삼각형'],
          ]}
          change={(v) => set(p, v ? { ...s, marker: v, radius: style.radius || fs * 0.16 } : { ...s, radius: 0 })}
        />
        {style.radius > 0 && (
          <>
            {num([...p, 'radius'], '점 반지름', style.radius, 0, 100)}
            {text([...p, 'markerFill'], '점 색', style.fill)}
          </>
        )}
        {toggle([...p, 'showValues'], '값 표시')}
        {m.legend && toggle([...p, 'hideLegend'], '범례에서 제외')}
        {!s.label && (
          <div className="science-row">
            <button
              onClick={() =>
                selectPart('series:' + j, {
                  ...m,
                  series: m.series.map((t, k) =>
                    k === j ? { ...t, edge: i, label: { text: s.name, leader: true } } : t,
                  ),
                })
              }
            >
              <Plus />
              지시선으로 계열 표시
            </button>
          </div>
        )}
        {s.label && (
          <>
            <OffsetFields
              fields={fields}
              label="계열 라벨"
              p={[...p, 'label']}
              value={s.label}
              fs={fs}
              dx={fs * 2}
              dy={-fs * 1.6}
              leader
            />
            <Pick
              label="연결할 변"
              value={String(s.edge ?? 0)}
              options={spokes.map(({ i }) => [String(i), name(i) + ' – ' + name((i + 1) % n)])}
              change={(v) => set([...p, 'edge'], +v)}
            />
            {num([...p, 'at'], '변 위 위치', 0.5, 0, 1, 0.01)}
          </>
        )}
        {remove('계열', m.series.length === 1)}
      </>
    )
  }
  return (
    <Section name="방사형 그래프">
      <Pick label="편집 대상" options={options} value={key} change={selectPart} />
      <div className="science-row">
        <button disabled={n === 24} onClick={() => selectPart('spoke:' + n, resizeSpokes(m, n + 1))}>
          <Plus />축 추가
        </button>
        <button
          disabled={m.series.length === 64}
          onClick={() => selectPart('series:' + m.series.length, addRadarSeries(m))}
        >
          <Plus />
          계열 추가
        </button>
      </div>
      {kind === 'chart' ? (
        layout()
      ) : kind === 'axis' ? (
        axisFields()
      ) : kind === 'spoke' ? (
        spokeFields()
      ) : kind === 'legend' ? (
        <>
          <Toggle
            label="범례 자동 배치"
            checked={!!m.autoLegend}
            onChange={(v) => {
              if (v || !m.legend || !l.keys) set(['autoLegend'], v)
              else change({ ...m, autoLegend: false, legend: { ...m.legend, x: l.keys.x, y: l.keys.y } })
            }}
          />
          <SeriesLegendFields fields={fields} fs={fs} keys={l.keys} legend={m.legend} auto={m.autoLegend} />
          {remove('범례')}
        </>
      ) : (
        seriesFields()
      )}
    </Section>
  )
}
