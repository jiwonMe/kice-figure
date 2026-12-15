import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useActiveVariables } from './PointInspector'
import { referencePoints } from './usePointMotions'
import { dialsFor } from '../../src/math/dials'
import { Numeric } from '../properties/PropertyControls'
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
  const variables = useActiveVariables(d.selected)
  if (!enabled) return children
  const ids = d.selected
  const { numbers, switches, count } = dialsFor(d.mark.dsl, ids, referencePoints(d.source, d.result), variables)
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
        {numbers.map(({ name, chip, bounds, value, set }) => (
          <Numeric
            key={name}
            name={name}
            chip={chip}
            bounds={bounds}
            value={value}
            change={(v, merge) => send(() => set(v), merge ?? ids.join(':') + '-' + name)}
          />
        ))}
        {switches.map(({ name, active, set }) => (
          <button key={name} aria-pressed={active} onClick={() => send(() => set(!active))}>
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
