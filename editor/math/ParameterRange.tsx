import { useState, type ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { type Parameter, type Slider, sliderError } from '../../src/math/parameters'
import { numericExpression } from '../../src/workspace/numeric-expression'
import './parameters.css'

type Props = {
  item: Parameter
  children: ReactNode
  save: (range?: Slider) => void
}
export function ParameterRange({ item, children, save }: Props) {
  const [open, show] = useState(false)
  const { slider, title } = item
  return (
    <div className="ms-parameter">
      <div className="ms-parameter-row">
        {children}
        <button
          type="button"
          aria-label={title + ' 조절 범위'}
          data-ui-hint="" aria-description={
            slider
              ? title + ' 조절 범위 · ' + slider.lo + ' ~ ' + slider.hi + ' · ' + slider.step + '씩'
              : title + '에 조절 범위 설정'
          }
          data-active={!!slider || open}
          data-property-name={title + ' 조절 범위'}
          data-property-kind="action"
          aria-expanded={open}
          onClick={() => show(!open)}
        >
          <SlidersHorizontal />
        </button>
      </div>
      {open && (
        <RangeForm
          item={item}
          cancel={() => show(false)}
          apply={(next) => {
            save(next)
            show(false)
          }}
        />
      )}
    </div>
  )
}
const titles = { lo: '최소', hi: '최대', step: '간격' }
function RangeForm({
  item,
  cancel,
  apply,
}: {
  item: Parameter
  cancel: () => void
  apply: (range?: Slider) => void
}) {
  const unit = 10 ** Math.floor(Math.log10(Math.abs(item.value) || 1))
  const [draft, update] = useState(() => ({
    lo: String(item.slider?.lo ?? +(item.value - unit).toPrecision(11)),
    hi: String(item.slider?.hi ?? +(item.value + unit).toPrecision(11)),
    step: String(item.slider?.step ?? +(unit / 100).toPrecision(11)),
  }))
  const num = (v: string) => numericExpression(v) ?? NaN
  const next = { lo: num(draft.lo), hi: num(draft.hi), step: num(draft.step) }
  const error = sliderError(next, item.value)
  return (
    <form
      className="ms-range-form"
      data-escape-local=""
      aria-label={item.title + ' 범위 설정'}
      onSubmit={(e) => {
        e.preventDefault()
        if (!error) apply(next)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          e.preventDefault()
          cancel()
        }
      }}
    >
      <div className="ms-range-fields">
        {(['lo', 'hi', 'step'] as const).map((key) => (
          <label key={key}>
            <span>{titles[key]}</span>
            <input
              type="text"
              maxLength={64}
              autoComplete="off"
              spellCheck={false}
              value={draft[key]}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => update({ ...draft, [key]: e.currentTarget.value })}
            />
          </label>
        ))}
      </div>
      <div role="status" data-error={!!error}>
        {error ?? '점을 끌 때 이 범위와 간격을 사용합니다.'}
      </div>
      <div className="ms-range-actions">
        {item.slider && (
          <button type="button" onClick={() => apply()}>
            범위 해제
          </button>
        )}
        <button type="button" onClick={cancel}>
          취소
        </button>
        <button type="submit" className="km-primary" disabled={!!error}>
          적용
        </button>
      </div>
    </form>
  )
}
