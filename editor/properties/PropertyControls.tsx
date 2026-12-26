import { t } from '../../src/i18n/index'
import { useContext, useRef, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { PropertyGroup, PropertySource, useProperty, type MixedNumbers } from './property-store'
import { TextControl } from 'dialkit'
import { AngleDial, StepButton, numberMode, type NumberMode } from './DialAccessories'
import { numericExpression } from '../../src/workspace/numeric-expression'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import './property.css'
import './inspector.css'

import { useInspector, useSection, SectionLevel } from './PropertyNavigation'
export { PropertyPanel, PropertyTools } from './PropertyNavigation'

export function Section({
  name,
  children,
  open = true,
  keepMounted = false,
  icon: Icon,
  summary,
}: {
  name: string
  children: ReactNode
  open?: boolean
  keepMounted?: boolean
  icon?: LucideIcon
  summary?: string
}) {
  const { section, expand, mounted, trigger, inspector } = useSection(open, name)
  const store = useContext(PropertySource)
  return (
    <section ref={section} className="props" data-property-section={name} data-property-value={summary}>
      <button type="button" {...trigger}>
        {Icon && <Icon className="section-icon" aria-hidden="true" />}
        {name}
        {!expand && summary && <small className="section-summary" aria-hidden="true" data-summary={summary} />}
        <ChevronDown />
      </button>
      {(mounted || keepMounted) && (
        <div className="fields">
          <PropertyGroup.Provider value={name}>
            {inspector ? (
              <PropertySource.Provider value={expand ? store : null}>
                <SectionLevel name={name}>{children}</SectionLevel>
              </PropertySource.Provider>
            ) : (
              children
            )}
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
      data-property-name={name}
      data-property-kind="text"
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
  if ([t('가로 크기'), t('너비'), t('폭')].includes(name)) return 'W'
  if ([t('세로 크기'), t('높이')].includes(name)) return 'H'
  if (name === t('가로 이동')) return 'ΔX'
  if (name === t('세로 이동')) return 'ΔY'
  if (/(^| )[XY]$/.test(name)) return name.slice(-1)
  return name
}
type Scrub = {
  x: number
  start: number
  range: [number, number, number]
  mixed?: MixedNumbers
  moved: boolean
  last: number
  key: string
}

export function Numeric({
  chip,
  dial,
  mixed: sourceMixed,
  value: raw,
  name,
  bounds: range,
  change: write,
  onGestureEnd,
  allowFraction = false,
  keyStep: sourceStep,
}: {
  value: number
  name: string
  chip?: string
  dial?: NumberMode
  mixed?: MixedNumbers
  bounds: [number, number, number]
  change: (v: number, key?: string) => void
  /** Solver-backed controls can preview movement and commit once on release. */
  onGestureEnd?: (commit: boolean) => void
  allowFraction?: boolean
  keyStep?: number
}) {
  const reveal = useProperty({
    kind: 'number',
    name,
    value: raw,
    bounds: range,
    mixed: sourceMixed,
    change: write,
  })
  // Keep normalized alpha in the document and on the property store. Convert
  // only the display, drag, expression and keyboard units at the input edge.
  const percent = /(?:불투명도|opacity)$/i.test(name) && range[0] === 0 && range[1] === 1
  const display = (n: number) => (percent ? Number((n * 100).toFixed(10)) : n)
  const store = (n: number) => Number((n / 100).toFixed(12))
  const value = display(raw)
  const bounds: typeof range = percent ? [0, 100, display(range[2])] : range
  const change: typeof write = percent ? (v, key) => write(store(v), key) : write
  const keyStep = sourceStep == null ? undefined : display(sourceStep)
  const mixed: MixedNumbers | undefined =
    percent && sourceMixed
      ? {
          range: [display(sourceMixed.range[0]), display(sourceMixed.range[1])],
          shift: (by, key) => sourceMixed.shift(store(by), key),
        }
      : sourceMixed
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
  const coordinate = (compact === 'X' || compact === 'Y') && name.length > 1 && !name.startsWith(t('위치 '))
  const paired =
    !chip &&
    !name.startsWith(t('변수 {0}', '')) &&
    !(coordinate && name.length > 5) &&
    ['X', 'Y', 'W', 'H', 'ΔX', 'ΔY'].includes(compact)
  const parse = (s: string) => numericExpression(percent ? s.replace(/[%％]\s*$/, '') : s)
  const [lo, hi, step] = scrub.current?.range ?? bounds
  const clamp = (v: number) => {
    // Inspector precision can exceed the gesture step for imported data.
    const rounded = !allowFraction && !percent && step >= 1 ? Math.round(v) : Number(v.toFixed(10))
    return Math.min(Math.max(hi, value), Math.max(Math.min(lo, value), rounded))
  }
  function sample(e: Pick<PointerEvent, 'clientX' | 'altKey' | 'shiftKey'>) {
    const s = scrub.current
    if (!s) return
    const dx = e.clientX - s.x
    if (!s.moved && Math.abs(dx) < 2) return
    s.moved = true
    const factor = e.shiftKey ? 10 : e.altKey ? 0.1 : 1
    const delta = Math.round(dx * factor) * step
    if (s.mixed) {
      if (s.last === s.start + delta) return
      s.last = s.start + delta
      s.mixed.shift(delta, s.key)
      return
    }
    const next = clamp(s.start + delta)
    if (s.last === next) return
    s.last = next
    setDraft(String(next))
    change(next, s.key)
  }
  function cancel() {
    const gesture = scrub.current
    if (!gesture) return
    if (onGestureEnd) onGestureEnd(false)
    else if (gesture.moved) {
      if (gesture.mixed) gesture.mixed.shift(0, gesture.key)
      else live.current(gesture.start, gesture.key)
    }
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
    const parsed = draft === undefined ? undefined : parse(draft)
    if (!revert.current && parsed !== undefined && (mixed || clamp(parsed) !== value)) change(clamp(parsed))
    revert.current = false
    setDraft(undefined)
  }
  const parsed = draft === undefined ? undefined : parse(draft)
  const invalid = draft !== undefined && parsed === undefined
  const panel = useInspector()
  const mode = chip || !panel || mixed ? 'plain' : (dial ?? numberMode(name, bounds))
  const ratio = Math.max(0, Math.min(1, ((parsed ?? value) - lo) / (hi - lo || 1)))
  const accessories = { name, value, bounds, change, onGestureEnd }
  const span = mixed?.range.map((n) => Number(n.toFixed(4))).join(' – ')
  return (
    <div
      className="numeric-field"
      data-property-name={name}
      data-dial={mode}
      data-property-value={
        mixed ? t('혼합') : Number(value.toFixed(4)) + (percent ? '%' : mode === 'angle' ? '°' : '')
      }
      data-inspector-field={paired ? undefined : ''}
      data-pair={paired ? compact : undefined}
      data-percent={percent || undefined}
      data-chip={chip}
      data-ui-hint={chip ? t('{0} · 드래그해 조절 · 클릭해 입력 · Shift 10배 · Alt 정밀', name) : undefined}
      data-scrub={moving || undefined}
      data-mixed={mixed ? '' : undefined}
      data-invalid={invalid || undefined}
    >
      {mode === 'slider' && (
        <span className="number-progress" aria-hidden="true" style={{ width: ratio * 100 + '%' }} />
      )}
      <span
        className="num-handle"
        data-ui-hint={
          t('{0}{1} · Shift 10배 · Alt 미세 조정{2}', name, (mixed ? t(' · {0} · 드래그하면 차이 유지 · 입력하면 같은 값 적용', span) : t(' · 좌우로 드래그')), (reveal ? t(' · 우클릭으로 도판 옆에 고정') : ''))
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
            mixed,
            moved: false,
            last: value,
            key: 'drag-number-' + performance.now(),
          }
          drag(true)
        }}
        onPointerMove={sample}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onPointerUp={(e) => {
          sample(e)
          const s = scrub.current
          if (!s) return
          scrub.current = null
          onGestureEnd?.(s.moved)
          drag(false)
          setDraft(undefined)
          if (!s.moved) {
            input.current?.focus()
            input.current?.select()
          }
        }}
      >
        <span className="num-label">{chip ?? name}</span>
        {!chip && !coordinate && compact !== name && <b aria-hidden="true">{compact}</b>}
      </span>
      {mode === 'stepper' && <StepButton {...accessories} direction={-1} />}
      <input
        ref={input}
        inputMode="decimal"
        role="spinbutton"
        aria-label={chip ? t('캔버스 {0}', name) : name}
        aria-invalid={invalid || undefined}
        aria-valuenow={value}
        aria-valuetext={mixed ? t('혼합 · {0}{1}', span, (percent ? '%' : '')) : percent ? value + '%' : undefined}
        placeholder={mixed ? (moving ? span : t('혼합')) : undefined}
        aria-valuemin={Math.min(value, lo)}
        aria-valuemax={Math.max(value, hi)}
        data-ui-hint={name}
        aria-description={
          mixed
            ? t('드래그와 방향키로 차이 유지 · 직접 입력해 같은 값 적용')
            : t('수치나 계산식 입력 · Shift 10배 · Alt 미세 조정')
        }
        spellCheck={false}
        value={
          draft ?? (mixed ? '' : String(Number(value.toFixed(focused ? 10 : chip ? (step < 0.01 ? 3 : 2) : 4))))
        }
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
            const from = (draft !== undefined ? parse(draft) : undefined) ?? value
            const jump = e.shiftKey ? 10 : e.altKey ? 0.1 : 1
            const delta =
              (e.key === 'ArrowUp' ? 1 : -1) * (keyStep ?? Math.max(step, Math.min(1, step * 10))) * jump
            if (mixed && draft === undefined) return mixed.shift(delta)
            const next = clamp(from + delta)
            change(next)
            setDraft(String(next))
          }
        }}
      />
      {percent && !/[%％]\s*$/.test(draft ?? '') && (
        <span className="number-percent" aria-hidden="true">
          %
        </span>
      )}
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
