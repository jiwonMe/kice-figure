import { t as tr } from '../../src/i18n/index'
import { Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { PeriodChartMark } from '../../src/earth/period-types'
import { periodLayout } from '../../src/earth/period-geometry'
import {
  addPeriodRow,
  makeColumn,
  makePeriod,
  moveBoundary,
  periodPart,
  periodSheet,
  removePeriodPart,
  resizeDomain,
  splitPeriod,
} from '../../src/earth/period-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { PatternFields } from '../drawing/PatternFields'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import { formatSize } from '../canvas/GripPrimitives'

export function PeriodControls(props: ScienceProps<PeriodChartMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props,
    fields = controls(props)
  const { num, set, text, toggle, change } = fields
  const id = focusPart && periodPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = periodPart(m, id)!
  const { rows, ticks, key, titleOffset, fs, sw, vertical, point, min, max, length, extent, heading } =
    periodLayout(m)
  const k = kind === 'row' || kind === 'period' ? i : 0
  const r = rows[k],
    row = r.row,
    path = ['rows', k],
    cell = r.periods[j]
  const rowName = (n: number) =>
    tr('{0}행{1}', n + 1, (rows[n].row.title?.text ? ' · ' + rows[n].row.title.text.replaceAll('\n', ' ') : ''))
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  for (const g of rows) {
    options.push(['row:' + g.i, rowName(g.i)])
    for (const c of g.periods)
      options.push([
        'period:' + g.i + ':' + c.j,
        tr('{0}행 · {1} ({2}–{3})', g.i +
          1, (c.p.label?.text.replaceAll('\n', ' ') || tr('구간 {0}', (c.j + 1))), formatSize(c.from), formatSize(c.to)),
      ])
  }
  if (m.title) options.push(['title', tr('축 이름')])
  ticks.forEach(({ t, i }) => options.push(['tick:' + i, tr('눈금 · {0}', (t.label?.text || formatSize(t.at)))]))
  if (key) options.push(['key', tr('범례')])
  const apply = ({ key, next }: { key: string; next: PeriodChartMark }) => selectPart(key, next)
  const divide = (
    <button onClick={() => apply(splitPeriod(m, k, j))}>
      <Plus />
      {tr('구간 나누기')}
    </button>
  )
  const insert = (
    <button onClick={() => apply(addPeriodRow(m, k))}>
      <Plus />{tr('행 추가')}
    </button>
  )
  const remove = (label: string, disabled = false, to = 'diagram') => (
    <div className="science-row">
      <button onClick={() => selectPart(to)}>{to === 'diagram' ? tr('전체 배치') : tr('행 편집')}</button>
      <button className="remove" disabled={disabled} onClick={() => selectPart(to, removePeriodPart(m, id))}>
        <Trash2 />
        {label}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        <Pick
          label={tr('표의 행')}
          value={String(k)}
          options={rows.map((_, n) => [String(n), rowName(n)])}
          change={(v) => selectPart('row:' + v)}
        />
        <Spreadsheet title={tr('구간과 끝값')} sheet={periodSheet(m, k, base)} update={update} />
        <p className="science-help">
          {tr('끝값을 고치면 다음 구간의 시작값이 따라갑니다. 표에서는 선택한 행만 바뀝니다.')}
        </p>
        <div className="science-row">
          {divide}
          {insert}
        </div>
      </>
    )
  function tick() {
    const q = ticks[i],
      p = ['ticks', i]
    return (
      <>
        {num([...p, 'at'], tr('위치'), q.t.at, min, max, (max - min) / 500)}
        {num([...p, 'length'], tr('눈금 길이'), q.h, 0, 130)}
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          value={q.t.label}
          label={tr('눈금 표기')}
          fs={fs}
          dx={q.offset.x}
          dy={q.offset.y}
        />
        {remove(tr('눈금 삭제'))}
      </>
    )
  }
  function band() {
    const p = [...path, 'periods', j],
      s = cell.p
    return (
      <>
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          value={s.label}
          label={tr('구간 표기')}
          fs={fs}
          circle
          leader
        />
        {s.label && toggle([...p, 'upright'], tr('세로쓰기'))}
        {s.label && num([...p, 'labelAcross'], tr('행 안의 기준점'), 0.5, 0, 1, 0.01)}
        {!cell.final && (
          <Numeric
            name={tr('경계 위치')}
            value={cell.to}
            bounds={[cell.from, r.periods[j + 1].to, (max - min) / 1000]}
            change={(v) => set(['rows'], moveBoundary(m, k, j, v, false, 0).rows, true)}
          />
        )}
        {!row.dimensions && (
          <>
            {text([...p, 'fill'], tr('채움색'), 'white')}
            <PatternFields fields={fields} path={[...p, 'pattern']} value={s.pattern} radius={cell.rect.radius} />
          </>
        )}
        <div className="science-row">
          {divide}
          {insert}
        </div>
        {remove(tr('구간 합치기'), row.periods.length === 1, 'row:' + k)}
      </>
    )
  }
  function layer() {
    const maxSpan = rows.findIndex(
      (g, n) => n > k && (g.row.title || g.row.titleFill || g.row.titleSpan || g.row.dimensions),
    )
    const limit = (maxSpan < 0 ? rows.length : maxSpan) - k
    return (
      <>
        {r.title && (
          <>
            <OffsetFields fields={fields} p={[...path, 'title']} value={row.title} label={tr('행 제목')} fs={fs} />
            {text([...path, 'titleFill'], tr('제목 바탕'), 'white')}
            {limit > 1 && num([...path, 'titleSpan'], tr('제목 병합 행 수'), 1, 1, limit, 1)}
          </>
        )}
        {r.title || !heading || row.dimensions ? toggle([...path, 'dimensions'], tr('양쪽 화살표로 표시')) : null}
        {row.dimensions && num([...path, 'headSize'], tr('화살촉 길이'), r.head, 0.1, 50)}
        {num([...path, 'thickness'], tr('행 두께'), row.thickness, 0.1, 600)}
        <Pick
          label={tr('구간 선택')}
          value=""
          options={[
            ['', tr('구간 선택…')],
            ...r.periods.map(({ p, j }): [string, string] => [String(j), p.label?.text || tr('구간 {0}', (j + 1))]),
          ]}
          change={(v) => v && selectPart('period:' + k + ':' + v)}
        />
        <div className="science-row">
          {divide}
          {insert}
        </div>
        {remove(tr('행 삭제'), rows.length === 1)}
      </>
    )
  }
  function addTick() {
    const at = (min + max) / 2
    selectPart('tick:' + ticks.length, {
      ...m,
      ticks: [...(m.ticks ?? []), { at, label: { text: formatSize(at) } }],
    })
  }
  function addKey() {
    selectPart(
      'key',
      m.key
        ? undefined
        : {
            ...m,
            key: {
              ...point(length - fs * 3, extent + fs * 1.17),
              width: fs * 1.57,
              height: fs * 0.93,
              label: { text: '결층' },
              pattern: { kind: 'hatch', spacing: fs * 0.29, angle: 0 },
            },
          },
    )
  }
  function diagram() {
    return (
      <>
        <p className="science-help">
          {tr('경계를 드래그하면 이웃한 칸이 함께 바뀝니다. 속이 찬 점은 공유 경계입니다. Shift를 누르고 끌면 한 행만 옮깁니다.')}
        </p>
        <div className="science-row">
          {insert}
          <button onClick={addTick}>
            <Plus />
            {tr('눈금')}
          </button>
          <button onClick={addKey}>{key ? tr('범례 편집') : tr('범례 추가')}</button>
        </div>
        <OffsetFields
          fields={fields}
          p={['title']}
          value={m.title}
          label={tr('축 이름')}
          fs={fs}
          dx={titleOffset.x}
          dy={titleOffset.y}
        />
        <Toggle
          label={tr('세로 시간축')}
          checked={vertical}
          onChange={(on) => {
            const c = point(length / 2, extent / 2)
            change({
              ...m,
              vertical: on,
              x: m.x + c.x - c.y,
              y: m.y + c.y - c.x,
              ...(m.key ? { key: { ...m.key, x: m.key.y, y: m.key.x } } : {}),
            })
          }}
        />
        {num(['length'], tr('시간축 길이'), length, 1, 2500)}
        {num(['heading'], tr('제목 칸 크기'), heading, 0, 300)}
        <Numeric
          name={tr('시작값')}
          value={min}
          bounds={[Math.min(-5000, min), max - 0.001, 0.001]}
          change={(v) => set([], resizeDomain(m, v, max), true)}
        />
        <Numeric
          name={tr('끝값')}
          value={max}
          bounds={[min + 0.001, Math.max(5000, max), 0.001]}
          change={(v) => set([], resizeDomain(m, min, v), true)}
        />
        <details className="science-detail">
          <summary>{tr('예시 배치로 교체')}</summary>
          <div className="science-row">
            {(
              [
                [tr('지질 시대'), makePeriod],
                [tr('연대 기둥'), makeColumn],
              ] as const
            ).map(([name, f]) => {
              const c = point(length / 2, extent / 2)
              return (
                <button key={name} onClick={() => selectPart('diagram', f(m.x + c.x, m.y + c.y, fs / 19))}>
                  {name}
                </button>
              )
            })}
          </div>
        </details>
      </>
    )
  }
  return (
    <>
      <Section name={tr('기간표와 지질 시대')}>
        <Pick label={tr('편집 대상')} value={id} options={options} change={(v) => selectPart(v)} />
        {kind === 'period' ? (
          band()
        ) : kind === 'row' ? (
          layer()
        ) : kind === 'tick' ? (
          tick()
        ) : kind === 'key' && key ? (
          <>
            <OffsetFields
              fields={fields}
              p={['key', 'label']}
              value={key.label}
              label={tr('범례 이름')}
              fs={fs}
              dx={key.width / 2 + fs * 1.14}
            />
            {num(['key', 'width'], tr('견본 폭'), key.width, 0.1, 500)}
            {num(['key', 'height'], tr('견본 높이'), key.height, 0.1, 500)}
            {text(['key', 'fill'], tr('채움색'), 'white')}
            <PatternFields
              fields={fields}
              path={['key', 'pattern']}
              value={key.pattern}
              radius={key.rect.radius}
            />
            {remove(tr('범례 삭제'))}
          </>
        ) : (
          diagram()
        )}
      </Section>
      <Section name={tr('배치와 인쇄')} open={false}>
        {num(['x'], tr('시작 X'))}
        {num(['y'], tr('시작 Y'))}
        {num(['strokeWidth'], tr('선 굵기'), sw, 0.1, 16)}
        {num(['fontSize'], tr('글자 크기'), fs, 0.1, 100)}
      </Section>
    </>
  )
}
