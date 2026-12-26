import { t as tr } from '../../src/i18n/index'
import { signalKeys, withSignalLegend } from '../../src/charts/signal-legend'
import { SeriesLegendFields } from './SeriesLegendFields'
import { maxBreakWaves } from '../../src/charts/signal-break'
import { crossingValue } from '../../src/charts/signal-scales'
import { fitPlane, symmetricPlane } from '../../src/charts/plot-table'
import { Toggle } from '../properties/DialFields'
import { Plus, Trash2, ScanSearch, WandSparkles } from 'lucide-react'
import { addSignalInset } from '../../src/charts/signal-window-edit'
import { selectedPlotPoints } from '../../src/charts/plot-points'
import type { SignalPlotMark, SignalTrace } from '../../src/charts/signal-types'
import {
  addSignalAxis,
  addTrace,
  signalPart,
  axisTicks,
  removeSignalPart,
  sampleSheet,
  waveSheet,
} from '../../src/charts/signal-edit'
import { Section } from '../properties/PropertyControls'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { MeasurementFields } from '../properties/MeasurementFields'
import { stepSheet } from '../../src/charts/signal-steps'
import { StepFields } from './StepFields'
import { SignalTraceFields } from './SignalTraceFields'
import { Spreadsheet } from './Spreadsheet'
import { readingLabel } from '../../src/charts/readings'
import { ReadingFields } from './ReadingTools'
import { ChemistryFields } from './ChemistryFields'
import { PlotLinkFields } from './PlotLinks'
import { ElevationFields } from './elevation/ElevationFields'
import { RainfallFields } from './RainfallFields'
import { arrangePlotLabels } from '../../src/charts/plot-label-layout'

export function signalName(m: SignalPlotMark) {
  if (m.dataView === 'elevationProfile') return tr('고도·수심 단면도')
  if (m.dataView === 'phaseBoundary') return tr('상평형도')
  if (m.dataView === 'reactionPath') return tr('반응 경로와 엔탈피')
  if (m.dataView === 'monthlyRain') return tr('월별 누적 강수량과 기온')
  if (!m.series.length) return tr('좌표축')
  if (m.series.every((s) => s.kind === 'curve' && s.markersOnly))
    return symmetricPlane(m) ? tr('사분면 산점도') : tr('산점도')
  if (m.series.every((s) => s.kind === 'steps')) return tr('계단형 그래프')
  if (m.series.every((s) => s.kind === 'curve')) return tr('곡선 그래프')
  return tr('파형과 구간별 그래프')
}

