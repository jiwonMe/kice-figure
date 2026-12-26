import { t as tr } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { Plus, Trash2 } from 'lucide-react'
import type { SpectrumMark } from '../../src/chemistry/spectrum-types'
import { addSpectrumPart, removeSpectrumPart, spectrumPart } from '../../src/chemistry/spectrum-edit'
import { spectrumLayout } from '../../src/chemistry/spectrum-geometry'
import { scienceSheet } from '../../src/science-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

type Props = ScienceProps<SpectrumMark>
function Data({ mark, base, update }: Props) {
  const { value } = spectrumLayout(mark)
  return (
    <>
      <Spreadsheet
        title={tr('스펙트럼 띠')}
        update={update}
        sheet={scienceSheet(
          mark.rows,
          [...base, 'rows'],
          [
            { key: 'id', name: tr('띠'), locked: true },
            { key: 'y', name: tr('위치 Y'), numeric: true },
            { key: 'height', name: tr('높이'), numeric: true },
          ],
        )}
      />
      {!!mark.references?.length && (
        <Spreadsheet
          title={tr('기준 파장')}
          update={update}
          sheet={scienceSheet(
            mark.references,
            [...base, 'references'],
            [
              { key: 'id', name: tr('기준선'), locked: true },
              { key: 'at', name: tr('파장'), numeric: true },
            ],
            (references) => spectrumLayout({ ...mark, references }),
          )}
        />
      )}
      {mark.rows.map((row, i) => {
        if (!row.lines.length) return null
        const p = [...base, 'rows', i, 'lines']
        const list = row.lines.map((l) => ({
          ...l,
          wavelength: value(l.at),
          reference: typeof l.at === 'string' ? l.at : '',
        }))
        const sheet = scienceSheet(list, p, [
          { key: 'id', name: tr('선'), locked: true },
          { key: 'wavelength', name: tr('파장'), numeric: true },
          { key: 'reference', name: tr('연결'), locked: true },
          { key: 'width', name: tr('두께'), optional: true, numeric: true },
        ])
        return (
          <Spreadsheet
            key={row.id}
            title={tr('{0} 분광선', row.id)}
            update={update}
            sheet={{
              ...sheet,
              write: (at, matrix) => {
                const values = sheet.write(at, matrix)[0][1] as typeof list
                const lines = values.map(({ wavelength, reference, ...l }) => {
                  if (reference && value(reference) !== wavelength)
                    throw Error(tr('연결된 선은 위의 기준 파장을 바꾸세요.'))
                  return { ...l, at: reference || wavelength }
                })
                const rows = mark.rows.with(i, { ...row, lines })
                spectrumLayout({ ...mark, rows })
                return [[p, lines]]
              },
            }}
          />
        )
      })}
    </>
  )
}

