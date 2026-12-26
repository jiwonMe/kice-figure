import { t } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import type { VerticalTextMark } from '../../src/types'
import { verticalRows } from '../../src/print/vertical-text'
import { Section, InspectorText } from '../properties/PropertyControls'
import { controls, type ScienceProps } from '../properties/ScienceFields'

export function VerticalControls(props: ScienceProps<VerticalTextMark>) {
  const m = props.mark
  const { num, text, set, toggle, clear, optional } = controls(props)
  const { wordGap, size, leading, gap } = verticalRows(m)
  const words = Array.from(
    new Set(
      m.text
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 1),
    ),
  )
  const fonts = {
    'kice:gothic': t('고딕'),
    'kice:gothic-native': t('고딕 · 원폭'),
    'kice:serif': t('명조'),
    'kice:math': t('수식'),
  }
  return (
    <>
      <Section name={t('세로쓰기')}>
        <InspectorText
          name={t('내용')}
          value={m.text}
          change={(s) => {
            if (s.trim()) set(['text'], s, true)
          }}
        />
        {typeof m.x === 'number' && num(['x'], t('위치 X'), 0, -1e4, 1e4)}
        {typeof m.y === 'number' && num(['y'], t('위치 Y'), 0, -1e4, 1e4)}
        {optional(['font'], t('서체'), fonts, t('자동'))}
        {num(['fontSize'], t('글자 크기'), size, 1, 300)}
        {num(['lineHeight'], t('글자 간격'), leading, 0.1, 500)}
        {num(['wordGap'], t('단어 사이 여백'), wordGap, 0, 500)}
        {text(['fill'], t('글자 색상'), 'black')}
        {toggle(['parentheses'], t('괄호로 감싸기'))}
        <div className="science-row">
          <button
            onClick={() => {
              const q = { ...m }
              delete q.lineHeight
              delete q.wordGap
              set([], q)
            }}
          >
            {t('간격 자동 맞춤')}
          </button>
        </div>
      </Section>
      {!!words.length && (
        <Section name={t('가로로 유지할 단어')}>
          <div className="science-row">
            {words.map((w) => {
              const kept = new Set(m.keepTogether),
                active = kept.has(w)
              return (
                <button
                  key={w}
                  aria-pressed={active}
                  onClick={() => {
                    if (active) kept.delete(w)
                    else kept.add(w)
                    set(['keepTogether'], [...kept])
                  }}
                >
                  {w}
                </button>
              )
            })}
          </div>
          <p className="science-help">{t('약자나 숫자를 한 줄로 표시하려면 위 단어를 선택하세요.')}</p>
        </Section>
      )}
      <Section name={t('아래쪽 단위')}>
        <Toggle
          label={t('단위 표시')}
          checked={!!m.suffix}
          onChange={(v) => (v ? set(['suffix'], { text: '(m)', font: 'kice:math' }) : clear(['suffix']))}
        />
        {m.suffix && (
          <>
            {text(['suffix', 'text'], t('단위'))}
            {optional(['suffix', 'font'], t('단위 서체'), fonts, t('자동'))}
            {num(['suffix', 'fontSize'], t('단위 크기'), size, 1, 300)}
            {num(['suffix', 'gap'], t('단위 간격'), gap, 0, 500)}
          </>
        )}
      </Section>
    </>
  )
}
