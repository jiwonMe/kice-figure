import { t } from '../../src/i18n/index'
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
  const options: [string, string][] = [['legend', t('범례 전체')]]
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
        {t('항목 추가')}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {add}
        <Spreadsheet title={t('기호와 설명')} sheet={keySheet(m, base)} update={update} />
        <details className="science-detail">
          <summary>{t('기호 이름')}</summary>
          {Object.entries(legendSymbols).map(([key, v]) => (
            <p key={key} className="science-help">
              {key} · {t(v)}
            </p>
          ))}
        </details>
      </>
    )
  return (
    <>
      <Section name={t('기호와 범례')}>
        <Pick label={t('편집할 부분')} value={key} options={options} change={(v) => selectPart(v)} />
        {add}
      </Section>
      {kind === 'entries' && (
        <Section key={key} name={e.id + ' · ' + t(legendSymbols[e.symbol])}>
          <SelectControl
            label={t('기호')}
            value={e.symbol}
            options={Object.entries(legendSymbols).map(([value, label]) => ({ value, label: t(label) }))}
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
          {e.symbol === 'capital' && num([...p, 'coreRatio'], t('안쪽 점 비율'), 0.56, 0, 1, 0.01)}
          {e.symbol === 'sequence' && (
            <>
              {text([...p, 'firstBadge'], t('시작 번호'), '1')}
              {text([...p, 'lastBadge'], t('마지막 번호'), '4')}
              {text([...p, 'fill'], t('번호 바탕색'), '#111111')}
              {text([...p, 'stroke'], t('번호 글자색'), '#ffffff')}
            </>
          )}
          {text([...p, 'prefix'], t('앞쪽 수식'))}
          {text([...p, 'text'], t('설명'))}
          {num(
            [...p, 'size'],
            e.symbol === 'swatch' || e.symbol === 'region'
              ? t('견본 너비')
              : e.symbol === 'sequence'
                ? t('번호 범위 너비')
                : t('기호 크기'),
            symbol,
            0.1,
            150,
          )}
          {['swatch', 'region', 'diamond', 'choiceArrows', 'document'].includes(e.symbol) &&
            num([...p, 'height'], t('견본 높이'), rows[i].symbolHeight, 0.1, 160)}
          {(e.symbol === 'line' || e.symbol === 'arrow') && (
            <>
              <SelectControl
                label={t('노선 종류')}
                value={e.track ?? 'single'}
                options={[
                  { value: 'single', label: t('단선') },
                  { value: 'double', label: t('이중선') },
                  { value: 'rail', label: t('철도') },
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
              {e.track === 'double' && num([...p, 'innerRatio'], t('안쪽 폭 비율'), 0.56, 0.05, 0.95, 0.01)}
              {e.track === 'rail' &&
                num(
                  [...p, 'tieSpacing'],
                  t('침목 간격'),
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
                label={t('화살표 방향')}
                value={e.arrow ?? 'end'}
                options={[
                  { value: 'end', label: t('오른쪽') },
                  { value: 'start', label: t('왼쪽') },
                  { value: 'both', label: t('양쪽') },
                ]}
                onChange={(v) => set([...p, 'arrow'], v)}
              />
              {num([...p, 'headSize'], t('화살촉 길이'), symbol * 0.38, 0.1, 120)}
              {num([...p, 'headWidth'], t('화살촉 폭'), symbol * 0.275, 0.1, 120)}
            </>
          )}
          {e.symbol === 'letters' && (
            <>
              {text([...p, 'letters'], t('문자 범위'), 'A∼F')}
              {num([...p, 'mathSize'], t('기호 글자 크기'), e.fontSize ?? fs, 1, 120)}
            </>
          )}
          {(e.symbol === 'swatch' || e.symbol === 'region') && (
            <>
              <Numeric
                name={t('견본 불투명도 (%)')}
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
          {num([...p, 'fontSize'], t('설명 크기'), fs, 1, 120)}
          {e.prefix && num([...p, 'mathSize'], t('수식 크기'), e.fontSize ?? fs, 1, 120)}
          {e.symbol !== 'dot' &&
            e.symbol !== 'letters' &&
            num(
              [...p, 'strokeWidth'],
              t('선 굵기'),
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
          ].includes(e.symbol) && text([...p, 'stroke'], t('선 색'), 'black')}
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
              t('채움색'),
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
              label={t('점선')}
              checked={!!e.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
            />
          )}
          <div className="science-row">
            <button disabled={!i} onClick={() => set(['entries'], moveKeyEntry(m, i, i - 1))}>
              <ArrowUp />
              {t('앞으로')}
            </button>
            <button disabled={i === rows.length - 1} onClick={() => set(['entries'], moveKeyEntry(m, i, i + 1))}>
              <ArrowDown />
              {t('뒤로')}
            </button>
            <button
              className="remove"
              disabled={rows.length === 1}
              onClick={() => selectPart('legend', removeKeyPart(m, key))}
            >
              <Trash2 />
              {t('삭제')}
            </button>
          </div>
        </Section>
      )}
      <Section name={t('전체 배치')}>
        <p className="science-help">
          {t('설명을 끌어 전체를 이동하거나, 기호 옆의 점 여섯 개를 끌어 순서를 조절하세요.')}
        </p>
        {text(['title'], t('범례 제목'))}
        {toggle(['horizontal'], t('가로로 나열'))}
        <Toggle
          label={t('범례 테두리')}
          checked={!!m.frame}
          onChange={(v) => (v ? set(['frame'], {}) : clear(['frame']))}
        />
        {m.frame && (
          <>
            {m.title && toggle(['frame', 'titleOnBorder'], t('제목을 테두리에 배치'))}
            {num(['frame', 'paddingX'], t('좌우 여백'), fs * 0.45, 0, 160)}
            {num(['frame', 'paddingY'], t('상하 여백'), fs * 0.35, 0, 160)}
            {num(['frame', 'strokeWidth'], t('테두리 굵기'), m.strokeWidth ?? 1, 0, 20)}
            {text(['frame', 'fill'], t('배경색'), 'white')}
          </>
        )}
        {num(['spacing'], t('항목 간격'), spacing, 0, 300)}
        {num(['indent'], t('설명 들여쓰기'), indent, 0.1, 400)}
        {text(['separator'], t('구분자'), ':')}
        {m.separator !== '' && num(['separatorAt'], t('구분자 위치'), separatorAt, -100, 300)}
        {num(['fontSize'], t('글자 크기'), fs, 1, 120)}
        {num(['leading'], t('여러 줄 높이'), leading, 1, 300)}
        {num(['x'], t('시작 X'))}
        {num(['y'], t('시작 Y'))}
      </Section>
    </>
  )
}
