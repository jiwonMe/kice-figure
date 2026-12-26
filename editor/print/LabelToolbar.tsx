import { t } from '../../src/i18n/index'
import { LabelAlignment, type Alignment } from './LabelAlignment'
import { createPortal } from 'react-dom'
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Check, Italic, Subscript, Superscript, X, Underline, TextSelect } from 'lucide-react'
import type { LabelStyle } from '../../src/print/label-format'
import type { TypographyPreset } from '../../src/types'
import { PrintSample } from './PrintSample'

const rows = [
  [t('그리스 문자'), 'α β γ δ ε θ λ μ ν ρ σ τ φ ω'],
  [t('대문자'), 'Γ Δ Θ Λ Σ Φ Ψ Ω'],
  [t('수학 기호'), '° ± − × ÷ ≈ ≠ ≤ ≥ ∞ √ π ∠ ⊥'],
  [t('화살표'), '← → ↔ ↑ ↓ ⇒ ⇌ ⟶'],
  [t('도판 표기'), '㉠ ㉡ ㉢ ㉣ ㉤ Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ ⓐ ⓑ ⓒ'],
]
type Props = {
  host: HTMLElement
  field: RefObject<HTMLTextAreaElement | null>
  value: string
  typography?: TypographyPreset
  print: boolean
  math: boolean
  table?: boolean
  format: (k: LabelStyle) => void
  decorate?: (kind: 'blank' | 'underline') => void
  put: (s: string) => void
  finish: (save: boolean) => void
  align?: Alignment
  changeAlign: (a: Alignment) => void
  symbols: boolean
  toggle: (v: boolean) => void
}

export function LabelToolbar({
  host,
  field,
  value,
  typography,
  print,
  math,
  table,
  decorate,
  format,
  put,
  finish,
  symbols,
  toggle,
  align,
  changeAlign,
}: Props) {
  const toolbar = useRef<HTMLDivElement>(null)
  const [position, set] = useState({ left: 0, top: 0 })
  const cellSample = !!decorate && (value.includes('[[') || value.includes('__'))
  const showSample =
    value.length <= 240 && value.trim() !== '' && (cellSample || (print && (math || /[_^*]/.test(value))))
  useLayoutEffect(() => {
    const bar = toolbar.current!,
      anchor = field.current!
    function place() {
      const area = host.getBoundingClientRect(),
        b = anchor.getBoundingClientRect()
      const left = Math.max(
        5,
        Math.min(area.width - bar.offsetWidth - 5, (b.left + b.right) / 2 - area.left - bar.offsetWidth / 2),
      )
      const above = b.top - area.top - 12 - bar.offsetHeight
      const top = above >= 6 ? above : Math.min(b.bottom - area.top + 12, area.height - bar.offsetHeight - 8)
      set({ left, top: Math.max(5, top) })
    }
    place()
    const observer = new ResizeObserver(place)
    for (const el of [bar, anchor, host]) observer.observe(el)
    return () => observer.disconnect()
  }, [host, field, align])
  return createPortal(
    <div
      ref={toolbar}
      role="toolbar"
      aria-label={t('라벨 서식')}
      className="text-tools"
      style={position}
      onPointerDown={(e) => {
        e.stopPropagation()
        e.preventDefault()
      }}
      onMouseDown={(e) => e.preventDefault()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
    >
      {symbols && (
        <div className="symbol-palette">
          {rows.map(([name, chars]) => (
            <div key={name} role="group" aria-label={name}>
              {chars.split(' ').map((c) => (
                <button type="button" key={c} data-ui-hint="" aria-description={t('{0} 삽입', c)} onClick={() => put(c)}>
                  {c}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {showSample && !symbols && (
        <PrintSample value={value} math={math} typography={typography} cell={cellSample} table={table} />
      )}
      <div className="format-actions">
        {align && (
          <>
            <LabelAlignment value={align} change={changeAlign} inline />
            <i />
          </>
        )}
        {decorate && (
          <>
            <button
              type="button"
              aria-label={t('선택한 글자 답란')}
              data-ui-hint="" aria-description={t('선택한 글자를 답란으로 · 다시 누르면 해제')}
              onClick={() => decorate('blank')}
            >
              <TextSelect />
            </button>
            <button
              type="button"
              aria-label={t('선택한 글자 밑줄')}
              data-ui-hint="" aria-description={t('밑줄 (⌘ / Ctrl U)')}
              onClick={() => decorate('underline')}
            >
              <Underline />
            </button>
            <i />
          </>
        )}
        {print && (
          <>
            <button type="button" aria-label={t('기울임')} data-ui-hint="" aria-description={t('기울임 (⌘ / Ctrl I)')} onClick={() => format('italic')}>
              <Italic />
            </button>
            <button
              type="button"
              aria-label={t('아래 첨자')}
              data-ui-hint="" aria-description={t('아래 첨자 (⌘ / Ctrl ,)')}
              onClick={() => format('sub')}
            >
              <Subscript />
            </button>
            <button type="button" aria-label={t('위 첨자')} data-ui-hint="" aria-description={t('위 첨자 (⌘ / Ctrl .)')} onClick={() => format('sup')}>
              <Superscript />
            </button>
          </>
        )}
        {math && (
          <>
            <button
              type="button"
              className="frac-button"
              aria-label={t('분수 삽입')}
              data-ui-hint="" aria-description={t('분수 · Tab으로 분자와 분모 이동')}
              onClick={() => format('fraction')}
            >
              <span>a</span>
              <span>b</span>
            </button>
            <button
              type="button"
              className="vector-button"
              aria-label={t('벡터 삽입')}
              data-ui-hint="" aria-description={t('벡터 표기')}
              onClick={() => format('vector')}
            >
              v
            </button>
          </>
        )}
        <button
          type="button"
          className="symbol-button"
          aria-label={t('기호 삽입')}
          data-ui-hint="" aria-description={t('그리스 문자와 기호')}
          aria-expanded={symbols}
          onClick={() => toggle(!symbols)}
        >
          Ω
        </button>
        <i />
        <button
          type="button"
          data-ui-hint="" aria-description={t('라벨 수정 취소 (Esc)')}
          aria-label={t('라벨 수정 취소')}
          onClick={() => finish(false)}
        >
          <X />
        </button>
        <button
          type="button"
          data-ui-hint="" aria-description={t('라벨 수정 완료 (Enter)')}
          aria-label={t('라벨 수정 완료')}
          className="commit-text"
          onClick={() => finish(true)}
        >
          <Check />
        </button>
      </div>
    </div>,
    host,
  )
}
