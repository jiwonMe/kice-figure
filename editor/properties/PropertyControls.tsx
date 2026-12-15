import { createContext, useContext, useRef, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { PropertyGroup, useProperty } from './property-store'
import { TextControl } from 'dialkit'
import { AngleDial, StepButton, numberMode, type NumberMode } from './DialAccessories'
import { numericExpression } from '../../src/workspace/numeric-expression'
import { ChevronDown } from 'lucide-react'
import './property.css'
import './inspector.css'

// Limit Alt-click to the current level. Nested sections keep their own state.
type SetExpanded = (open: boolean) => void
const Sections = createContext<Set<SetExpanded> | undefined>(undefined)
function SectionLevel({ children }: { children: ReactNode }) {
  const [sections] = useState(() => new Set<SetExpanded>())
  return <Sections.Provider value={sections}>{children}</Sections.Provider>
}

export function PropertyPanel({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <SectionLevel>
      <aside
        className={['right dialkit-root dialkit-panel-controls', className].join(' ').trim()}
        data-mode="inline"
      >
        {children}
      </aside>
    </SectionLevel>
  )
}

export function Section({ name, children, open = true }: { name: string; children: ReactNode; open?: boolean }) {
  const [expand, set] = useState(open)
  const siblings = useContext(Sections)
  useEffect(() => {
    siblings?.add(set)
    return () => {
      siblings?.delete(set)
    }
  }, [siblings])

  function toggle(next: boolean, all: boolean) {
    if (all && siblings) siblings.forEach((change) => change(next))
    else set(next)
  }
  return (
    <section className="props">
      <button
        type="button"
        onClick={(e) => toggle(!expand, e.altKey)}
        aria-expanded={expand}
        data-ui-hint={siblings ? name + ' · 클릭해 접거나 펼치기 · Alt로 같은 단계 모두 변경' : undefined}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
          e.preventDefault()
          e.stopPropagation()
          toggle(e.key === 'ArrowRight', e.altKey)
        }}
      >
        {name}
        <ChevronDown />
      </button>
      {expand && (
        <div className="fields">
          <PropertyGroup.Provider value={name}>
            {siblings ? <SectionLevel>{children}</SectionLevel> : children}
          </PropertyGroup.Provider>
        </div>
      )}
    </section>
  )
}
// The document is committed asynchronously after validation and rendering.
// DialKit's controlled textarea needs a synchronous value during that gap.
export function InspectorText({
  name,
  value,
  change,
}: {
  name: string
  value: string
  change: (v: string) => void
}) {
  useProperty({ kind: 'text', name, value, change })
  const [draft, setDraft] = useState<string>()
  const composing = useRef(false)
  return (
    <div
      className="inspector-text"
      data-inspector-field=""
      onBlur={() => {
        composing.current = false
        setDraft(undefined)
      }}
      onCompositionStart={() => {
        composing.current = true
      }}
      onCompositionEnd={(e) => {
        composing.current = false
        const text = (e.target as HTMLTextAreaElement).value
        setDraft(text)
        change(text)
      }}
    >
      <TextControl
        label={name}
        value={draft ?? value}
        onChange={(text) => {
          setDraft(text)
          if (!composing.current) change(text)
        }}
      />
    </div>
  )
}
const shortName = (name: string) => {
  if (['가로 크기', '너비', '폭'].includes(name)) return 'W'
  if (['세로 크기', '높이'].includes(name)) return 'H'
  if (['가로 이동', '세로 이동'].includes(name)) return name === '가로 이동' ? 'ΔX' : 'ΔY'
  if (/(^| )[XY]$/.test(name)) return name.slice(-1)
  return name
}
type Scrub = {
  x: number
  start: number
  range: [number, number, number]
  moved: boolean
  last: number
  key: string
}

