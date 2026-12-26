import { t } from '../../src/i18n/index'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { GripVertical } from 'lucide-react'
import type { Vec } from '../../src/math/types'

/** Keep a manual panel offset local to one open editor. The popover still
 * follows its trigger when the canvas is panned or zoomed. */
export function PointPanelHeader({ children }: { children: ReactNode }) {
  const header = useRef<HTMLElement>(null)
  const offset = useRef<Vec>({ x: 0, y: 0 })
  const start = useRef<Vec | undefined>(undefined)
  function set(x: number, y: number) {
    const panel = header.current?.closest<HTMLElement>('.mc-position-panel')
    if (!panel) return
    const b = panel.getBoundingClientRect()
    const left = b.left - offset.current.x,
      top = b.top - offset.current.y
    x = Math.round(Math.max(8 - left, Math.min(x, innerWidth - 8 - b.width - left)))
    y = Math.round(Math.max(8 - top, Math.min(y, innerHeight - 8 - b.height - top)))
    panel.style.translate = x + 'px ' + y + 'px'
    offset.current = { x, y }
  }
  useLayoutEffect(() => {
    const panel = header.current?.closest('.mc-position-panel')
    if (!panel) return
    function clamp() {
      const { x, y } = offset.current
      if (x || y) set(x, y)
    }
    const resize = new ResizeObserver(clamp)
    resize.observe(panel)
    window.addEventListener('resize', clamp)
    return () => {
      resize.disconnect()
      window.removeEventListener('resize', clamp)
    }
  }, [])
  return (
    <header
      ref={header}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary || (e.target as Element).closest('button:not(.mc-move-panel)')) return
        e.preventDefault()
        const { x, y } = offset.current
        e.currentTarget.setPointerCapture(e.pointerId)
        start.current = { x: e.clientX - x, y: e.clientY - y }
      }}
      onPointerMove={(e) => {
        const origin = start.current
        if (origin && e.currentTarget.hasPointerCapture(e.pointerId))
          set(e.clientX - origin.x, e.clientY - origin.y)
      }}
      onLostPointerCapture={() => {
        start.current = undefined
      }}
      onDoubleClick={() => set(0, 0)}
    >
      <button
        type="button"
        className="mc-move-panel"
        aria-label={t('입력창 이동')}
        data-ui-hint="" aria-description={t('드래그해서 이동 · 두 번 눌러 초기화')}
        onKeyDown={(e) => {
          const { x, y } = offset.current
          const step = e.shiftKey ? 30 : 8
          const delta = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          }[e.key]
          if (delta) {
            e.preventDefault()
            set(x + delta[0], y + delta[1])
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            set(0, 0)
          }
        }}
      >
        <GripVertical aria-hidden />
      </button>
      {children}
    </header>
  )
}
