import { useRef, useEffect, useState, type ReactNode } from 'react'
import { Slider, TextControl } from 'dialkit'
import { ChevronDown } from 'lucide-react'

export function Section({ name, children, open = true }: { name: string; children: ReactNode; open?: boolean }) {
  const [expand, set] = useState(open)
  return (
    <section className="props">
      <button onClick={() => set(!expand)} aria-expanded={expand}>
        {name}
        <ChevronDown />
      </button>
      {expand && <div className="fields">{children}</div>}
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
  const [draft, setDraft] = useState<string>()
  const composing = useRef(false)
  return (
    <div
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
export function Numeric({
  value,
  name,
  bounds,
  change,
}: {
  value: number
  name: string
  bounds: [number, number, number]
  change: (v: number) => void
}) {
  // Do not change the mapping under the pointer during a slider drag.
  const [frozen, freeze] = useState<typeof bounds>()
  useEffect(() => {
    if (!frozen) return
    const end = () => freeze(undefined)
    window.addEventListener('pointerup', end, true)
    window.addEventListener('pointercancel', end, true)
    window.addEventListener('blur', end)
    return () => {
      window.removeEventListener('pointerup', end, true)
      window.removeEventListener('pointercancel', end, true)
      window.removeEventListener('blur', end)
    }
  }, [frozen])
  const [lo, hi, step] = frozen ?? bounds
  // The slider derives display precision from both ends of its range.
  // Geometric constraints can have long binary tails, e.g. 41.718000000000035.
  const digits = Math.max(2, Math.ceil(-Math.log10(step)))
  const bound = (v: number) => Number(v.toFixed(Math.min(12, digits)))
  return (
    <div style={{ display: 'contents' }} onPointerDownCapture={() => freeze(bounds)}>
      <Slider
        label={name}
        value={value}
        min={bound(Math.min(lo, value))}
        max={bound(Math.max(hi, value))}
        step={step}
        onChange={(v) => change(Math.max(Math.min(lo, value), Math.min(Math.max(hi, value), v)))}
      />
    </div>
  )
}
