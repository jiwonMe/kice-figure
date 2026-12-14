import { useRef, useState } from 'react'
import {useProperty} from './property-store'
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
function parsePaint(text: string) {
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
function documentColors() {
  const seen = new Set<string>()
  for (const item of document.querySelectorAll('.drawing [stroke],.drawing [fill]')) {
    for (const key of ['stroke', 'fill']) {
      const color = parsePaint(item.getAttribute(key) ?? '')
      if (color && color !== 'none') seen.add(color)
    }
    if (seen.size >= 16) break
  }
  return [...seen]
}
const clamp = (v: number) => Math.max(0, Math.min(1, v))
function Picker({ initial, change }: { initial: string; change: (v: string, key?: string) => void }) {
  const [model, set] = useState(() => unpack(initial))
  const [inks] = useState(documentColors)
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
          title={c}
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
        단색
        <Popover.Close aria-label="색상 닫기">
          <X />
        </Popover.Close>
      </div>
      <div
        className="paint-pad"
        style={{ backgroundColor: 'hsl(' + model.h + ' 100% 50%)' }}
        tabIndex={0}
        aria-label="채도와 밝기"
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
          <input
            type="range"
            className="paint-hue"
            aria-label="색상"
            min={0}
            max={360}
            value={model.h}
            onChange={(e) => paint({ h: +e.target.value })}
          />
          <input
            type="range"
            className="checker paint-alpha"
            aria-label="색상 불투명도"
            min={0}
            max={100}
            value={Math.round(model.a * 100)}
            style={{ '--ink': rgb } as React.CSSProperties}
            onChange={(e) => paint({ a: +e.target.value / 100 })}
          />
        </div>
      </div>
      <div className="paint-summary">
        <span>{color.toUpperCase()}</span>
        <span>{Math.round(model.a * 100)}%</span>
      </div>
      {inks.length > 0 && (
        <>
          <p>도판 색상</p>
          {swatches(inks)}
        </>
      )}
      <p>회색조</p>
      {swatches(neutral)}
    </>
  )
}

export function PaintField({
  name,
  value,
  change,
  mixed = false,
}: {
  name: string
  value: string
  change: (text: string, key?: string) => void
  mixed?: boolean
}) {
  useProperty({kind:'paint',name,value,change,mixed})
  const hex = parsePaint(value)
  const [draft, edit] = useState<string>()
  const cancel = useRef(false)
  const valid = (v: string) => parsePaint(v) ?? (CSS.supports('color', v) && /^[a-zA-Z]+$/.test(v) ? v : undefined)
  const initial = hex && hex !== 'none' ? hex : '#ffffff'
  return (
    <div className="paint-field">
      <span>{name}</span>
      <div className="paint-value" data-invalid={(draft !== undefined && !valid(draft)) || undefined}>
        <Popover.Root>
          <Popover.Trigger className="paint-chip checker" aria-label={name + ' 색상 선택'}>
            <i
              className={mixed ? 'mixed' : hex === 'none' ? 'no-paint' : ''}
              style={{ backgroundColor: !mixed && hex !== 'none' ? value : undefined }}
            />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              side="left"
              align="start"
              collisionPadding={10}
              sideOffset={10}
              className="paint-picker"
              aria-label={name + ' 색상'}
              onOpenAutoFocus={(e) => e.preventDefault()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <Picker initial={initial} change={change} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <input
          spellCheck={false}
          value={draft ?? (mixed ? '' : hex && hex !== 'none' ? hex.slice(1).toUpperCase() : value)}
          placeholder="혼합"
          aria-label={name}
          onChange={(e) => edit(e.target.value)}
          onFocus={(e) => {
            cancel.current = false
            e.target.select()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              cancel.current = true
              e.stopPropagation()
              e.currentTarget.blur()
            }
            if (e.key === 'Enter' && draft && valid(draft)) e.currentTarget.blur()
          }}
          onBlur={() => {
            const next = draft && valid(draft)
            if (!cancel.current && next && (mixed || next !== (hex ?? value))) change(next)
            edit(undefined)
          }}
        />
      </div>
    </div>
  )
}