export function SpectrumControls(props: Props) {
  const { mark, selectPart, focusPart, dataTab } = props
  if (dataTab) return <Data {...props} />
  const { rows, references = [], max, min, width, fontSize: fs = 26 } = mark
  const { text, num, set, toggle, choose, change } = controls(props)
  const layout = spectrumLayout(mark)
  const refOptions = references.map((r): [string, string] => [r.id, r.id + ' · ' + r.at])
  const choices: [string, string][] = []
  rows.forEach((r, i) => {
    choices.push(['row:' + r.id, tr('띠 {0}', r.id)])
    r.lines.forEach((l, j) =>
      choices.push(['line:' + i + ':' + l.id, tr('{0} · 선 {1} · {2}', r.id, l.id, layout.sections[i].lines[j].at)]),
    )
    r.ranges?.forEach((range, j) =>
      choices.push(['range:' + i + ':' + j, r.id + ' · ' + range.from + ' – ' + range.to]),
    )
  })
  references.forEach((r) => choices.push(['ref:' + r.id, tr('기준 {0} · {1}', r.id, r.at)]))
  const key = focusPart || choices[0][0]
  const sel = spectrumPart(mark, key)
  const i = sel && sel.kind !== 'reference' ? sel.i : 0
  const row = rows[i],
    p = ['rows', i],
    step = mark.step ?? (max - min) / Math.max(width, 500)
  function add(k: Parameters<typeof addSpectrumPart>[1]) {
    const { key, next } = addSpectrumPart(mark, k, i)
    selectPart(key, next)
  }
  function remove(label: string, disabled = false) {
    return (
      <div className="science-row">
        <button
          disabled={disabled}
          className="remove"
          onClick={() => selectPart('', removeSpectrumPart(mark, key))}
        >
          <Trash2 />
          {tr('{0} 삭제', label)}
        </button>
      </div>
    )
  }
  function fields() {
    if (!sel) return null
    switch (sel.kind) {
      case 'row':
        return (
          <Section name={tr('띠 {0}', row.id)}>
            {text([...p, 'label', 'text'], tr('행 이름'))}
            {choose([...p, 'kind'], tr('종류'), { absorption: tr('흡수 스펙트럼'), emission: tr('방출 스펙트럼') })}
            {num([...p, 'y'], tr('위치 Y'))}
            {num([...p, 'height'], tr('높이'), 40, 1, 200)}
            {remove(tr('띠'), rows.length === 1)}
          </Section>
        )
      case 'reference': {
        const k = ['references', sel.i],
          ref = references[sel.i]
        return (
          <Section name={tr('기준선 {0}', ref.id)}>
            {num([...k, 'at'], tr('기준 파장'), min, min, max, step)}
            {text([...k, 'label', 'text'], tr('문구'))}
            {toggle([...k, 'arrow'], tr('위쪽 화살표'))}
            {num([...k, 'strokeWidth'], tr('선 두께'), 0.9, 0.1, 9)}
            <p className="science-help">
              {tr('기준선을 지우면 연결된 분광선은 현재 위치에 남고 간격 표시가 사라집니다.')}
            </p>
            {remove(tr('기준선'))}
          </Section>
        )
      }
      case 'line': {
        const j = sel.j,
          l = row.lines[j],
          k = [...p, 'lines', j],
          sep = l.separation
        const linked = typeof l.at === 'string',
          pos = layout.sections[i].lines[j]
        const options = refOptions.filter(([id]) => id !== l.at)
        return (
          <Section name={tr('{0} · 분광선 {1}', row.id, l.id)}>
            {!!refOptions.length && (
              <Pick
                label={tr('위치 연결')}
                options={[['', tr('직접 지정')], ...refOptions]}
                value={linked ? String(l.at) : ''}
                change={(id) => {
                  const next = { ...l, at: id || pos.at }
                  if (id && id === sep?.reference) delete next.separation
                  set(k, next)
                }}
              />
            )}
            {linked ? (
              <p className="science-help">{tr('기준선과 연결된 분광선입니다. 끌면 기준선도 이동합니다.')}</p>
            ) : (
              num([...k, 'at'], tr('파장'), min, min, max, step)
            )}
            {num([...k, 'width'], tr('선 두께'), mark.lineWidth ?? 2.5, 0.1, 20)}
            {text([...k, 'label', 'text'], tr('선 이름'))}
            {!!options.length && (
              <Pick
                label={tr('간격 표시')}
                options={[['', tr('없음')], ...options]}
                value={sep?.reference ?? ''}
                change={(id) => {
                  const next = { ...l }
                  if (id) next.separation = { ...sep, reference: id, label: sep?.label ?? { text: 'Δ*λ*' } }
                  else delete next.separation
                  set(k, next)
                }}
              />
            )}
            {sep && (
              <>
                <p className="science-help">{tr('파장 차 {0}', Number(pos.measure!.delta.toPrecision(8)))}</p>
                {text([...k, 'separation', 'label', 'text'], tr('간격 문구'))}
                <Toggle
                  label={tr('절댓값 자동 표기')}
                  checked={sep.label?.text === 'auto'}
                  onChange={(v) => set([...k, 'separation', 'label', 'text'], v ? 'auto' : 'Δ*λ*')}
                />
                {num([...k, 'separation', 'dy'], tr('화살표 높이'), 0, -row.height, row.height)}
                {sep.label && num([...k, 'separation', 'label', 'dy'], tr('문구 보정'), 0, -80, 80)}
              </>
            )}
            {remove(tr('분광선'))}
          </Section>
        )
      }
      case 'range': {
        const k = [...p, 'ranges', sel.j],
          q = row.ranges![sel.j]
        const list = row.lines.map((l): [string, string] => [l.id, l.id + ' · ' + layout.value(l.at)])
        return (
          <Section name={tr('분광선 구간 {0}', (sel.j + 1))}>
            <Pick
              label={tr('시작')}
              options={list.filter(([id]) => id !== q.to)}
              value={q.from}
              change={(v) => set([...k, 'from'], v)}
            />
            <Pick
              label={tr('끝')}
              options={list.filter(([id]) => id !== q.from)}
              value={q.to}
              change={(v) => set([...k, 'to'], v)}
            />
            {text([...k, 'label', 'text'], tr('묶음 이름'))}
            {num([...k, 'height'], tr('높이'), fs * 0.8, 1, 180)}
            {remove(tr('구간'))}
          </Section>
        )
      }
    }
  }
  return (
    <>
      <Section name={tr('스펙트럼')}>
        <p className="science-help">
          {tr('선은 좌우로, 띠는 위아래로 끌어 옮깁니다. 보라색 기준선을 움직이면 연결된 파장과 간격이 함께 바뀝니다.')}
        </p>
        <Pick label={tr('선택')} value={key} options={choices} change={(s) => selectPart(s)} />
        <div className="science-row">
          <button onClick={() => add('row')}>
            <Plus />{tr('띠')}
          </button>
          <button onClick={() => add('line')}>
            <Plus />
            {tr('분광선')}
          </button>
          <button onClick={() => add('reference')}>
            <Plus />
            {tr('기준선')}
          </button>
          <button disabled={row.lines.length < 2} onClick={() => add('range')}>
            <Plus />
            {tr('구간')}
          </button>
        </div>
      </Section>
      {fields()}
      <Section name={tr('파장과 눈금')}>
        {num(['min'], tr('최솟값'), 0, min - (max - min), max - step, step)}
        {num(['max'], tr('최댓값'), 1, min + step, max + (max - min), step)}
        <Toggle
          label={tr('파장 간격 맞춤')}
          checked={!!mark.step}
          onChange={(v) => {
            if (v) set(['step'], Number(((max - min) / 100).toPrecision(6)))
            else {
              const next = { ...mark }
              delete next.step
              change(next)
            }
          }}
        />
        {mark.step && num(['step'], tr('이동 간격'), 1, (max - min) / 10000, (max - min) / 5, (max - min) / 10000)}
        {text(['title', 'text'], tr('축 제목'))}
        <div className="science-row">
          <button
            onClick={() =>
              set(
                ['ticks'],
                Array.from({ length: 5 }, (_, i) => ({
                  at: Number((min + ((max - min) * i) / 4).toPrecision(10)),
                })),
              )
            }
          >
            {tr('4등분 눈금')}
          </button>
          <button
            onClick={() => {
              const next = { ...mark }
              delete next.ticks
              change(next)
            }}
          >
            {tr('눈금 숨김')}
          </button>
        </div>
        {mark.ticks?.map((t, j) => (
          <Section name={tr('눈금 {0}', (j + 1))} open={false} key={j}>
            {num(['ticks', j, 'at'], tr('파장'), min, min, max, step)}
            {text(['ticks', j, 'text'], tr('표기'), String(t.at))}
          </Section>
        ))}
      </Section>
      <Section name={tr('배치와 인쇄')} open={false}>
        {num(['x'], tr('위치 X'))}
        {num(['y'], tr('위치 Y'))}
        {num(['width'], tr('폭'), 300, 10, 1200)}
        {num(['lineWidth'], tr('분광선 두께'), 2.5, 0.1, 15)}
        {num(['strokeWidth'], tr('테두리'), 1, 0.1, 10)}
        {num(['fontSize'], tr('글자 크기'), 26, 1, 80)}
      </Section>
    </>
  )
}
