import { t } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { Plus, Trash2 } from 'lucide-react'
import type { SignalPlotMark } from '../../src/charts/signal-types'
import { splitStep, removeStep, stepGeometry } from '../../src/charts/signal-steps'
import { removeSignalPart } from '../../src/charts/signal-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { formatSize } from '../canvas/GripPrimitives'

const joins = { axis: t('가로축까지 점선'), jump: t('높이 차이만 점선'), solid: t('실선으로 연결'), gap: t('끊기') }
export function StepFields(props: ScienceProps<SignalPlotMark> & { i: number; j?: number }) {
  const { i, j, mark: m, selectPart } = props
  const fields = controls(props),
    { num, set, clear, choose, text, toggle } = fields
  const s = m.series[i],
    p = ['series', i],
    fs = m.fontSize ?? 26
  if (s.kind !== 'steps') return null
  const { intervals } = stepGeometry(s)
  const focus = 'series:' + s.id
  const key = (n: number) => 'steps:' + s.id + ':' + n
  const delta = (m.xAxis.max - (m.xAxis.min ?? 0)) / 1000
  const y = (m.yAxis.max - (m.yAxis.min ?? 0)) / 1000
  const select = (
    <Pick
      label={t('구간 선택')}
      value={j === undefined ? '' : String(j)}
      options={[
        ['', t('계단 전체')],
        ...intervals.map(({ i, start, end }): [string, string] => [
          String(i),
          i + 1 + ' · ' + formatSize(start) + ' – ' + formatSize(end),
        ]),
      ]}
      change={(v) => selectPart(v ? key(+v) : focus)}
    />
  )
  function replace(n: number, merge: boolean) {
    if (s.kind !== 'steps') return
    const series = [...m.series]
    series[i] = merge ? removeStep(s, n) : splitStep(s, n)
    selectPart(key(merge ? Math.max(0, n - 1) : n + 1), { ...m, series })
  }
  if (j !== undefined) {
    const { item: q, start, end } = intervals[j],
      path = [...p, 'intervals', j]
    const min = m.xAxis.min ?? 0
    const range = Math.min(delta, (end - start) * 0.01)
    const high = intervals[j + 1]?.end ?? Math.max(m.xAxis.max, end + delta * 100)
    return (
      <>
        {select}
        {num(
          j ? [...p, 'intervals', j - 1, 'end'] : [...p, 'start'],
          t('구간 시작'),
          start,
          intervals[j - 1]
            ? intervals[j - 1].start + Math.min(range, (start - intervals[j - 1].start) * 0.01)
            : Math.min(start, min),
          end - range,
          range,
        )}
        {num([...path, 'end'], t('구간 끝'), end, start + range, high - Math.min(range, (high - end) * 0.01), range)}
        {num(
          [...path, 'value'],
          t('높이'),
          q.value,
          Math.min(m.yAxis.min ?? 0, q.value),
          Math.max(m.yAxis.max, q.value),
          y,
        )}
        <Toggle
          label={t('경사 구간')}
          checked={q.startValue !== undefined}
          onChange={(on) =>
            on
              ? set([...path, 'startValue'], intervals[j - 1]?.item.value ?? q.value)
              : clear([...path, 'startValue'])
          }
        />
        {q.startValue !== undefined &&
          num([...path, 'startValue'], t('시작 높이'), q.startValue, m.yAxis.min ?? 0, m.yAxis.max, y)}
        {fields.optional([...path, 'join'], t('끝 경계선'), joins, t('전체 설정'))}
        {toggle([...path, 'dashed'], t('구간을 점선으로 표시'))}
        {toggle([...path, 'project'], t('세로축에 투영'))}
        <OffsetFields
          fields={fields}
          p={[...path, 'label']}
          value={q.label}
          label={t('구간 표기')}
          fs={fs}
          dy={-fs * 0.74}
        />
        <OffsetFields
          fields={fields}
          p={[...path, 'tick']}
          value={q.tick}
          label={t('끝 눈금')}
          fs={fs}
          dy={fs * 0.71}
        />
        <div className="science-row">
          <button onClick={() => replace(j, false)}>
            <Plus />
            {t('구간 나누기')}
          </button>
          <button disabled={intervals.length < 2} className="remove" onClick={() => replace(j, true)}>
            <Trash2 />
            {t('구간 합치기')}
          </button>
        </div>
      </>
    )
  }
  return (
    <>
      {select}
      <p className="science-help">
        {t('가로선을 끌어 높이를 바꾸고 마름모를 끌어 이웃한 두 구간의 경계를 옮깁니다. Shift를 누르면 눈금 맞춤을 해제합니다.')}
      </p>
      {choose([...p, 'join'], t('경계선'), joins)}
      {toggle([...p, 'projectStart'], t('시작점에서 가로축까지'))}
      {num([...p, 'strokeWidth'], t('계단 선 굵기'), m.strokeWidth ?? 2.55, 0.1, 25)}
      {text([...p, 'stroke'], t('계단 선 색'), 'black')}
      {num([...p, 'guideWidth'], t('안내선 굵기'), 0.91, 0.1, 12)}
      <Toggle
        label={t('점선 간격 설정')}
        checked={!!s.guideDash}
        onChange={(on) => (on ? set([...p, 'guideDash'], [4.5, 3]) : clear([...p, 'guideDash']))}
      />
      {s.guideDash && (
        <>
          {num([...p, 'guideDash', 0], t('점선 길이'), 4.5, 0.1, 40)}
          {num([...p, 'guideDash', 1], t('점선 간격'), 3, 0.1, 40)}
        </>
      )}
      <OffsetFields fields={fields} p={[...p, 'label']} value={s.label} label={t('계열 이름')} fs={fs} dx={fs * 0.6} />
      <div className="science-row">
        <button onClick={() => replace(intervals.length - 1, false)}>
          <Plus />
          {t('구간 나누기')}
        </button>
        <button onClick={() => selectPart('origin', removeSignalPart(m, focus))} className="remove">
          <Trash2 />
          {t('계열 삭제')}
        </button>
      </div>
    </>
  )
}
