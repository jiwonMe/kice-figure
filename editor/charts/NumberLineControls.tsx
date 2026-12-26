import { t as tr } from '../../src/i18n/index'
import { Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import { useState } from 'react'
import { numberLineLayout, valueText } from '../../src/charts/number-line-geometry'
import {
  addNumberItem,
  lineTicks,
  numberLinePart,
  numberSheet,
  removeNumberLinePart,
  zoomRange,
  type RulerItem,
} from '../../src/charts/number-line-edit'
import type { NumberLineMark } from '../../src/charts/number-line-types'
import { Section, Numeric } from '../properties/PropertyControls'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from './Spreadsheet'

const pointNames = { dot: tr('채운 점'), open: tr('빈 점'), tick: tr('큰 눈금'), minor: tr('작은 눈금') }
const spanNames = { interval: tr('구간'), bars: tr('평행선'), bracket: tr('괄호'), box: tr('상자'), arrows: tr('양쪽 화살표') }
const tips = { dot: tr('채운 점'), open: tr('빈 점'), none: tr('없음') }
export function NumberLineControls(props: ScienceProps<NumberLineMark>) {
  const { mark: m, update, base, dataTab, selectPart, focusPart } = props
  const [divisions, divide] = useState(5),
    [minor, subdivide] = useState(m.powers ? 3 : 2)
  const fields = controls(props),
    { num, choose, toggle, set, clear, change, text } = fields
  const { points, spans, fs, sw, min, max, originDelta, titleDelta, vertical } = numberLineLayout(m)
  const part = focusPart && numberLinePart(m, focusPart) ? focusPart : 'axis'
  const { kind, i } = numberLinePart(m, part)!
  if (dataTab)
    return (
      <>
        <Spreadsheet title={tr('점과 눈금')} sheet={numberSheet(m, base, 'points')} update={update} />
        <Spreadsheet title={tr('구간 위치')} sheet={numberSheet(m, base, 'spans')} update={update} />
      </>
    )
  const options: [string, string][] = [
    ['axis', tr('수직선 전체')],
    ['origin', tr('시작값')],
    ['title', tr('축 제목')],
  ]
  for (const q of points)
    options.push([
      'points:' + q.i,
      pointNames[q.kind] + ' · ' + (q.label?.text || valueText(q.point.at, m.powers)),
    ])
  for (const q of spans)
    options.push([
      'spans:' + q.i,
      spanNames[q.kind] + ' · ' + (q.span.label?.text || q.span.from + ' ~ ' + q.span.to),
    ])
  const name = options.find(([v]) => v === part)?.[1]
  const add = (mode: RulerItem) => {
    const d = (max - min) / 5
    const q = addNumberItem(m, mode, min + 2 * d, min + 3 * d, -fs * (2 + spans.length * 1.8))
    selectPart(q.part, q.mark)
  }
  const drop = (label: string) => (
    <div className="science-row">
      <button onClick={() => selectPart('axis', removeNumberLinePart(m, part))}>
        <Trash2 />
        {tr('{0} 삭제', label)}
      </button>
    </div>
  )
  const title = (
    <OffsetFields
      fields={fields}
      p={['title']}
      label={tr('축 제목')}
      value={m.title}
      fs={fs}
      dx={titleDelta.x}
      dy={titleDelta.y}
    />
  )
  const origin = (
    <OffsetFields
      fields={fields}
      p={['origin']}
      label={tr('시작값 표기')}
      value={m.origin}
      fs={fs}
      dx={originDelta.x}
      dy={originDelta.y}
    />
  )
  function panel() {
    if (kind === 'points') {
      const { point: q, mark, size, delta } = points[i],
        a = ['points', i]
      return (
        <>
          {choose([...a, 'kind'], tr('모양'), pointNames)}
          {num([...a, 'at'], m.powers ? tr('지수') : tr('위치'), 0, -1e9, 1e9, 0.001)}
          {num([...a, 'size'], mark ? tr('점 반지름') : tr('눈금 길이'), size, 0.1, 300)}
          {!mark &&
            choose(
              [...a, 'side'],
              tr('방향'),
              vertical
                ? { before: tr('왼쪽'), after: tr('오른쪽'), both: tr('양쪽') }
                : { before: tr('위쪽'), after: tr('아래쪽'), both: tr('양쪽') },
              'both',
            )}
          {q.kind !== 'dot' && q.kind && num([...a, 'strokeWidth'], tr('선 굵기'), sw, 0.05, 20, 0.05)}
          <OffsetFields
            p={[...a, 'label']}
            value={q.label}
            fields={fields}
            fs={fs}
            dx={delta.x}
            dy={delta.y}
            label={mark ? tr('점 이름') : tr('눈금 표기')}
            leader
          />
          <div className="science-row">
            <button onClick={() => set([...a, 'label'], { ...q.label, text: '{value}' })}>{tr('위치값 표시')}</button>
            {q.label && (
              <button
                onClick={() =>
                  set([...a, 'label'], {
                    ...q.label,
                    ...(vertical ? { dx: -(q.label?.dx ?? delta.x) } : { dy: -(q.label?.dy ?? delta.y) }),
                  })
                }
              >
                {tr('반대편으로')}
              </button>
            )}
          </div>
          {drop(mark ? tr('점') : tr('눈금'))}
        </>
      )
    }
    if (kind === 'spans') {
      const { span: q, h, kind: k, delta } = spans[i],
        a = ['spans', i],
        zoom = q.zoom
      return (
        <>
          {choose([...a, 'kind'], tr('구간 모양'), spanNames)}
          {num([...a, 'from'], tr('시작'), q.from, -1e9, q.to - 0.00001, 0.001)}
          {num([...a, 'to'], tr('끝'), q.to, q.from + 0.00001, 1e9, 0.001)}
          {num([...a, 'offset'], tr('축과 거리'), 0, -2000, 2000)}
          {num(
            [...a, 'thickness'],
            k === 'interval' ? tr('점 지름') : k === 'arrows' ? tr('화살촉 크기') : tr('높이'),
            h,
            0.1,
            500,
          )}
          {num([...a, 'strokeWidth'], tr('선 굵기'), sw, 0.05, 24, 0.05)}
          {k === 'box' && text([...a, 'fill'], tr('채우기'), '#ffffff')}
          {k === 'interval' && (
            <>
              {choose([...a, 'start'], tr('시작점'), tips, 'dot')}
              {choose([...a, 'end'], tr('끝점'), tips, 'open')}
            </>
          )}
          <OffsetFields
            p={[...a, 'label']}
            fields={fields}
            value={q.label}
            label={tr('구간 이름')}
            fs={fs}
            dx={delta.x}
            dy={delta.y}
          />
          <Toggle
            label={tr('일부 구간 확대 표시')}
            checked={!!zoom}
            onChange={(on) => (on ? set([...a, 'zoom'], zoomRange(q)) : clear([...a, 'zoom']))}
          />
          {zoom && (
            <>
              {num([...a, 'zoom', 'from'], tr('원래 시작'), zoom.from, -1e9, zoom.to - 0.00001, 0.001)}
              {num([...a, 'zoom', 'to'], tr('원래 끝'), zoom.to, zoom.from + 0.00001, 1e9, 0.001)}
              {num([...a, 'zoom', 'offset'], tr('원래 위치'), 0, -2000, 2000)}
              <p className="science-help">{tr('마름모를 끌어 확대할 범위를 바꾸세요.')}</p>
            </>
          )}
          {drop(tr('구간'))}
        </>
      )
    }
    if (kind === 'origin')
      return (
        <>
          {origin}
          {m.origin && drop(tr('표기'))}
        </>
      )
    if (kind === 'title')
      return (
        <>
          {title}
          {m.title && drop(tr('제목'))}
        </>
      )
    return (
      <>
        {num(['length'], tr('축 길이'), m.length, 1, 10000)}
        <Toggle
          label={tr('세로 방향')}
          checked={vertical}
          onChange={(v) => {
            const shift = m.length * (v ? 0.5 : -0.5)
            change({ ...m, x: m.x + shift, y: m.y + shift, vertical: v })
          }}
        />
        {toggle(['powers'], tr('10의 거듭제곱'))}
        {num(['min'], m.powers ? tr('최소 지수') : tr('시작값'), min, -1e9, max - 0.0001, 0.01)}
        {num(['max'], m.powers ? tr('최대 지수') : tr('끝값'), max, min + 0.0001, 1e9, 0.01)}
        {choose(['arrow'], tr('화살촉'), { end: tr('끝에만'), both: tr('양쪽'), none: tr('없음') })}
        {m.arrow !== 'none' && num(['headSize'], tr('화살촉 크기'), fs * 0.65, 0.1, 240)}
        {num(['cap'], tr('시작선 길이'), 0, 0, 240)}
        {num(['strokeWidth'], tr('선 굵기'), sw, 0.05, 32, 0.05)}
        {num(['fontSize'], tr('글자 크기'), fs, 1, 140)}
        {origin}
        {title}
      </>
    )
  }
  return (
    <>
      <Section name={tr('수직선과 구간')}>
        <Pick label={tr('편집할 부분')} options={options} value={part} change={(k) => selectPart(k)} />
        <div className="science-row">
          {(
            [
              ['dot', tr('점')],
              ['tick', tr('눈금')],
              ['interval', tr('구간')],
            ] as const
          ).map(([k, s]) => (
            <button key={k} onClick={() => add(k)}>
              <Plus />
              {s}
            </button>
          ))}
        </div>
      </Section>
      <Section name={name!} key={part}>
        {panel()}
      </Section>
      {kind === 'axis' && (
        <Section name={tr('눈금 나누기')} open={false}>
          <Numeric name={tr('구간 수')} value={divisions} bounds={[1, 100, 1]} change={divide} />
          <Numeric name={tr('한 구간의 칸 수')} value={minor} bounds={[1, 10, 1]} change={subdivide} />
          <p className="science-help">{tr('점과 구간은 유지하고 눈금만 다시 만듭니다.')}</p>
          <div className="science-row">
            <button onClick={() => change(lineTicks(m, divisions, minor))}>{tr('눈금 다시 만들기')}</button>
            <button
              onClick={() =>
                set(['points'], m.points?.filter((t) => t.kind !== 'tick' && t.kind !== 'minor') ?? [])
              }
            >
              {tr('눈금 지우기')}
            </button>
          </div>
        </Section>
      )}
    </>
  )
}
