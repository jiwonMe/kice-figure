import { t } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { ScrollText, Circle, Diamond, RectangleHorizontal, Type, X } from 'lucide-react'
import type { NodeShape } from '../../src/diagrams/flow-compose'
import type { FlowDiagramMark } from '../../src/diagrams/flow-types'
import type { Document } from '../model'
export type CreateConnected = (shape: NodeShape) => { part: string; mark: FlowDiagramMark }
export type FlowOffer = { source: Document; id: string; x: number; y: number; create: CreateConnected }
const choices = [
  ['box', t('과정'), RectangleHorizontal],
  ['diamond', t('판단'), Diamond],
  ['ellipse', t('타원'), Circle],
  ['pill', t('시작과 끝'), RectangleHorizontal],
  ['text', t('텍스트'), Type],
  ['document', t('결론'), ScrollText],
] as const
export function FlowChoice({
  menu,
  choose,
  close,
}: {
  menu: FlowOffer
  choose: (shape: NodeShape) => void
  close: () => void
}) {
  const [active, set] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ![
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'Enter',
          ' ',
          'Tab',
          'Escape',
          ...choices.map((_, i) => String(i + 1)),
        ].includes(e.key)
      )
        return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey))
        set((active + 1) % choices.length)
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey))
        set((active + choices.length - 1) % choices.length)
      if (e.key === 'Enter' || e.key === ' ') choose(choices[active][0])
      if (choices[+e.key - 1]) choose(choices[+e.key - 1][0])
    }
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) close()
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('pointerdown', outside, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('pointerdown', outside, true)
    }
  }, [active, close, choose])
  return (
    <div
      className="flow-curtain"
      onPointerDown={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) close()
      }}
      onContextMenu={(e) => {
        e.stopPropagation()
        e.preventDefault()
        close()
      }}
    >
      <div
        ref={box}
        role="menu"
        aria-label={t('이어서 그리기')}
        className="flow-offer float"
        style={{
          left: 'clamp(5px, ' + (menu.x - 168) + 'px, 100% - 341px)',
          top: 'clamp(5px, ' + (menu.y + 14) + 'px, 100% - 110px)',
        }}
      >
        <div>
          <strong>{t('이어서 그리기')}</strong>
          <button onClick={close} aria-label={t('연결 취소')}>
            <X />
          </button>
        </div>
        <section>
          {choices.map(([shape, label, Icon], i) => (
            <button
              role="menuitem"
              aria-label={label}
              key={shape}
              data-flow={shape}
              aria-current={active === i}
              onPointerEnter={() => set(i)}
              data-ui-hint="" aria-description={label + ' (' + (i + 1) + ')'}
              onClick={() => choose(shape)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </section>
      </div>
    </div>
  )
}
