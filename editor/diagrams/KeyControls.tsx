import { changeTrack, trackWidth, type RouteStroke } from '../../src/graphics/route-stroke'
import { PatternFields } from '../drawing/PatternFields'
import { Plus, ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import { SelectControl, Toggle } from '../properties/DialFields'
import type { LegendSymbol, SymbolLegendMark } from '../../src/diagrams/key-types'
import { keyLayout, legendSymbols } from '../../src/diagrams/key-geometry'
import { addKeyEntry, keyPart, keySheet, moveKeyEntry, removeKeyPart } from '../../src/diagrams/key-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import { Section, Numeric } from '../properties/PropertyControls'

export function KeyControls(props: ScienceProps<SymbolLegendMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props
  const fields = controls(props)
  const { num, text, toggle, set, clear } = fields
  const { fs, rows, spacing, indent, separatorAt, leading } = keyLayout(m)
  const key = focusPart && keyPart(m, focusPart) ? focusPart : 'legend'
  const { i, kind } = keyPart(m, key)!
  const { entry: e, symbol } = rows[i],
    p = ['entries', i]
  const options: [string, string][] = [['legend', '범례 전체']]
  for (const { entry: q } of rows) options.push(['entries:' + q.id, q.id + ' · ' + q.text.replaceAll('\n', ' ')])
  const add = (
    <div className="science-row">
      <button
        onClick={() => {
          const { next, key } = addKeyEntry(m)
          selectPart(key, next)
        }}
      >
        <Plus />
        항목 추가
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {add}
        <Spreadsheet title="기호와 설명" sheet={keySheet(m, base)} update={update} />
        <details className="science-detail">
          <summary>기호 이름</summary>
          {Object.entries(legendSymbols).map(([key, v]) => (
            <p key={key} className="science-help">
              {key} · {v}
            </p>
          ))}
        </details>
      </>
    )
  return (
    <>
      <Section name="기호와 범례">
        <Pick label="편집할 부분" value={key} options={options} change={(v) => selectPart(v)} />
        {add}
      </Section>
      {kind === 'entries' && (
        <Section key={key} name={e.id + ' · ' + legendSymbols[e.symbol]}>
          <SelectControl
            label="기호"
            value={e.symbol}
            options={Object.entries(legendSymbols).map(([value, label]) => ({ value, label }))}
            onChange={(next) => {
              const symbol = next as LegendSymbol
              if (symbol === 'capital') {
                set(p, { ...e, symbol, fill: '#111111', coreRatio: 0.56, strokeWidth: undefined })
              } else if (e.symbol === 'sequence' || symbol === 'sequence') {
                const { size, stroke, fill, ...rest } = e
                set(p, {
                  ...rest,
                  symbol,
                  ...(symbol === 'sequence'
                    ? { firstBadge: e.firstBadge ?? '1', lastBadge: e.lastBadge ?? '4' }
                    : {}),
                })
              } else set([...p, 'symbol'], symbol)
            }}
          />
          {e.symbol === 'capital' && num([...p, 'coreRatio'], '안쪽 점 비율', 0.56, 0, 1, 0.01)}
          {e.symbol === 'sequence' && (
            <>
              {text([...p, 'firstBadge'], '시작 번호', '1')}
              {text([...p, 'lastBadge'], '마지막 번호', '4')}
              {text([...p, 'fill'], '번호 바탕색', '#111111')}
              {text([...p, 'stroke'], '번호 글자색', '#ffffff')}
            </>
          )}
          {text([...p, 'prefix'], '앞쪽 수식')}
          {text([...p, 'text'], '설명')}
          {num(
            [...p, 'size'],
            e.symbol === 'swatch' || e.symbol === 'region'
              ? '견본 너비'
              : e.symbol === 'sequence'
                ? '번호 범위 너비'
                : '기호 크기',
            symbol,
            0.1,
            150,
          )}
          {['swatch', 'region', 'diamond', 'choiceArrows', 'document'].includes(e.symbol) &&
            num([...p, 'height'], '견본 높이', rows[i].symbolHeight, 0.1, 160)}
          {(e.symbol === 'line' || e.symbol === 'arrow') && (
            <>
              <SelectControl
                label="노선 종류"
                value={e.track ?? 'single'}
                options={[
                  { value: 'single', label: '단선' },
                  { value: 'double', label: '이중선' },
                  { value: 'rail', label: '철도' },
                ]}
                onChange={(v) =>
                  set(p, {
                    ...e,
                    ...changeTrack(
                      { ...e, strokeWidth: e.strokeWidth ?? m.strokeWidth },
                      v === 'single' ? undefined : (v as RouteStroke['track']),
                    ),
                  })
                }
              />
              {e.track === 'double' && num([...p, 'innerRatio'], '안쪽 폭 비율', 0.56, 0.05, 0.95, 0.01)}
              {e.track === 'rail' &&
                num(
                  [...p, 'tieSpacing'],
                  '침목 간격',
                  (e.strokeWidth ?? m.strokeWidth ?? trackWidth(e)) * 4.4,
                  0.2,
                  400,
                  0.1,
                )}
            </>
          )}
          {e.symbol === 'arrow' && (
            <>
              <SelectControl
                label="화살표 방향"
                value={e.arrow ?? 'end'}
                options={[
                  { value: 'end', label: '오른쪽' },
                  { value: 'start', label: '왼쪽' },
                  { value: 'both', label: '양쪽' },
                ]}
                onChange={(v) => set([...p, 'arrow'], v)}
              />
              {num([...p, 'headSize'], '화살촉 길이', symbol * 0.38, 0.1, 120)}
              {num([...p, 'headWidth'], '화살촉 폭', symbol * 0.275, 0.1, 120)}
            </>
          )}
          {e.symbol === 'letters' && (
            <>
              {text([...p, 'letters'], '문자 범위', 'A∼F')}
              {num([...p, 'mathSize'], '기호 글자 크기', e.fontSize ?? fs, 1, 120)}
            </>
          )}
          {(e.symbol === 'swatch' || e.symbol === 'region') && (
            <>
              <Numeric
                name="견본 불투명도 (%)"
                value={Math.round((e.fillOpacity ?? 1) * 100)}
                bounds={[0, 100, 1]}
                change={(value, key) => update([[[...base, ...p, 'fillOpacity'], value / 100]], key)}
              />
              <PatternFields
                fields={fields}
                path={[...p, 'pattern']}
                value={e.pattern}
                radius={Math.hypot(symbol, rows[i].symbolHeight) / 2}
              />
            </>
          )}
          {num([...p, 'fontSize'], '설명 크기', fs, 1, 120)}
          {e.prefix && num([...p, 'mathSize'], '수식 크기', e.fontSize ?? fs, 1, 120)}
          {e.symbol !== 'dot' &&
            e.symbol !== 'letters' &&
            num(
              [...p, 'strokeWidth'],
              '선 굵기',
              m.strokeWidth ?? (e.symbol === 'cross' ? symbol * 0.125 : e.track ? trackWidth(e) : 1.1),
              0,
              20,
            )}
          {[
            'letters',
            'document',
            'choiceArrows',
            'line',
            'arrow',
            'swatch',
            'region',
            'square',
            'star',
            'triangle',
            'circle',
            'capital',
            'diamond',
          ].includes(e.symbol) && text([...p, 'stroke'], '선 색', 'black')}
          {[
            'dot',
            'capital',
            'document',
            'swatch',
            'region',
            'star',
            'triangle',
            'square',
            'diamond',
            'circle',
            'into',
            'out',
          ].includes(e.symbol) &&
            text(
              [...p, 'fill'],
              '채움색',
              e.symbol === 'dot' || e.symbol === 'capital' ? 'black' : e.symbol === 'region' ? '#b3b3b3' : 'white',
            )}
          {[
            'document',
            'line',
            'arrow',
            'swatch',
            'region',
            'star',
            'circle',
            'triangle',
            'square',
            'diamond',
          ].includes(e.symbol) && (
            <Toggle
              label="점선"
              checked={!!e.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
            />
          )}
          <div className="science-row">
            <button disabled={!i} onClick={() => set(['entries'], moveKeyEntry(m, i, i - 1))}>
              <ArrowUp />
              앞으로
            </button>
            <button disabled={i === rows.length - 1} onClick={() => set(['entries'], moveKeyEntry(m, i, i + 1))}>
              <ArrowDown />
              뒤로
            </button>
            <button
              className="remove"
              disabled={rows.length === 1}
              onClick={() => selectPart('legend', removeKeyPart(m, key))}
            >
              <Trash2 />
              삭제
            </button>
          </div>
        </Section>
      )}
      <Section name="전체 배치">
        <p className="science-help">
          설명을 끌어 전체를 이동하거나, 기호 옆의 점 여섯 개를 끌어 순서를 조절하세요.
        </p>
        {text(['title'], '범례 제목')}
        {toggle(['horizontal'], '가로로 나열')}
        <Toggle
          label="범례 테두리"
          checked={!!m.frame}
          onChange={(v) => (v ? set(['frame'], {}) : clear(['frame']))}
        />
        {m.frame && (
          <>
            {m.title && toggle(['frame', 'titleOnBorder'], '제목을 테두리에 배치')}
            {num(['frame', 'paddingX'], '좌우 여백', fs * 0.45, 0, 160)}
            {num(['frame', 'paddingY'], '상하 여백', fs * 0.35, 0, 160)}
            {num(['frame', 'strokeWidth'], '테두리 굵기', m.strokeWidth ?? 1, 0, 20)}
            {text(['frame', 'fill'], '배경색', 'white')}
          </>
        )}
        {num(['spacing'], '항목 간격', spacing, 0, 300)}
        {num(['indent'], '설명 들여쓰기', indent, 0.1, 400)}
        {text(['separator'], '구분자', ':')}
        {m.separator !== '' && num(['separatorAt'], '구분자 위치', separatorAt, -100, 300)}
        {num(['fontSize'], '글자 크기', fs, 1, 120)}
        {num(['leading'], '여러 줄 높이', leading, 1, 300)}
        {num(['x'], '시작 X')}
        {num(['y'], '시작 Y')}
      </Section>
    </>
  )
}
