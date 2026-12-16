import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { StudioNumber, useStudioDials } from './inspector/StudioNumber'
import type { MathDraft } from './useMathDraft'
import './math-dials.css'

export function MathDials({
  draft: d,
  enabled,
  children,
}: {
  draft: MathDraft
  enabled: boolean
  children: ReactNode
}) {
  const root = useRef<HTMLDivElement>(null)
  const focus = d.selected.join(' ')
  useLayoutEffect(() => {
    if (root.current) root.current.scrollLeft = 0
  }, [focus])
  const { numbers, switches, count } = useStudioDials()
  if (!enabled) return children
  const ids = d.selected
  if ((!numbers.length && !ids.length) || (!numbers.length && !switches.length)) return children
  function send(next: () => string, key?: string) {
    void d.edit(() => ({ dsl: next(), ids }), { merge: key })
  }
  function step(dx: number) {
    root.current?.scrollBy({ left: dx, behavior: 'smooth' })
  }
  const scroll = numbers.length + switches.length > 3
  return (
    <div className="ms-dials" role="toolbar" aria-label="작도 바로 조절">
      <strong data-ui-hint={ids.join(', ') || '수치로 정한 독립 변수'}>
        {ids.length === 1 && count ? ids[0] : ids.length > 1 ? ids.length + '개' : '변수'}
      </strong>
      {scroll && (
        <button onClick={() => step(-145)} aria-label="앞 속성">
          <ChevronLeft />
        </button>
      )}
      <div
        className="ms-dials-track"
        ref={root}
        onWheel={(e) => {
          if (e.deltaY && !e.ctrlKey && !e.metaKey) e.currentTarget.scrollLeft += e.deltaY
        }}
      >
        {numbers.map((dial) => (
          <StudioNumber key={dial.name} {...dial} />
        ))}
        {switches.map(({ name, active, set, mixed }) => (
          <button
            key={name}
            aria-pressed={mixed ? 'mixed' : active}
            onClick={() => send(() => set(mixed || !active))}
          >
            {name}
          </button>
        ))}
      </div>
      {scroll && (
        <button onClick={() => step(145)} aria-label="뒤 속성">
          <ChevronRight />
        </button>
      )}
    </div>
  )
}