export function Numeric({
  chip,
  dial,
  value,
  name,
  bounds,
  change,
}: {
  value: number
  name: string
  chip?: string
  dial?: NumberMode
  bounds: [number, number, number]
  change: (v: number, key?: string) => void
}) {
  const reveal = useProperty({ kind: 'number', name, value, bounds, change })
  const [draft, setDraft] = useState<string>()
  const [focused, focus] = useState(false)
  const [moving, drag] = useState(false)
  const input = useRef<HTMLInputElement>(null),
    scrub = useRef<Scrub | null>(null),
    revert = useRef(false)
  // Focus reveals extra decimal places. Select after React writes the
  // precise value, otherwise the browser collapses the selection at the end.
  useLayoutEffect(() => {
    if (focused) input.current?.select()
  }, [focused])
  const live = useRef(change)
  live.current = change
  const compact = shortName(name)
  const [lo, hi, step] = scrub.current?.range ?? bounds
  const clamp = (v: number) => {
    // Inspector precision can exceed the gesture step for imported data.
    const rounded = step >= 1 ? Math.round(v) : Number(v.toFixed(10))
    return Math.min(Math.max(hi, value), Math.max(Math.min(lo, value), rounded))
  }
  function cancel() {
    const gesture = scrub.current
    if (!gesture) return
    if (gesture.moved) live.current(gesture.start, gesture.key)
    scrub.current = null
    setDraft(undefined)
    drag(false)
  }
  useEffect(() => {
    if (!moving) return
    function key(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', cancel)
    }
  }, [moving])
  function finish() {
    focus(false)
    const parsed = draft === undefined ? undefined : numericExpression(draft)
    if (!revert.current && parsed !== undefined && clamp(parsed) !== value) change(clamp(parsed))
    revert.current = false
    setDraft(undefined)
  }
  const parsed = draft === undefined ? undefined : numericExpression(draft)
  const invalid = draft !== undefined && parsed === undefined
  const panel = useContext(Sections)
  const mode = chip || !panel ? 'plain' : (dial ?? numberMode(name, bounds))
  const ratio = Math.max(0, Math.min(1, ((parsed ?? value) - lo) / (hi - lo || 1)))
  const accessories = { name, value, bounds, change }
  return (
    <div
      className="numeric-field"
      data-dial={mode}
      data-inspector-field={['X', 'Y', 'W', 'H', 'ΔX', 'ΔY'].includes(compact) ? undefined : ''}
      data-pair={chip || name.startsWith('변수 ') ? undefined : compact}
      data-chip={chip}
      data-ui-hint={chip ? name + ' · 드래그해 조절 · 클릭해 입력 · Shift 10배 · Alt 정밀' : undefined}
      data-scrub={moving || undefined}
      data-invalid={invalid || undefined}
    >
      {mode === 'slider' && (
        <span className="number-progress" aria-hidden="true" style={{ width: ratio * 100 + '%' }} />
      )}
      <span
        className="num-handle"
        data-ui-hint={
          name + ' · 좌우로 드래그 · Shift 10배 · Alt 미세 조정' + (reveal ? ' · 우클릭으로 도판 옆에 고정' : '')
        }
        onContextMenu={
          reveal
            ? (e) => {
                e.stopPropagation()
                e.preventDefault()
                reveal()
              }
            : undefined
        }
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          e.preventDefault()
          input.current?.blur()
          e.currentTarget.setPointerCapture(e.pointerId)
          scrub.current = {
            x: e.clientX,
            start: value,
            range: bounds,
            moved: false,
            last: value,
            key: 'drag-number-' + performance.now(),
          }
          drag(true)
        }}
        onPointerMove={(e) => {
          const s = scrub.current
          if (!s) return
          const dx = e.clientX - s.x
          if (!s.moved && Math.abs(dx) < 2) return
          s.moved = true
          const factor = e.shiftKey ? 10 : e.altKey ? 0.1 : 1
          const next = clamp(s.start + Math.round(dx * factor) * step)
          if (s.last === next) return
          s.last = next
          setDraft(String(next))
          change(next, s.key)
        }}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onPointerUp={() => {
          const s = scrub.current
          if (!s) return
          scrub.current = null
          drag(false)
          setDraft(undefined)
          if (!s.moved) {
            input.current?.focus()
            input.current?.select()
          }
        }}
      >
        <span>{chip ?? name}</span>
        <b aria-hidden="true">{chip ?? compact}</b>
      </span>
      {mode === 'stepper' && <StepButton {...accessories} direction={-1} />}
      <input
        ref={input}
        inputMode="decimal"
        role="spinbutton"
        aria-label={chip ? '캔버스 ' + name : name}
        aria-invalid={invalid || undefined}
        aria-valuenow={value}
        aria-valuemin={Math.min(value, lo)}
        aria-valuemax={Math.max(value, hi)}
        data-ui-hint={name}
        aria-description="수치나 계산식 입력 · Shift 10배 · Alt 미세 조정"
        spellCheck={false}
        value={draft ?? String(Number(value.toFixed(focused ? 10 : chip ? (step < 0.01 ? 3 : 2) : 4)))}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => {
          focus(true)
          revert.current = false
        }}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') {
            e.stopPropagation()
            revert.current = true
            e.currentTarget.blur()
          }
          if (e.key === 'Enter') {
            e.preventDefault()
            if (!invalid) e.currentTarget.blur()
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            const from = (draft !== undefined ? numericExpression(draft) : undefined) ?? value
            const jump = e.shiftKey ? 10 : e.altKey ? 0.1 : 1
            const next = clamp(
              from + (e.key === 'ArrowUp' ? 1 : -1) * Math.max(step, Math.min(1, step * 10)) * jump,
            )
            change(next)
            setDraft(String(next))
          }
        }}
      />
      {mode === 'stepper' && <StepButton {...accessories} direction={1} />}
      {mode === 'angle' && (
        <>
          <span className="number-deg" aria-hidden="true">
            °
          </span>
          <AngleDial {...accessories} />
        </>
      )}
    </div>
  )
}
