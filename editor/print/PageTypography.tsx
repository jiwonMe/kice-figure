import { t } from '../../src/i18n/index'
import { useState } from 'react'
import type { TypographyPreset } from '../../src/types'
import type { Update } from '../model'
import { Section } from '../properties/PropertyControls'
import { Pick } from '../properties/ScienceFields'
import { PrintSample } from './PrintSample'
import './page-typography.css'

type Options = Exclude<TypographyPreset, string>
const hangul: [string, string][] = [
  ['', t('기본 · SM중고딕')],
  ['AppleGothic', 'AppleGothic'],
  ['Pretendard Variable', 'Pretendard Variable'],
  ['KoPubWorldDotum', t('KoPubWorld돋움체')],
  ['Noto Sans KR', 'Noto Sans KR'],
  ['Malgun Gothic', t('맑은 고딕')],
]
const numbers: [string, string][] = [
  ['', t('자동 · 수식')],
  ['kice:serif', t('명조')],
  ['kice:gothic', t('한글과 같은 고딕')],
  ['kice:math', t('수식')],
  ['Latin Modern Math', 'Latin Modern Math'],
  ['Times New Roman', 'Times New Roman'],
]

function FontChoice({
  label,
  options,
  value,
  set,
}: {
  label: string
  options: [string, string][]
  value: string
  set: (v: string) => void
}) {
  const [editing, edit] = useState(false)
  const choices = options.some(([key]) => key === value)
    ? options
    : [...options, [value, value] as [string, string]]
  return (
    <>
      <Pick
        label={label}
        value={editing ? 'custom' : value}
        options={[...choices, ['custom', t('직접 입력…')]]}
        change={(next) => {
          edit(next === 'custom')
          if (next !== 'custom') set(next)
        }}
      />
      {editing && (
        <input
          autoFocus
          className="font-name"
          aria-label={t('{0} 글꼴 이름', label)}
          placeholder={t('설치한 글꼴의 영문 이름')}
          defaultValue={value.startsWith('kice:') ? '' : value}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Escape' || event.key === 'Enter') {
              event.preventDefault()
              event.stopPropagation()
              if (event.key === 'Escape') event.currentTarget.value = ''
              event.currentTarget.blur()
            }
          }}
          onBlur={(event) => {
            const font = event.currentTarget.value.trim()
            edit(false)
            if (font && font !== value) set(font)
          }}
        />
      )}
    </>
  )
}

export function PageTypography({ typography, update }: { typography?: TypographyPreset; update: Update }) {
  const current: Options = typeof typography === 'object' ? typography : { preset: 'kice-print' }
  const num = current.numberFont
  const face = typeof num === 'string' ? num : (num?.font ?? '')
  const metrics = typeof num === 'object' ? num.metrics : 'native'
  function apply(option: Partial<Options>) {
    const next = { ...current, ...option }
    if (!next.gothicFont) delete next.gothicFont
    if (!next.numberFont) delete next.numberFont
    update([[['typography'], Object.keys(next).length === 1 ? 'kice-print' : next]])
  }
  return (
    <Section name={t('도판 글꼴')}>
      <PrintSample typography={typography} />
      <FontChoice
        label={t('한글 고딕')}
        options={hangul}
        value={current.gothicFont ?? ''}
        set={(gothicFont) => apply({ gothicFont })}
      />
      <FontChoice
        label={t('숫자')}
        options={numbers}
        value={face}
        set={(font) => apply({ numberFont: font && metrics === 'print' ? { font, metrics } : font })}
      />
      {face && (
        <Pick
          label={t('숫자 장평')}
          value={metrics}
          options={[
            ['native', t('원폭 · 100%')],
            ['print', t('인쇄 · 92%')],
          ]}
          change={(next) => apply({ numberFont: next === 'native' ? face : { font: face, metrics: 'print' } })}
        />
      )}
      <p className="science-help">
        {t('숫자 설정은 눈금처럼 숫자만 있는 라벨에 적용됩니다. 설치되지 않은 글꼴은 대체 글꼴로 표시됩니다.')}
      </p>
    </Section>
  )
}
