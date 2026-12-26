import { t as tr } from '../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { useRef, useState } from 'react'
import type { CSSProperties, ReactNode, Ref } from 'react'
import './paint-picker.css'
import { Popover } from 'radix-ui'
import { Check, X } from 'lucide-react'

const neutral = ['#000000', '#333333', '#555555', '#777777', '#999999', '#bdbdbd', '#dedede', '#ffffff']
const byte = (n: number) => Math.round(n).toString(16).padStart(2, '0')
const named: Record<string, string> = {
  white: '#ffffff',
  black: '#000000',
  gray: '#808080',
  grey: '#808080',
  transparent: '#00000000',
}
export function parsePaint(text: string) {
  const t = text.trim().toLowerCase()
  if (t === 'none') return t
  if (Object.hasOwn(named, t)) return named[t]
  const hex = t.replace(/^#/, '')
  if (/^[a-f\d]{3,4}$/.test(hex)) return '#' + [...hex].map((c) => c + c).join('')
  if (/^[a-f\d]{6}([a-f\d]{2})?$/.test(hex)) return '#' + hex
  return undefined
}
function unpack(hex: string) {
  const rgb = hex
    .slice(1, 7)
    .match(/../g)!
    .map((h) => parseInt(h, 16) / 255)
  const [r, g, b] = rgb
  const v = Math.max(...rgb),
    d = v - Math.min(...rgb)
  const h = d === 0 ? 0 : v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d
  return {
    h: (h * 60 + 360) % 360,
    s: v ? d / v : 0,
    v,
    a: hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1,
  }
}
type Color = ReturnType<typeof unpack>
function pack({ h, s, v, a }: Color) {
  const rgb = [5, 3, 1]
    .map((n) => {
      const k = (n + h / 60) % 6
      return byte((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
    })
    .join('')
  return '#' + rgb + (a < 1 ? byte(a * 255) : '')
}
function documentColors(alpha: boolean) {
  const seen = new Set<string>()
  const area = document.querySelector('.map-studio .ms-sheet') ?? document.querySelector('.drawing')
  if (!area) return []
  for (const item of area.querySelectorAll('[stroke],[fill]')) {
    for (const key of ['stroke', 'fill']) {
      const color = parsePaint(item.getAttribute(key) ?? '')
      if (color && color !== 'none') seen.add(alpha ? color : color.slice(0, 7))
    }
    if (seen.size >= 16) break
  }
  return [...seen]
}
const clamp = (v: number) => Math.max(0, Math.min(1, v))

type Change = (v: string, key?: string) => void
type PickerProps = { initial: string; change: Change; alpha: boolean; close: () => void }

function Picker({ initial, change, alpha, close }: PickerProps) {
  const [draft, edit] = useState<string>()
  const saved = useRef(false)
  function read(text: string) {
    const hex = parsePaint(text)
    return hex && hex !== 'none' && (alpha || hex.length === 7) ? hex : undefined
  }
  const preview = draft && read(draft)
  const bad = draft !== undefined && !preview
  function commit() {
    if (preview && preview !== pack(last) && !saved.current) paint(model)
    saved.current = true
    edit(undefined)
  }
  const [last, set] = useState(() => unpack(initial))
  const model = preview ? unpack(preview) : last
  const [inks] = useState(() => documentColors(alpha))
  const gesture = useRef('')
  const color = pack(model),
    rgb = color.slice(0, 7)
  function paint(next: Partial<Color>, key?: string) {
    const merged = { ...model, ...next }
    set(merged)
    change(pack(merged), key)
  }
  function sv(e: React.PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect()
    paint(
      { s: clamp((e.clientX - b.left) / b.width), v: clamp(1 - (e.clientY - b.top) / b.height) },
      gesture.current,
    )
  }
  const swatches = (colors: string[]) => (
    <div className="swatches">
      {colors.map((c) => (
        <button
          key={c}
          data-ui-hint=""
          aria-label={c}
          aria-pressed={c === color}
          onClick={() => paint(unpack(c))}
          style={{ background: c }}
        >
          {c === color && <Check style={{ color: unpack(c).v > 0.55 ? 'black' : 'white' }} />}
        </button>
      ))}
    </div>
  )
  return (
    <>
      <div className="swatch-head">
        {tr('단색')}
        <Popover.Close aria-label={tr('색상 닫기')}>
          <X />
        </Popover.Close>
      </div>
      <div
        className="paint-pad"
        style={{ backgroundColor: 'hsl(' + model.h + ' 100% 50%)' }}
        tabIndex={0}
        aria-label={tr('채도와 밝기')}
        role="group"
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          gesture.current = 'drag-color-' + performance.now()
          sv(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) sv(e)
        }}
        onKeyDown={(e) => {
          const n = e.shiftKey ? 0.1 : 0.01
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
            paint({ v: clamp(model.v + (e.key === 'ArrowUp' ? n : -n)) })
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
            paint({ s: clamp(model.s + (e.key === 'ArrowRight' ? n : -n)) })
          else return
          e.preventDefault()
        }}
      >
        <i style={{ background: rgb, left: model.s * 100 + '%', top: (1 - model.v) * 100 + '%' }} />
      </div>
      <div className="paint-sliders">
        <b className="checker">
          <i style={{ background: color }} />
        </b>
        <div>
          <Slider
            className="paint-hue"
            aria-label={tr('색상')}
            min={0}
            max={360}
            value={model.h}
            onValueChange={(h, key) => paint({ h }, key)}
          />
          {alpha && (
            <Slider
              className="paint-alpha"
              aria-label={tr('색상 불투명도')}
              min={0}
              max={100}
              value={Math.round(model.a * 100)}
              style={{ '--ink': rgb } as React.CSSProperties}
              onValueChange={(v, key) => paint({ a: v / 100 }, key)}
            />
          )}
        </div>
      </div>
      <label className="paint-summary" data-invalid={bad || undefined}>
        <span>HEX</span>
        <input
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          aria-label={tr('색상 코드')}
          aria-invalid={bad}
          data-ui-hint={alpha ? tr('RGB, RGBA, RRGGBB 또는 RRGGBBAA') : tr('RGB 또는 RRGGBB')}
          value={draft ?? color.toUpperCase()}
          onChange={(e) => {
            saved.current = false
            edit(e.currentTarget.value)
          }}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              e.preventDefault()
              if (bad) return
              commit()
              close()
            }
          }}
          onBlur={commit}
        />
        {alpha && <span>{Math.round(model.a * 100)}%</span>}
      </label>
      {bad && (
        <small role="alert">
          {alpha
            ? tr('색상 코드를 확인하세요. 예시 #333333, #33333380')
            : tr('투명도를 제외한 3자리 또는 6자리 색상 코드를 입력하세요.')}
        </small>
      )}
      {inks.length > 0 && (
        <>
          <p>{tr('도판 색상')}</p>
          {swatches(inks)}
        </>
      )}
      <p>{tr('회색조')}</p>
      {swatches(neutral)}
    </>
  )
}

