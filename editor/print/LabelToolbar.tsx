import { LabelAlignment, type Alignment } from './LabelAlignment'
import { createPortal } from 'react-dom'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Check, Italic, Subscript, Superscript, X } from 'lucide-react'
import type { LabelStyle } from '../../src/print/label-format'
import { draw, drawingElement } from '../render'

const rows = [
  ['그리스 문자', 'α β γ δ ε θ λ μ ν ρ σ τ φ ω'],
  ['대문자', 'Γ Δ Θ Λ Σ Φ Ψ Ω'],
  ['수학 기호', '° ± − × ÷ ≈ ≠ ≤ ≥ ∞ √ π ∠ ⊥'],
  ['화살표', '← → ↔ ↑ ↓ ⇒ ⇌ ⟶'],
  ['도판 표기', '㉠ ㉡ ㉢ ㉣ ㉤ Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ ⓐ ⓑ ⓒ'],
]
function Typeset({ value, math }: { value: string; math: boolean }) {
  const holder = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let disposed = false
    // Render only the edited line. Debounce keystrokes and never mutate the
    // original figure or its undo history to show the formatted result.
    const timer = setTimeout(async () => {
      const text = value.split('\n')[0]
      if (!text || text.length > 240) return
      const w = 260,
        h = math ? 55 : 36
      try {
        const result = await draw({
          figureVersion: 1,
          page: { width: w, height: h },
          marks: [
            math
              ? { type: 'drawingGuide', x: w / 2, y: h / 2, fontSize: 20, formula: { text } }
              : {
                  type: 'text',
                  encode: {
                    update: {
                      x: { value: w / 2 },
                      y: { value: h / 2 },
                      text: { value: text },
                      fontSize: { value: 20 },
                      align: { value: 'center' },
                      baseline: { value: 'middle' },
                    },
                  },
                },
          ],
        })
        if (!disposed && holder.current) holder.current.replaceChildren(drawingElement(result.svg, new Set()))
      } catch {
        if (!disposed) holder.current?.replaceChildren()
      }
    }, 60)
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [value, math])
  return <div ref={holder} className="math-sample" aria-label="수식 미리보기" style={{ height: math ? 55 : 36 }} />
}
type Props = {
  host: HTMLElement
  field: RefObject<HTMLTextAreaElement | null>
  value: string
  print: boolean
  math: boolean
  format: (k: LabelStyle) => void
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
  print,
  math,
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
  const showSample = print && value.length <= 240 && value.trim() !== '' && (math || /[_^*]/.test(value))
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
  }, [host, field])
  return createPortal(
    <div
      ref={toolbar}
      role="toolbar"
      aria-label="라벨 서식"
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
                <button type="button" key={c} title={c + ' 삽입'} onClick={() => put(c)}>
                  {c}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {showSample && !symbols && <Typeset value={value} math={math} />}
      <div className="format-actions">
        {align && (
          <>
            <LabelAlignment value={align} change={changeAlign} inline />
            <i />
          </>
        )}
        {print && (
          <>
            <button type="button" aria-label="기울임" title="기울임 (⌘ / Ctrl I)" onClick={() => format('italic')}>
              <Italic />
            </button>
            <button
              type="button"
              aria-label="아래 첨자"
              title="아래 첨자 (⌘ / Ctrl ,)"
              onClick={() => format('sub')}
            >
              <Subscript />
            </button>
            <button type="button" aria-label="위 첨자" title="위 첨자 (⌘ / Ctrl .)" onClick={() => format('sup')}>
              <Superscript />
            </button>
          </>
        )}
        {math && (
          <>
            <button
              type="button"
              className="frac-button"
              aria-label="분수 삽입"
              title="분수 · Tab으로 분자와 분모 이동"
              onClick={() => format('fraction')}
            >
              <span>a</span>
              <span>b</span>
            </button>
            <button
              type="button"
              className="vector-button"
              aria-label="벡터 삽입"
              title="벡터 표기"
              onClick={() => format('vector')}
            >
              v
            </button>
          </>
        )}
        <button
          type="button"
          className="symbol-button"
          aria-label="기호 삽입"
          title="그리스 문자와 기호"
          aria-expanded={symbols}
          onClick={() => toggle(!symbols)}
        >
          Ω
        </button>
        <i />
        <button
          type="button"
          title="라벨 수정 취소 (Esc)"
          aria-label="라벨 수정 취소"
          onClick={() => finish(false)}
        >
          <X />
        </button>
        <button
          type="button"
          title="라벨 수정 완료 (Enter)"
          aria-label="라벨 수정 완료"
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