export function SignalControls(props: ScienceProps<SignalPlotMark>) {
  const { mark: m, base, selectPart, dataTab, focusPart, update } = props
  const fields = controls(props),
    { text, num, toggle, set, choose, clear } = fields
  const { xAxis: X, yAxis: Y, fontSize: fs = 26 } = m
  const key = focusPart && signalPart(m, focusPart) ? focusPart : 'origin',
    part = signalPart(m, key)!
  const { kind, i, j } = part
  const names = { xAxis: tr('가로축'), yAxis: tr('세로축') }
  const options: [string, string][] = [['origin', tr('그래프 전체')]]
  if (m.legend) options.push(['legend', tr('범례')])
  for (const k of ['xAxis', 'yAxis'] as const) {
    options.push([k, names[k]])
    m[k].ticks?.forEach((t, i) =>
      options.push(['ticks:' + k + ':' + i, tr('{0} 눈금 {1}', names[k], (readingLabel(t)?.text ?? t.at))]),
    )
  }
  m.aux?.forEach((a, i) => {
    const k = 'aux:' + i,
      name = tr('{0} 보조축', a.id)
    options.push([k, name])
    a.ticks?.forEach((t, j) =>
      options.push(['ticks:' + k + ':' + j, tr('{0} 눈금 {1}', name, (readingLabel(t)?.text ?? t.at))]),
    )
  })
  m.series.forEach((s) => {
    options.push([
      'series:' + s.id,
      (s.kind === 'wave' ? tr('파형 ') : s.kind === 'steps' ? tr('계단 ') : s.markersOnly ? tr('점 계열 ') : tr('곡선 ')) + s.id,
    ])
    if (s.kind === 'steps')
      s.intervals.forEach((k, j) =>
        options.push([
          'steps:' + s.id + ':' + j,
          tr('{0} · 구간 {1}{2}', s.id, (j + 1), (k.label ? ' · ' + k.label.text : '')),
        ]),
      )
    if (s.kind === 'wave')
      s.probes?.forEach((k, j) =>
        options.push(['probes:' + s.id + ':' + j, tr('{0} · 관측점 {1}', s.id, (k.label?.text ?? j + 1))]),
      )
    if (s.kind === 'curve')
      s.knots.forEach((k, j) =>
        options.push(['knots:' + s.id + ':' + j, tr('{0} · {1}번 점 {2}', s.id, (j + 1), (k.label?.text ?? ''))]),
      )
  })
  if (m.grid) options.push(['grid', tr('격자선')])
  m.bands?.forEach((_, j) => options.push(['bands:' + j, tr('강조 구간 {0}', (j + 1))]))
  m.guides?.forEach((_, j) => options.push(['guides:' + j, tr('보조선 {0}', (j + 1))]))
  m.insets?.forEach((_, j) => options.push(['insets:' + j, tr('확대도 {0}', (j + 1))]))
  const title = options.find((v) => v[0] === key)![1]
  const add = (kind: SignalTrace['kind']) => {
    const { next, key } = addTrace(m, kind)
    selectPart(key, next)
  }
  const scatter = m.series.length > 0 && m.series.every((s) => s.kind === 'curve' && s.markersOnly)
  const extras = (
    <>
      {m.dataView === 'elevationProfile' && <ElevationFields {...props} />}
      {m.dataView === 'monthlyRain' && <RainfallFields {...props} />}
      {(m.dataView === 'phaseBoundary' || m.dataView === 'reactionPath') && <ChemistryFields {...props} />}
      {scatter && symmetricPlane(m) && (
        <div className="science-row">
          <button
            data-ui-hint="" aria-description={tr('원점과 그래프 크기를 유지하며 양쪽 눈금을 다시 계산합니다')}
            onClick={() => fields.change(fitPlane(m, []))}
          >
            {tr('좌표에 축 맞춤')}
          </button>
        </div>
      )}
      <div className="science-row">
        <button onClick={() => add('curve')}>
          <Plus />
          {tr('꺾은선')}
        </button>
        <button onClick={() => add('wave')}>
          <Plus />
          {tr('주기 파형')}
        </button>
        <button onClick={() => add('steps')}>
          <Plus />
          {tr('계단')}
        </button>
      </div>
      <div className="science-row">
        <button
          disabled={(m.insets?.length ?? 0) >= 8}
          data-ui-hint="" aria-description={tr('선택한 점 또는 점이 가장 많은 구간을 확대합니다')}
          onClick={() =>
            selectPart(
              'insets:' + (m.insets?.length ?? 0),
              addSignalInset(m, kind === 'knots' ? selectedPlotPoints(m, [key])?.positions : undefined),
            )
          }
        >
          <ScanSearch />{tr(' 확대도 추가')}
        </button>
        {m.series.some((s) => s.label?.text || (s.kind === 'curve' && s.knots.some((q) => q.label?.text))) && (
          <button
            data-ui-hint="" aria-description={tr('그래프의 점과 계열 표기가 덜 겹치도록 배치합니다')}
            onClick={() => fields.change(arrangePlotLabels(m))}
          >
            <WandSparkles />
            {tr('표기 정돈')}
          </button>
        )}
      </div>
    </>
  )
  if (dataTab)
    return (
      <>
        {extras}
        {m.series.map((s, i) => (
          <Spreadsheet
            key={s.id}
            title={s.id + (s.kind === 'curve' ? tr(' · 점 좌표') : s.kind === 'steps' ? tr(' · 구간') : tr(' · 파형'))}
            sheet={
              s.kind === 'curve'
                ? sampleSheet(s, [...base, 'series', i, 'knots'])
                : s.kind === 'steps'
                  ? stepSheet(s, [...base, 'series', i])
                  : waveSheet(s, [...base, 'series', i])
            }
            update={update}
          />
        ))}
        {m.series.some((s) => s.kind === 'curve') && (
          <p className="science-help">
            {tr('X, Y 두 열을 붙여넣으면 새 점이 추가됩니다. 끊기 열에서 1은 앞 구간과의 연결을 끊고 0은 다시 잇습니다.')}
          </p>
        )}
        {m.series.some((s) => s.kind === 'steps') && (
          <p className="science-help">
            {tr('각 끝값은 다음 구간의 시작입니다. 시작 높이를 비워 두면 수평으로 그립니다.')}
          </p>
        )}
      </>
    )
  const drop = (label: string, parent = 'origin') => (
    <div className="science-row">
      <button className="remove" onClick={() => selectPart(parent, removeSignalPart(m, key))}>
        <Trash2 />
        {tr('{0} 삭제', label)}
      </button>
    </div>
  )
  function panel() {
    const x0 = X.min ?? 0,
      y0 = Y.min ?? 0
    switch (part.kind) {
      case 'legend':
        return (
          <>
            <SeriesLegendFields fields={fields} fs={fs} legend={m.legend} keys={signalKeys(m)} />
            {m.series.map((track, j) => (
              <div key={track.id} className="science-detail">
                {text(['series', j, 'name'], tr('계열 {0}', (j + 1)), track.id)}
                {toggle(['series', j, 'hideLegend'], tr('범례에서 제외'))}
              </div>
            ))}
            {drop(tr('범례'))}
          </>
        )
      case 'origin':
        return (
          <>
            {!!m.series.length && (
              <div className="science-row">
                <button onClick={() => selectPart('legend', m.legend ? undefined : withSignalLegend(m))}>
                  {!m.legend && <Plus />}{m.legend ? tr('범례 편집') : tr('범례 추가')}
                </button>
              </div>
            )}
            <p className="science-help">
              {scatter
                ? tr('점을 끌어 위치를 바꾸고 이름은 더블클릭해 고칩니다. 위 도구로 새 점을 찍거나 이름과 좌표를 붙여넣으세요.')
                : tr('선을 선택해 제어점을 펼치거나 파형의 진폭과 주기를 조절하세요. 축을 선택하면 눈금이 나타납니다.')}
            </p>
            <div className="science-row">
              {(['x', 'y'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => {
                    const { next, key } = addSignalAxis(m, v)
                    selectPart(key, next)
                  }}
                >
                  <Plus />
                  {tr('{0} 보조축', v === 'x' ? tr('가로') : tr('세로'))}
                </button>
              ))}
            </div>
            <OffsetFields
              fields={fields}
              p={['origin']}
              label={tr('원점 표기')}
              value={m.origin}
              fs={fs}
              dx={-fs * 0.54}
              dy={fs * 0.64}
            />
            {toggle(['frame'], tr('사각 테두리'))}
            {num(['fontSize'], tr('글자 크기'), fs, 1, 120)}
            {num(['strokeWidth'], tr('계열 선 굵기'), 2.55, 0.1, 24)}
            {num(['x'], tr('원점 X'))}
            {num(['y'], tr('원점 Y'))}
            <div className="science-row">
              <button
                onClick={() =>
                  selectPart(
                    'grid',
                    m.grid
                      ? undefined
                      : {
                          ...m,
                          grid: {
                            left: x0,
                            right: X.max,
                            top: Y.max,
                            bottom: y0,
                            rows: Y.ticks?.map((t) => t.at) ?? axisTicks(Y, 5).map((t) => t.at),
                            columns: X.ticks?.map((t) => t.at) ?? axisTicks(X, 5).map((t) => t.at),
                          },
                        },
                  )
                }
              >
                {tr('격자선')}
              </button>
              <button
                onClick={() =>
                  selectPart('bands:' + (m.bands?.length ?? 0), {
                    ...m,
                    bands: [
                      ...(m.bands ?? []),
                      { axis: 'x', start: (x0 + X.max) * 0.5, end: x0 + (X.max - x0) * 0.68 },
                    ],
                  })
                }
              >
                <Plus />
                {tr('강조 구간')}
              </button>
              <button
                onClick={() =>
                  selectPart('guides:' + (m.guides?.length ?? 0), {
                    ...m,
                    guides: [
                      ...(m.guides ?? []),
                      {
                        kind: 'dimension',
                        from: { x: 0, y: 0 },
                        to: { x: X.unit, y: 0 },
                        label: '*t*',
                        baseline: fs * 2.45,
                      },
                    ],
                  })
                }
              >
                <Plus />
                {tr('치수선')}
              </button>
            </div>
          </>
        )
      case 'xAxis':
      case 'yAxis':
      case 'aux': {
        const aux = part.kind === 'aux',
          k = aux ? 'aux:' + i : part.kind,
          path = aux ? ['aux', i] : [part.kind]
        const a = aux ? m.aux![i] : m[part.kind],
          h = 'axis' in a ? a.axis === 'x' : k === 'xAxis',
          min = a.min ?? 0
        const sign = (m.frame || aux) && a.farSide ? -1 : 1
        const other = h ? Y : X
        return (
          <>
            <OffsetFields
              fields={fields}
              p={[...path, 'title']}
              value={a.title}
              label={tr('축 제목')}
              fs={fs}
              dx={h ? -fs * 0.62 : -sign * fs * 0.87}
              dy={h ? sign * fs * 0.82 : fs * 0.43}
            />
            {num([...path, 'min'], tr('최솟값'), 0, -1e6, a.max - 0.0001, 0.0001)}
            {num([...path, 'max'], tr('최댓값'), a.max, min + 0.0001, 1e6, 0.0001)}
            {'unit' in a ? (
              num([...path, 'unit'], tr('한 단위 길이'), a.unit, 0.0001, 500, 0.0001)
            ) : (
              <>
                <p className="science-help">
                  {tr('보조축은 그래프 크기에 맞춰집니다. 곡선의 눈금 기준을 선택하면 좌표가 해당 단위로 변환됩니다.')}
                </p>
                {num([...path, 'offset'], tr('테두리와 간격'), 0, -1200, 1200)}
              </>
            )}
            {'unit' in a && !m.frame && (
              <>
                <Pick
                  label={tr('교차 위치')}
                  value={a.crossAt === undefined ? 'zero' : typeof a.crossAt === 'number' ? 'value' : a.crossAt}
                  options={[
                    ['zero', tr('0 기준')],
                    ['min', tr('최솟값 ({0})', (other.min ?? 0))],
                    ['max', tr('최댓값 ({0})', other.max)],
                    ['value', tr('직접 입력')],
                  ]}
                  change={(v) => {
                    if (v === 'zero') clear([...path, 'crossAt'])
                    else if (v === 'value') set([...path, 'crossAt'], crossingValue(a, other))
                    else set([...path, 'crossAt'], v)
                  }}
                />
                {typeof a.crossAt === 'number' &&
                  num([...path, 'crossAt'], h ? tr('세로축에서의 값') : tr('가로축에서의 값'), 0, -1e9, 1e9, 0.001)}
                <p className="science-help">
                  {tr('{0}의 어느 값에서 만날지 정합니다. 파란 손잡이를 끌어 옮기세요. Shift로 눈금에 맞추고 Ctrl/⌘로 자유롭게 옮깁니다.', h ? tr('세로축') : tr('가로축'))}
                </p>
              </>
            )}
            {(aux || m.frame) && (
              <>
                {toggle([...path, 'farSide'], h ? tr('위쪽 축') : tr('오른쪽 축'))}
                {!aux && toggle([...path, 'mirrorTicks'], tr('맞은편에도 눈금 표시'))}
              </>
            )}
            {toggle([...path, 'reverse'], tr('축 방향 뒤집기'))}
            {toggle([...path, 'arrow'], tr('화살촉'), !m.frame && !aux)}
            {toggle([...path, 'hidden'], tr('축 숨기기'))}
            <Toggle
              label={tr('축 생략 기호')}
              checked={a.breakAt !== undefined}
              onChange={(on) =>
                on ? set([...path, 'breakAt'], min + 0.12 * (a.max - min)) : clear([...path, 'breakAt'])
              }
            />
            {a.breakAt !== undefined && (
              <>
                {choose(
                  [...path, 'breakStyle'],
                  tr('생략 기호 모양'),
                  { wave: tr('축에 물결'), slashes: tr('빗금'), across: tr('그래프 전체 물결') },
                  'wave',
                )}
                {num([...path, 'breakAt'], tr('생략 위치'), a.breakAt, min, a.max, 0.001)}
                {num(
                  [...path, 'breakSize'],
                  tr('생략 기호 크기'),
                  fs * (a.breakStyle === 'across' ? 0.52 : 0.47),
                  0.1,
                  100,
                )}
                {a.breakStyle === 'across' && (
                  <>
                    {num([...path, 'breakWaves'], tr('물결 개수'), 6, 1, maxBreakWaves, 1)}
                    {num([...path, 'breakSpan'], tr('생략선 길이 (%)'), 100, 5, 100, 0.5)}
                    <p className="science-help">
                      {tr('물결을 끌어 위치를 바꾸고 양쪽 손잡이로 높이와 개수를 조절하세요. 눈금 값은 유지됩니다.')}
                    </p>
                  </>
                )}
              </>
            )}
            {num([...path, 'strokeWidth'], tr('축 굵기'), 1.08, 0, 20)}
            {(!m.frame || aux) && (
              <p className="science-help">{tr('0으로 두면 축선만 사라지고 눈금과 화살촉은 남습니다.')}</p>
            )}
            {num([...path, 'headSize'], tr('화살촉 크기'), fs * 0.56, 0.1, 100)}
            {num([...path, 'tickWidth'], tr('눈금 굵기'), 0.98, 0.1, 15)}
            {num([...path, 'tickLength'], tr('눈금 길이'), fs * 0.36, 0, 100)}
            <div className="science-row">
              <button
                onClick={() => {
                  const at = +((a.max + min) / 2).toPrecision(5)
                  const ticks = [...(a.ticks ?? []), { at, label: { text: String(at) } }]
                  const next = structuredClone(m)
                  if (aux) next.aux![i].ticks = ticks
                  else next[h ? 'xAxis' : 'yAxis'].ticks = ticks
                  selectPart('ticks:' + k + ':' + (ticks.length - 1), next)
                }}
              >
                <Plus />
                {tr('눈금 추가')}
              </button>
              <button onClick={() => set([...path, 'ticks'], axisTicks(a, 5))}>{tr('5등분 눈금으로 교체')}</button>
            </div>
            {aux && drop(tr('보조축'))}
          </>
        )
      }
      case 'ticks':
      case 'auxTick': {
        const aux = part.kind === 'auxTick',
          k = aux ? 'aux:' + i : part.axis
        const p = aux ? ['aux', i, 'ticks', j] : [part.axis, 'ticks', i]
        const a = aux ? m.aux![i] : m[part.axis],
          t = a.ticks![aux ? j : i],
          h = 'axis' in a ? a.axis === 'x' : k === 'xAxis'
        const sign = (aux || m.frame) && a.farSide ? -1 : 1
        return (
          <>
            {num([...p, 'at'], tr('눈금 값'), t.at, -1000000, 1000000, 0.001)}
            <ReadingFields props={props} path={p} tick={t} />
            {num([...p, 'length'], tr('눈금 길이'), a.tickLength ?? fs * 0.36, 0, 100)}
            {choose([...p, 'side'], tr('눈금 방향'), {
              both: tr('양쪽'),
              positive: h ? tr('위쪽') : tr('오른쪽'),
              negative: h ? tr('아래쪽') : tr('왼쪽'),
            })}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              value={t.label}
              label={tr('눈금 표기')}
              fs={fs}
              dx={h ? 0 : -sign * fs * 0.77}
              dy={h ? sign * fs * 0.71 : 0}
            />
            {drop(tr('눈금'), k)}
          </>
        )
      }
      case 'series':
      case 'knots':
      case 'probes':
      case 'steps':
        if (m.series[i].kind === 'steps')
          return <StepFields {...props} i={i} j={kind === 'series' ? undefined : j} />
        return <SignalTraceFields {...props} i={i} j={kind === 'series' ? undefined : j} />
      case 'insets': {
        const q = m.insets![i],
          p = ['insets', i]
        return (
          <>
            <p className="science-help">
              {tr('점선 테두리로 원본 범위를, 실선 테두리로 확대창을 조절합니다. 점을 끌면 두 그래프가 함께 바뀝니다.')}
            </p>
            {num([...p, 'xMin'], tr('X 시작'), q.xMin, -1e6, q.xMax - 0.000001, 0.000001)}
            {num([...p, 'xMax'], tr('X 끝'), q.xMax, q.xMin + 0.000001, 1e6, 0.000001)}
            {num([...p, 'yMin'], tr('Y 시작'), q.yMin, -1e6, q.yMax - 0.000001, 0.000001)}
            {num([...p, 'yMax'], tr('Y 끝'), q.yMax, q.yMin + 0.000001, 1e6, 0.000001)}
            {num([...p, 'width'], tr('창 너비'), q.width, 1, 5000)}
            {num([...p, 'height'], tr('창 높이'), q.height, 1, 5000)}
            {choose(
              [...p, 'connector'],
              tr('확대 표시'),
              { arrow: tr('화살표'), line: tr('연결선'), none: tr('연결 없음') },
              'arrow',
            )}
            {q.connector !== 'none' && num([...p, 'bend'], tr('굽힘'), 0, -1000, 1000)}
            {num([...p, 'strokeWidth'], tr('테두리 굵기'), fs * 0.061, 0.05, 20, 0.05)}
            {toggle([...p, 'hideSource'], tr('원본 테두리 숨김'))}
            {toggle([...p, 'hideAxes'], tr('확대창 축 숨김'))}
            {drop(tr('확대도'))}
          </>
        )
      }
      case 'guides':
        return (
          <>
            <MeasurementFields
              fields={fields}
              p={['guides', i]}
              value={m.guides![i]}
              fs={fs}
              position={(a) => a}
              ids={[]}
            />
            {drop(tr('보조선'))}
          </>
        )
      case 'bands': {
        const p = ['bands', i],
          b = m.bands![i]
        return (
          <>
            {choose([...p, 'axis'], tr('기준축'), { x: tr('가로축'), y: tr('세로축') })}
            {num([...p, 'start'], tr('시작'), b.start, -1500, b.end - 0.001, 0.001)}
            {num([...p, 'end'], tr('끝'), b.end, b.start + 0.001, 1500, 0.001)}
            {text([...p, 'fill'], tr('영역 색'), '#dadada')}
            <OffsetFields fields={fields} p={[...p, 'label']} value={b.label} label={tr('구간 표기')} fs={fs} />
            {drop(tr('강조 구간'))}
          </>
        )
      }
      case 'grid': {
        const g = m.grid!
        return (
          <>
            {num(['grid', 'left'], tr('왼쪽'), g.left, -1500, g.right - 0.01, 0.01)}
            {num(['grid', 'right'], tr('오른쪽'), g.right, g.left + 0.01, 1500, 0.01)}
            {num(['grid', 'bottom'], tr('아래쪽'), g.bottom, -1500, g.top - 0.01, 0.01)}
            {num(['grid', 'top'], tr('위쪽'), g.top, g.bottom + 0.01, 1500, 0.01)}
            {num(['grid', 'strokeWidth'], tr('격자 굵기'), 0.9, 0.1, 20)}
            {(['columns', 'rows'] as const).map((k) => {
              const axis = k === 'columns' ? X : Y
              return (
                <Toggle
                  key={k}
                  label={k === 'columns' ? tr('세로 격자') : tr('가로 격자')}
                  checked={g[k]?.length !== 0}
                  onChange={(v) =>
                    set(
                      ['grid', k],
                      v ? (axis.ticks?.length ? axis.ticks : axisTicks(axis, 5)).map((t) => t.at) : [],
                    )
                  }
                />
              )
            })}
            <div className="science-row">
              <button
                onClick={() =>
                  set(['grid'], {
                    ...g,
                    columns: X.ticks?.map((t) => t.at) ?? [],
                    rows: Y.ticks?.map((t) => t.at) ?? [],
                  })
                }
              >
                {tr('현재 눈금 위치에 맞추기')}
              </button>
            </div>
            {drop(tr('격자선'))}
          </>
        )
      }
    }
  }
  return (
    <>
      <Section name={signalName(m)}>
        <Pick label={tr('편집할 부분')} options={options} value={key} change={(v) => selectPart(v)} />
        <PlotLinkFields mark={m} focus={key} change={fields.change} />
        {extras}
      </Section>
      <Section name={title} key={key}>
        {panel()}
      </Section>
    </>
  )
}