type ButtonProps = {
  label: string
  title?: string
  value: string
  change: Change
  children?: ReactNode
  className?: string
  style?: CSSProperties
  alpha?: boolean
  triggerRef?: Ref<HTMLButtonElement>
  returnFocus?: () => void
}
export function PaintButton({
  label,
  title,
  value,
  change,
  children,
  alpha = false,
  triggerRef,
  returnFocus,
  ...trigger
}: ButtonProps) {
  const [open, show] = useState(false)
  const parsed = parsePaint(value)
  const initial = parsed && parsed !== 'none' ? parsed : '#ffffff'
  return (
    <Popover.Root open={open} onOpenChange={show}>
      <Popover.Trigger {...trigger} type="button" aria-label={label} data-ui-hint="" aria-description={title ?? label} ref={triggerRef}>
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="left"
          align="start"
          collisionPadding={10}
          sideOffset={10}
          hideWhenDetached
          className="paint-picker"
          aria-label={label}
          onCloseAutoFocus={(e) => {
            if (returnFocus && (document.activeElement === document.body || document.activeElement?.closest('.paint-picker'))) {
              e.preventDefault()
              returnFocus()
            }
          }}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.target as HTMLElement).querySelector('input')?.focus({ preventScroll: true })
          }}
          onEscapeKeyDown={(e) => {
            if (e.isComposing) e.preventDefault()
          }}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <Picker
            initial={alpha ? initial : initial.slice(0, 7)}
            alpha={alpha}
            change={change}
            close={() => show(false)}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
