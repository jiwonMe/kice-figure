import { useRef } from 'react'
import { CornerDownLeft, Link2, LoaderCircle, RotateCcw } from 'lucide-react'
import { focusField } from './focusField'
import type { FunctionDraft } from './useFunctionDraft'
import './function.css'

const marks = [
  ['', '없음'],
  ['open', '열린 점'],
  ['closed', '닫힌 점'],
] as const
const samples = [
  ['x²', 'x^2'],
  ['sin x', 'sin(x)'],
  ['2ˣ', '2^x'],
  ['log x', 'log(x)'],
  ['√x', 'sqrt(x)'],
] as const

export function FunctionForm({ model: m, busy }: { model: FunctionDraft; busy: boolean }) {
  const input = useRef<HTMLTextAreaElement>(null)
  const { values, linked, error, dirty, creating } = m
  return (
    <form
      className="ms-function"
      aria-label={creating ? '새 함수' : '함수 편집'}
      data-escape-local=""
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Enter' && e.target === input.current) {
          e.preventDefault()
          e.stopPropagation()
          if (m.submit) void m.commit()
          return
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          if (dirty || creating) m.cancel()
          else (e.target as HTMLElement).blur()
        }
      }}
      onSubmit={(e) => {
        e.preventDefault()
        if (m.submit) void m.commit()
      }}
    >
      <label className="km-field ms-expression" data-property-name="함수식" data-property-kind="text">
        {!values.expr.includes('=') && <span>y =</span>}
        <span className="ms-expression-wrap" data-expression={values.expr}>
          <textarea
            ref={input}
            rows={1}
            aria-multiline={false}
            aria-label="함수식"
            autoCorrect="off"
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            aria-required
            placeholder="x^2 - 2"
            value={values.expr}
            disabled={busy}
            onChange={(e) => m.update({ expr: e.target.value.replace(/[\r\n]+/g, ' ') })}
          />
        </span>
      </label>
      <div className="ms-formulas" aria-label="기본 함수 선택" role="group">
        {samples.map(([label, value]) => (
          <button
            type="button"
            key={value}
            aria-label={value}
            aria-pressed={values.expr === value}
            disabled={busy}
            data-ui-hint={value + ' 식 넣기'}
            onClick={() => {
              m.update({ expr: value })
              input.current?.focus({ preventScroll: true })
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="ms-pair" role="group" aria-label="정의역">
        {(['xMin', 'xMax'] as const).map((key, i) => {
          const label = i ? '끝' : '시작',
            name = '정의역 ' + label
          return (
            <label
              className="km-field"
              key={key}
              data-property-name={name}
              data-property-kind="text"
              data-ui-hint={linked[i]?.hint ?? '숫자 또는 계산식 · 예: π/2'}
            >
              <span>{label}</span>
              {linked[i] && <Link2 />}
              <input
                aria-label={name}
                value={linked[i]?.display ?? values[key]}
                aria-description={linked[i]?.hint}
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
                readOnly={!!linked[i]}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => m.update({ [key]: e.target.value })}
              />
            </label>
          )
        })}
      </div>
      {m.inputs.length > 0 ? (
        <div className="ms-bound-links" role="group" aria-label="연결된 변수">
          {m.inputs.map(({ field, title = field, value }) => (
            <button
              type="button"
              key={field}
              disabled={busy}
              aria-label={title + ' 변수로 이동'}
              data-ui-hint={'문제의 변수로 이동 · ' + field + ' = ' + value}
              onClick={(e) => {
                const root = e.currentTarget.closest('.ms-scroll')
                focusField(
                  root?.querySelector<HTMLInputElement>(
                    '[data-variable="' + CSS.escape(field) + '"] input[role=spinbutton]',
                  ),
                  true,
                )
              }}
            >
              <Link2 aria-hidden />
              <span>{title}</span>
              <b>{value}</b>
            </button>
          ))}
        </div>
      ) : (
        linked.some(Boolean) && <p className="ms-bound-note">계산식에 연결된 끝값은 원문에서 바꿀 수 있습니다.</p>
      )}
      <div className="ms-function-ends">
        {(['startMark', 'endMark'] as const).map((key, i) => {
          const title = i ? '끝점' : '시작점'
          return (
            <div
              key={key}
              className="ms-end"
              role="group"
              aria-label={title}
              data-property-name={title}
              data-property-kind="choice"
              data-property-value={marks.find(([value]) => value === values[key])?.[1]}
            >
              <span>{title}</span>
              <div>
                {marks.map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    aria-label={title + ' ' + label}
                    data-ui-hint={title + ' · ' + label}
                    aria-pressed={values[key] === value}
                    disabled={busy}
                    onClick={() => m.update({ [key]: value })}
                  >
                    <i aria-hidden data-mark={value} />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {error && (
        <p className="ms-function-error" role="alert">
          {error}
        </p>
      )}
      {(creating || dirty) && (
        <div className="km-actions">
          {m.waiting && <LoaderCircle className="animate-spin" aria-label="계산 중" />}
          <button type="button" disabled={busy} onClick={m.cancel} data-ui-hint="변경 취소 · Esc">
            {!creating && <RotateCcw />}
            {creating ? '취소' : '되돌리기'}
          </button>
          <button className="km-primary" type="submit" disabled={!m.submit}>
            {creating ? '함수 그리기' : '함수 수정'}
            <CornerDownLeft />
          </button>
        </div>
      )}
    </form>
  )
}
