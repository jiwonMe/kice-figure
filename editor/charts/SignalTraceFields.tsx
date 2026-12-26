import { t as tr } from '../../src/i18n/index'
import { PointEmphasis } from './PointEmphasis'
import { pointProjection } from '../../src/charts/plot-points'
import { monthLimits } from '../../src/charts/rainfall'
import { Toggle } from '../properties/DialFields'
import { Plus, Trash2 } from 'lucide-react'
import type { SignalPlotMark, SampleTrace, SignalPointStyle } from '../../src/charts/signal-types'
import {
  bindScale,
  appendSample,
  freezeWave,
  removeSignalPart,
  splitTrace,
  waveLimits,
} from '../../src/charts/signal-edit'
import { waveGeometry } from '../../src/charts/signal-wave'
import { between } from '../../src/graphics/diagram-vector'
import { delta } from '../../src/graphics/geometry-clip'
import { Numeric } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import type { Path } from '../model'

export function SignalTraceFields(props: ScienceProps<SignalPlotMark> & { i: number; j?: number }) {
  const { mark: m, i, j, selectPart } = props,
    s = m.series[i],
    p = ['series', i],
    fs = m.fontSize ?? 26
  const fields = controls(props),
    { clear, set, num, text, toggle } = fields
  const key = 'series:' + s.id
  const markers = s.kind === 'curve' && !!s.markersOnly
  function stroke(a: Path, w: number, dash?: number[]) {
    return (
      <>
        {num([...a, 'strokeWidth'], tr('선 굵기'), w, 0.1, 20)}
        <Toggle
          label={tr('점선')}
          checked={!!dash}
          onChange={(v) => (v ? set([...a, 'dash'], [5, 3]) : clear([...a, 'dash']))}
        />
        {dash && (
          <>
            {num([...a, 'dash', 0], tr('점선 길이'), 5, 0.1, 100)}
            {num([...a, 'dash', 1], tr('점선 간격'), 3, 0.1, 100)}
          </>
        )}
      </>
    )
  }
  function write(next: SampleTrace, k: number) {
    const series = [...m.series]
    series[i] = next
    selectPart('knots:' + next.id + ':' + k, { ...m, series })
  }
  function projections(q: SignalPointStyle, a: Path) {
    return (
      <>
        {(['xGuide', 'yGuide'] as const).map((k) => {
          const h = k === 'xGuide',
            t = [...a, k],
            g = q[k],
            name = h ? tr('가로축') : tr('세로축')
          return (
            <div key={k}>
              <Toggle
                label={tr('{0} 투영선', name)}
                checked={!!g}
                onChange={(on) => (on ? set(t, pointProjection(fs)) : clear(t))}
              />
              {g && (
                <details className="science-detail">
                  <summary>{tr('{0} 투영선 설정', name)}</summary>
                  <OffsetFields
                    p={[...t, 'label']}
                    fields={fields}
                    label={tr('{0} 눈금 표기', name)}
                    value={g.label}
                    fs={fs}
                    dx={h ? 0 : -fs * 0.74}
                    dy={h ? fs * 0.76 : 0}
                  />
                  <Toggle
                    label={tr('축까지 연결')}
                    checked={g.to === undefined}
                    onChange={(on) => (on ? clear([...t, 'to']) : set([...t, 'to'], 0))}
                  />
                  {g.to !== undefined && num([...t, 'to'], tr('끝 좌표'), 0, -1000, 1000, 0.001)}
                  {toggle([...t, 'fromAxis'], tr('축에서 점선 시작'))}
                  {num([...t, 'strokeWidth'], tr('굵기'), 0.91, 0.1, 16)}
                  <Numeric
                    name={tr('점선 길이')}
                    value={g.dash?.[0] ?? 4.5}
                    bounds={[0.1, 100, 0.1]}
                    change={(v) => set([...t, 'dash'], [v, g.dash?.[1] ?? 3], true)}
                  />
                  <Numeric
                    name={tr('점선 간격')}
                    value={g.dash?.[1] ?? 3}
                    bounds={[0.1, 100, 0.1]}
                    change={(v) => set([...t, 'dash'], [g.dash?.[0] ?? 4.5, v], true)}
                  />
                </details>
              )}
            </div>
          )
        })}
      </>
    )
  }
  if (s.kind === 'wave' && j !== undefined) {
    const probe = s.probes![j],
      a = [...p, 'probes', j],
      span = s.end - s.start
    const x = s.start + probe.at * span,
      y = waveGeometry(s).value(x)
    return (
      <>
        <div className="science-row">
          <button onClick={() => selectPart(key)}>{tr('파형 전체')}</button>
        </div>
        <p className="science-help">{tr('파형을 따라 끌어 위치를 바꿉니다. Shift를 누르면 ¼주기 단위로 이동합니다.')}</p>
        <Numeric
          name={tr('관측점 X')}
          value={x}
          bounds={[s.start, s.end, 0.0001]}
          change={(v) => set([...a, 'at'], Math.max(0, Math.min(1, (v - s.start) / span)), true)}
        />
        <p className="science-help">{tr('파형에서 계산한 Y 값은 {0}입니다.', Number(y.toPrecision(6)))}</p>
        {num([...a, 'dot'], tr('점 반지름'), 0, 0, 40)}
        <PointEmphasis props={props} point={probe} path={a} radius={probe.dot ?? 0} fill={s.stroke ?? 'black'} />
        <OffsetFields
          fields={fields}
          p={[...a, 'label']}
          label={tr('관측점 표기')}
          value={probe.label}
          fs={fs}
          dy={-fs * 0.74}
          leader
        />
        {projections(probe, a)}
        <div className="science-row">
          <button
            className="remove"
            onClick={() => selectPart(key, removeSignalPart(m, 'probes:' + s.id + ':' + j))}
          >
            <Trash2 />
            {tr('관측점 삭제')}
          </button>
        </div>
      </>
    )
  }
  if (s.kind === 'curve' && j !== undefined) {
    const month = monthLimits(m, s, j)
    const a = [...p, 'knots', j],
      q = s.knots[j],
      end = j === s.knots.length - 1
    return (
      <>
        <div className="science-row">
          <button disabled={!j} onClick={() => selectPart('knots:' + s.id + ':' + (j - 1))}>
            {tr('이전 점')}
          </button>
          <button onClick={() => selectPart(key)}>{tr('계열 전체')}</button>
          <button disabled={end} onClick={() => selectPart('knots:' + s.id + ':' + (j + 1))}>
            {tr('다음 점')}
          </button>
        </div>
        {month && (
          <p className="science-help">
            {tr('{0} · {1}월에 내린 강수량은 {2} mm입니다.', s.id, j + 1, +(q.x - month.min).toFixed(3))}
          </p>
        )}
        {num(
          [...a, 'x'],
          month ? tr('누적 강수량') : m.dataView === 'elevationProfile' ? tr('거리 (km)') : tr('X 값'),
          q.x,
          month?.min ?? -1000000,
          Math.min(month?.max ?? 1e6, 1e6),
          0.001,
        )}
        {num(
          [...a, 'y'],
          month ? tr('평균 기온') : m.dataView === 'elevationProfile' ? tr('고도 (m)') : tr('Y 값'),
          q.y,
          -1000000,
          1000000,
          0.001,
        )}
        {num([...a, 'dot'], tr('점 반지름'), s.dot ?? 0, 0, 40)}
        <PointEmphasis
          props={props}
          point={q}
          path={a}
          radius={q.dot ?? s.dot ?? 0}
          fill={s.markerFill ?? s.stroke ?? 'black'}
        />
        <OffsetFields
          fields={fields}
          p={[...a, 'label']}
          label={tr('점 표기')}
          value={q.label}
          fs={fs}
          dy={-fs * 0.74}
          leader
        />
        <p className="science-help">{tr('표기에 {x} 또는 {y}를 넣으면 좌표와 함께 값이 바뀝니다.')}</p>
        {j > 0 && toggle([...a, 'breakBefore'], tr('앞 구간과 분리'))}
        {j > 0 && q.breakBefore && (
          <>
            <Toggle
              label={tr('불연속 구간 점선')}
              checked={!!q.breakDash}
              onChange={(v) => (v ? set([...a, 'breakDash'], [4, 3]) : clear([...a, 'breakDash']))}
            />
            {q.breakDash && num([...a, 'breakWidth'], tr('연결선 굵기'), 0.92, 0.1, 12)}
          </>
        )}
        {(['in', 'out'] as const).map((k) => {
          const prev = k === 'in',
            other = s.knots[prev ? j - 1 : j + 1]
          if (!other || (prev ? q : other).breakBefore) return
          const name = prev ? tr('들어오는 접선') : tr('나가는 접선'),
            path = [...a, k]
          return (
            <div key={k}>
              <Toggle
                label={name}
                checked={!!q[k]}
                onChange={(on) => (on ? set(path, delta(between(q, other, 1 / 3), q)) : clear(path))}
              />
              {q[k] && (
                <>
                  {num([...path, 'x'], name + ' X', 0, -100, 100, 0.001)}
                  {num([...path, 'y'], name + ' Y', 0, -100, 100, 0.001)}
                </>
              )}
            </div>
          )
        })}
        {q.in && q.out && toggle([...a, 'smooth'], tr('양쪽 접선 방향 연동'))}
        {projections(q, a)}
        <div className="science-row">
          <button
            disabled={!end && s.knots[j + 1].breakBefore}
            onClick={() => write(end ? appendSample(s) : splitTrace(s, j), j + 1)}
          >
            <Plus />
            {end ? tr('끝점 추가') : tr('사이에 점 추가')}
          </button>
          <button
            className="remove"
            disabled={s.knots.length <= (s.markersOnly ? 1 : 2)}
            onClick={() => selectPart(key, removeSignalPart(m, 'knots:' + s.id + ':' + j))}
          >
            <Trash2 />{tr('점 삭제')}
          </button>
        </div>
      </>
    )
  }
  function wave() {
    if (s.kind !== 'wave') return
    const { maxSpan, minPeriod, maxDecay } = waveLimits(s)
    const margin = Math.min(0.001, (s.end - s.start) / 8)
    const addProbe = () => {
      const probes = s.probes ?? []
      const stops = [0, ...probes.map((v) => v.at).sort((a, b) => a - b), 1]
      let at = 0.5,
        gap = 0
      for (let k = 1; k < stops.length; k++) {
        const d = stops[k] - stops[k - 1]
        if (d > gap) {
          at = (stops[k] + stops[k - 1]) / 2
          gap = d
        }
      }
      const series = [...m.series]
      series[i] = { ...s, probes: [...probes, { at, dot: fs * 0.16, xGuide: {} }] }
      selectPart('probes:' + s.id + ':' + probes.length, { ...m, series })
    }
    return (
      <>
        <p className="science-help">
          {tr('마루를 끌어 진폭을, 가로 눈금을 끌어 주기를 조절합니다. 곡선 자체를 끌면 위상과 기준 높이가 바뀝니다.')}
        </p>
        {fields.choose(
          [...p, 'waveform'],
          tr('파형 종류'),
          { cosine: tr('정현파'), rectified: tr('전파 정류'), pulse: tr('반복 펄스') },
          'cosine',
        )}
        <div className="science-row">
          <button onClick={addProbe}>
            <Plus />
            {tr('관측점 추가')}
          </button>
        </div>
        {toggle([...p, 'taper'], tr('양끝에서 진폭 줄이기'))}
        {num([...p, 'amplitude'], tr('진폭'), s.amplitude, 0, 100, 0.001)}
        {num([...p, 'period'], tr('주기'), s.period, minPeriod, 200, 0.001)}
        {num([...p, 'crest'], tr('마루 X'), s.crest, -100, 100, 0.001)}
        {num([...p, 'offset'], tr('기준 높이'), 0, -100, 100, 0.001)}
        {num([...p, 'start'], tr('시작 X'), s.start, Math.max(-1000, s.end - maxSpan), s.end - margin, 0.001)}
        {num([...p, 'end'], tr('끝 X'), s.end, s.start + margin, Math.min(1000, s.start + maxSpan), 0.001)}
        {num([...p, 'decay'], tr('감쇠 계수'), 0, -Math.min(3, maxDecay), Math.min(3, maxDecay), 0.001)}
        <div className="science-row">
          <button onClick={() => set(p, freezeWave(s))}>{tr('자유 곡선으로 변환')}</button>
        </div>
      </>
    )
  }
  return (
    <>
      {wave()}
      {s.kind === 'curve' && (
        <>
          <div className="science-row">
            <button onClick={() => selectPart('knots:' + s.id + ':0')}>{tr('첫 점 선택')}</button>
            <button onClick={() => write(appendSample(s), s.knots.length)}>
              <Plus />
              {markers ? tr('점 추가') : tr('끝점 추가')}
            </button>
          </div>
          {(['x', 'y'] as const).map((k) => {
            const choices = m.aux?.filter((a) => a.axis === k) ?? []
            if (!choices.length) return null
            return (
              <Pick
                key={k}
                label={k === 'x' ? tr('가로 눈금 기준') : tr('세로 눈금 기준')}
                value={s[k === 'x' ? 'xScale' : 'yScale'] ?? ''}
                options={[
                  ['', tr('기본 축')],
                  ...choices.map((a): [string, string] => [a.id, a.id + (a.title ? ' · ' + a.title.text : '')]),
                ]}
                change={(id) => set(p, bindScale(m, s, k, id))}
              />
            )
          })}
          {s.knots.length > 1 && (
            <Toggle
              label={tr('점만 표시')}
              checked={!!s.markersOnly}
              onChange={(v) => set(p, { ...s, markersOnly: v, dot: v && !s.dot ? fs * 0.15 : s.dot })}
            />
          )}
          {num([...p, 'dot'], tr('점 반지름'), 0, 0, 40)}
          <Pick
            label={tr('점 모양')}
            value={s.marker ?? 'circle'}
            options={[
              ['circle', tr('● 원')],
              ['square', tr('■ 사각형')],
              ['triangle', tr('▲ 삼각형')],
              ['diamond', tr('◆ 마름모')],
            ]}
            change={(marker) => set(p, { ...s, marker, dot: s.dot || fs * 0.17 })}
          />
          {s.dot || s.knots.some((q) => q.dot) ? (
            <>
              {text([...p, 'markerFill'], tr('기호 채움색'), s.stroke ?? 'black')}
              {text([...p, 'markerStroke'], tr('기호 윤곽색'), s.stroke ?? 'black')}
              {num(
                [...p, 'markerWidth'],
                tr('기호 윤곽선'),
                s.markerFill || s.markerStroke ? Math.min(1, (s.dot ?? 4) * 0.22) : 0,
                0,
                20,
                0.05,
              )}
            </>
          ) : null}
        </>
      )}
      {!markers && stroke(p, m.strokeWidth ?? 2.55, s.dash)}
      {text([...p, 'stroke'], markers ? tr('점 색') : tr('선 색'), 'black')}
      {(!markers || !!s.fill) && (
        <Toggle
          label={tr('아래쪽 채우기')}
          checked={!!s.fill}
          onChange={(on) => (on ? set([...p, 'fill'], '#ddd') : clear([...p, 'fill']))}
        />
      )}
      {s.fill && (
        <>
          {text([...p, 'fill'], tr('채움색'))}
          {num([...p, 'baseline'], tr('채우기 기준'), 0, -1e6, 1e6, 0.01)}
          {fields.optional(
            [...p, 'fillSide'],
            tr('채울 범위'),
            { above: tr('기준값 이상'), below: tr('기준값 이하') },
            tr('양쪽 모두'),
          )}
        </>
      )}
      <OffsetFields
        p={[...p, 'label']}
        fields={fields}
        label={tr('계열 이름')}
        value={s.label}
        fs={fs}
        dx={fs * 0.6}
        leader
      />
      {s.label && num([...p, 'labelAt'], tr('이름 기준 위치'), 1, 0, 1, 0.001)}
      <div className="science-row">
        <button className="remove" onClick={() => selectPart('origin', removeSignalPart(m, key))}>
          <Trash2 />
          {tr('계열 삭제')}
        </button>
      </div>
    </>
  )
}
