import { Plus, Trash2, Scaling } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from './Spreadsheet'
import type { BubbleChartMark as Chart } from '../../src/charts/bubble-types'
import { bubbleLayout } from '../../src/charts/bubble-geometry'
import {
  addBubble,
  bubblePart,
  bubbleSheet,
  fitBubble,
  removeBubblePart,
  resizeBubble,
} from '../../src/charts/bubble-edit'
import { suggestBreak } from '../../src/charts/axis-break'
import { compact } from '../../src/charts/column-geometry'

export function BubbleControls(props: ScienceProps<Chart>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  const fields = controls(props),
    { set, num, text, clear, change, toggle } = fields
  const l = bubbleLayout(m),
    { fs, sw, legend } = l
  const scatter = !!m.dotRadius
  const name = (i: number) => l.points[i].label?.text || '원 ' + (i + 1)
  const key = focusPart && bubblePart(m, focusPart) ? focusPart : 'chart'
  const { kind, i } = bubblePart(m, key)!
  const p = m.points[i]
  const options: [string, string][] = [
    ['chart', '그래프 전체'],
    ['scale', scatter ? '점 크기' : '원 크기 기준'],
    ['xAxis', '가로축'],
    ['yAxis', '세로축'],
  ]
  if (legend) options.push(['legend', '크기 범례'])
  if (m.title) options.push(['title', '제목'])
  if (m.origin) options.push(['origin', '원점'])
  m.points.forEach((_, j) => options.push(['points:' + j, j + 1 + ' · ' + name(j)]))
  const sheet = bubbleSheet(m, base)
  if (dataTab)
    return (
      <>
        <Spreadsheet sheet={sheet} update={update} title={scatter ? '산점도 데이터' : '거품 그래프 데이터'} />
        <p className="science-help">
          {scatter
            ? '기호와 두 좌표를 입력하세요. 기호 없이 가로 값 셀에서 두 열을 붙여넣어도 됩니다.'
            : '가로·세로 값은 원의 중심, 마지막 열은 면적을 정합니다. 시트에 여러 행을 붙여넣을 수 있습니다.'}
        </p>
      </>
    )
  const add = () => selectPart('points:' + m.points.length, addBubble(m))
  function axis(id: 'xAxis' | 'yAxis') {
    const a = m[id],
      u = id === 'xAxis'
    const axisName = u ? '가로축' : '세로축'
    const scale = u ? l.x : l.y
    const vals = m.points.map((p) => (u ? p.x : p.y))
    const cut = a.cut
    const epsilon = (scale.max - scale.min) * 1e-7
    const lower = cut ? Math.max(scale.min + epsilon, ...vals.filter((x) => x <= cut.low)) : 0
    const upper = cut ? Math.min(scale.max - epsilon, ...vals.filter((x) => x >= cut.high)) : 0
    const min = Math.min(...vals),
      max = Math.max(...vals)
    return (
      <Section name={axisName} open={kind === id}>
        <p className="science-help">
          편집 대상에서 {axisName}을 고르고 겹치는 숫자를 끌어 보세요. 더블클릭하면 표기만 바꿀 수 있습니다.
        </p>
        {a.labelShifts && (
          <div className="science-row">
            <button onClick={() => clear([id, 'labelShifts'])}>눈금 위치 초기화</button>
          </div>
        )}
        <OffsetFields fields={fields} p={[id, 'title']} label={axisName + ' 제목'} value={a.title} fs={fs} />
        <OffsetFields fields={fields} p={[id, 'unit']} label={axisName + ' 단위'} value={a.unit} fs={fs} />
        {num([id, 'min'], '최솟값', 0, -1e9, Math.min(min, cut ? cut.low - epsilon : a.max - 0.000001), 0.1)}
        {num(
          [id, 'max'],
          '최댓값',
          scale.max,
          Math.max(max, cut ? cut.high + epsilon : scale.min + 0.000001),
          1e9,
          0.1,
        )}
        {num(
          [id, 'step'],
          '눈금 간격',
          scale.step,
          ((scale.max - scale.min) * (a.subdivisions ?? 1)) / 510,
          1e9,
          0.1,
        )}
        {num(
          [id, 'subdivisions'],
          '작은 칸 수',
          1,
          1,
          Math.max(1, Math.min(64, Math.floor((510 * scale.step) / (scale.max - scale.min)))),
          1,
        )}
        {num([id, 'tickLength'], '눈금 길이', 0, 0, 60)}
        {num([id, 'labelGap'], '숫자 간격', u ? l.tickSize * 0.74 : l.tickSize * 0.17, -50, 100)}
        {toggle([id, 'hideZero'], '0 눈금 숨기기')}
        <Toggle
          label={axisName + ' 구간 생략'}
          checked={!!cut}
          onChange={(v) => {
            const { breakAt, cut: previous, ...axis } = a
            const next = v ? { ...axis, cut: suggestBreak(scale.min, scale.max, vals) } : axis
            if (!v && next.step && (scale.max - scale.min) / scale.interval >= 512) {
              delete next.step
              delete next.subdivisions
            }
            set([id], next)
          }}
        />
        {cut ? (
          <>
            <p className="science-help">
              점이 없는 구간을 접습니다. 물결선을 끌면 양쪽 눈금의 비율이 달라집니다. 생략 구간에 데이터를 넣으면
              구간이 다시 펼쳐집니다.
            </p>
            {num([id, 'cut', 'low'], '생략 시작', cut.low, lower, cut.high - epsilon)}
            {num([id, 'cut', 'high'], '생략 끝', cut.high, cut.low + epsilon, upper)}
            <Numeric
              name="생략선 위치 (%)"
              bounds={[1, 99, 1]}
              value={compact(cut.at * 100)}
              change={(v, k) => update([[[...base, id, 'cut', 'at'], v / 100]], k)}
            />
            {num([id, 'cut', 'gap'], '생략선 간격', fs * 0.2, 0.1, 50)}
            {num([id, 'cut', 'wavelength'], '물결 길이', fs * 1.85, 0.1, 500)}
          </>
        ) : (
          <Toggle
            label="축 중간 생략"
            checked={a.breakAt !== undefined}
            onChange={(v) =>
              v
                ? set(
                    [id, 'breakAt'],
                    compact(scale.min + Math.min(scale.step * 0.26, (scale.max - scale.min) * 0.04)),
                  )
                : clear([id, 'breakAt'])
            }
          />
        )}
        {!cut && a.breakAt !== undefined && (
          <>
            {num([id, 'breakAt'], '생략 기호 위치', a.breakAt, scale.min, scale.max)}
            {num([id, 'breakSize'], '생략 기호 크기', fs * 0.54, 1, 100)}
          </>
        )}
        {a.labels && (
          <div className="science-row">
            <button onClick={() => clear([id, 'labels'])}>눈금 숫자 자동 표시</button>
          </div>
        )}
      </Section>
    )
  }
  return (
    <>
      <Section name={scatter ? '산점도' : '거품 그래프'}>
        <Pick
          label="표현 방식"
          value={scatter ? 'scatter' : 'area'}
          options={[
            ['scatter', '산점도 · 같은 크기'],
            ['area', '거품 · 값에 비례'],
          ]}
          change={(v) => (v === 'scatter' ? set(['dotRadius'], Math.max(1, fs * 0.18)) : clear(['dotRadius']))}
        />
        {scatter && num(['dotRadius'], '점 반지름', fs * 0.18, 0.2, 120)}
        <Pick label="편집 대상" value={key} options={options} change={selectPart} />
        <div className="science-row">
          <button disabled={m.points.length >= 512} onClick={add}>
            <Plus />
            {scatter ? '점 추가' : '원 추가'}
          </button>
          <button data-ui-hint="" aria-description="두 축과 범례를 입력 값에 맞추기" onClick={() => change(fitBubble(m, true))}>
            <Scaling />
            자료에 맞춤
          </button>
        </div>
        {kind === 'points' ? (
          <>
            <OffsetFields
              fields={fields}
              p={['points', i, 'label']}
              label="기호"
              value={p.label}
              fs={fs}
              dy={l.points[i].dy}
              leader
              circle
            />
            {(['x', 'y'] as const).map((field) => (
              <Numeric
                key={field}
                name={field === 'x' ? '가로 값' : '세로 값'}
                value={p[field]}
                bounds={[l[field].min, l[field].max, 0.1]}
                change={(v, k) =>
                  update([[base, fitBubble({ ...m, points: m.points.with(i, { ...p, [field]: v }) })]], k)
                }
              />
            ))}
            {!scatter && num(['points', i, 'value'], '크기 값', p.value, 0, 1e12, 0.1)}
            <p className="science-help">
              {scatter
                ? '점을 끌면 좌표가 바뀝니다. {x}, {y}를 기호에 넣으면 좌표를 표시합니다.'
                : '중심을 끌어 위치를 옮기고 둘레를 끌어 면적을 바꿉니다. 기호에 {x}, {y}, {value}를 쓰면 값이 따라 바뀝니다.'}
            </p>
            {text(['points', i, 'fill'], '원 채우기', m.fill ?? 'transparent')}
            {text(['points', i, 'stroke'], '테두리', m.stroke ?? '#111111')}
            {num(['points', i, 'strokeWidth'], '테두리 굵기', l.circleWidth, 0, 40)}
            <div className="science-row">
              <button onClick={() => selectPart('chart')}>전체 보기</button>
              <button
                className="remove"
                disabled={m.points.length === 1}
                onClick={() => selectPart('chart', removeBubblePart(m, key))}
              >
                <Trash2 />
                {scatter ? '점 삭제' : '원 삭제'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="science-help">
              {scatter
                ? '점 찍기 또는 표 붙여넣기로 시작하세요. 기호를 더블클릭하면 글자를 바꿀 수 있습니다.'
                : '원 중심으로 두 값, 원의 면적으로 세 번째 값을 나타냅니다. 캔버스 위에서 원 그리기 또는 표 붙여넣기로 시작하세요.'}
            </p>
            <Numeric
              name="너비"
              bounds={[24, 2048, 1]}
              value={m.width}
              change={(w, k) => update([[base, resizeBubble(m, w, m.height)]], k)}
            />
            <Numeric
              name="높이"
              bounds={[24, 2048, 1]}
              value={m.height}
              change={(h, k) => update([[base, resizeBubble(m, m.width, h)]], k)}
            />
            <OffsetFields fields={fields} p={['title']} label="제목" value={m.title} fs={fs} />
            <OffsetFields fields={fields} p={['origin']} label="원점 기호" value={m.origin} fs={fs} />
          </>
        )}
      </Section>
      {(kind === 'xAxis' || kind === 'yAxis') && axis(kind)}
      {!scatter && (
        <Section name="원 크기와 범례" open={kind !== 'points'}>
          {num(['referenceValue'], '기준값', m.referenceValue, 0.000001, 1e12, 0.1)}
          {num(['referenceRadius'], '기준 반지름', m.referenceRadius, 0.1, 800)}
          <p className="science-help">기준 반지름을 바꾸면 수치는 그대로 두고 모든 원과 범례를 함께 조절합니다.</p>
          <Toggle
            label="크기 범례"
            checked={!!legend}
            onChange={(v) =>
              v
                ? set(['legend'], {
                    x: m.width + fs,
                    y: -m.height,
                    values: [m.referenceValue, m.referenceValue / 2],
                    title: { text: '크기 값' },
                  })
                : clear(['legend'])
            }
          />
          {legend && m.legend && (
            <>
              <OffsetFields
                fields={fields}
                p={['legend', 'title']}
                label="범례 제목"
                value={m.legend.title}
                fs={legend.fs}
              />
              {m.legend.values.map((value, j) => (
                <div className="science-row" key={j}>
                  <Numeric
                    name={'표시 값 ' + (j + 1)}
                    value={value}
                    bounds={[0.00001, 1e12, 0.1]}
                    change={(v, k) => {
                      if (m.legend!.values.includes(v)) return
                      update([[[...base, 'legend', 'values', j], v]], k)
                    }}
                  />
                  <button
                    data-ui-hint="" aria-label={'범례 값 ' + (j + 1) + ' 삭제'}
                    className="remove"
                    disabled={m.legend!.values.length === 1}
                    onClick={() =>
                      set(
                        ['legend', 'values'],
                        m.legend!.values.filter((_, i) => i !== j),
                      )
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <div className="science-row">
                <button
                  disabled={m.legend.values.length >= 8}
                  onClick={() =>
                    set(['legend', 'values'], [...m.legend!.values, compact(Math.min(...m.legend!.values) / 2)])
                  }
                >
                  <Plus />
                  범례 값 추가
                </button>
              </div>
              {toggle(['legend', 'frame'], '범례 테두리', true)}
              {num(['legend', 'fontSize'], '범례 글자 크기', legend.fs, 1, 128)}
              {num(['legend', 'labelSpacing'], '숫자 사이 간격', legend.fs * 1.07, 0.1, 200)}
              {num(['legend', 'guideLength'], '안내선 길이', legend.lead - legend.center, 0, 500)}
              {num(['legend', 'padding'], '안쪽 여백', legend.padding, 0, 100)}
              {num(['legend', 'x'], '가로 위치', 0, -2048, 2048)}
              {num(['legend', 'y'], '세로 위치', 0, -2048, 2048)}
            </>
          )}
        </Section>
      )}
      {kind !== 'xAxis' && axis('xAxis')}
      {kind !== 'yAxis' && axis('yAxis')}
      <Section name="공통 모양" open={false}>
        {toggle(['grid'], '격자선', true)}
        {toggle(['frame'], '테두리', true)}
        {num(['gridWidth'], '격자 굵기', sw * 0.67, 0, 20)}
        {num(['strokeWidth'], '축 굵기', sw, 0.1, 20)}
        {num(['circleWidth'], '원 굵기', l.circleWidth, 0, 20)}
        {text(['fill'], '원 채우기', m.fill ?? 'transparent')}
        {text(['stroke'], '원 테두리', m.stroke ?? '#000000')}
        {num(['tickSize'], '눈금 숫자 크기', fs, 1, 128)}
        {num(['fontSize'], '글자 크기', fs, 1, 128)}
      </Section>
    </>
  )
}
