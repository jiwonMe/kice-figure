import { t } from '../../../src/i18n/index'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Studio } from './StudioPanel'
import './layout.css'

type Drag = { pointer: number; before: number; offset: number; original: string }
type Props = { panel: Studio['panel']; horizontal?: boolean }

/** Remember desktop widths per task. On a phone keep a share of the available height. */
export function StudioDivider({ panel, horizontal = false }: Props) {
  const handle = useRef<HTMLDivElement>(null)
  const gesture = useRef<Drag | undefined>(undefined)
  const property = horizontal ? '--ms-panel-height' : '--ms-panel-width'
  const key = 'kice-figure:math-studio:' + (horizontal ? 'split' : 'width:' + panel)
  const min = horizontal ? 42 : panel === 'source' ? 330 : 282
  const limit = horizontal ? 66 : panel === 'source' ? 740 : 480
  const [bounds, measure] = useState({ max: limit, value: min })

  useLayoutEffect(() => {
    const box = handle.current!.parentElement!
    const side = box.querySelector<HTMLElement>('.ms-side')!
    try {
      const value = Number(localStorage.getItem(key))
      if (value >= min && value <= limit) box.style.setProperty(property, value + (horizontal ? '%' : 'px'))
    } catch {
      /* Storage may be disabled. */
    }
    function update() {
      if (!handle.current?.getClientRects().length || !box.clientHeight) return
      const max = horizontal ? limit : Math.max(min, Math.min(limit, box.clientWidth - 405))
      const value = horizontal ? Math.round((side.clientHeight * 100) / box.clientHeight) : side.offsetWidth
      measure({ max, value })
    }
    const observer = new ResizeObserver(update)
    observer.observe(box)
    observer.observe(side)
    update()
    return () => {
      observer.disconnect()
      box.style.removeProperty(property)
      gesture.current = undefined
    }
  }, [key, property, min, limit, horizontal])

  function resize(n: number | undefined, save = false) {
    const box = handle.current!.parentElement!
    const size = n === undefined ? undefined : Math.max(min, Math.min(bounds.max, Math.round(n)))
    if (size === undefined) box.style.removeProperty(property)
    else box.style.setProperty(property, size + (horizontal ? '%' : 'px'))
    if (save)
      try {
        if (size === undefined) localStorage.removeItem(key)
        else localStorage.setItem(key, String(size))
      } catch {
        /* The current session still uses the chosen size. */
      }
  }
  function stop(cancel: boolean) {
    const drag = gesture.current
    if (!drag) return
    const el = handle.current!
    gesture.current = undefined
    delete el.dataset.dragging
    if (el.hasPointerCapture(drag.pointer)) el.releasePointerCapture(drag.pointer)
    const style = el.parentElement!.style
    if (cancel) style.setProperty(property, drag.original)
    else if (style.getPropertyValue(property) !== drag.original)
      resize(parseFloat(style.getPropertyValue(property)), true)
  }
  const name = horizontal ? t('높이') : t('너비')
  return (
    <div
      ref={handle}
      role="separator"
      tabIndex={0}
      className="ms-divider"
      data-escape-local=""
      aria-label={t('작도 패널 {0}', name)}
      aria-orientation={horizontal ? 'horizontal' : 'vertical'}
      aria-valuemin={min}
      aria-valuemax={bounds.max}
      aria-valuenow={bounds.value}
      aria-valuetext={bounds.value + (horizontal ? '%' : ' px')}
      data-ui-hint={t('드래그로 패널 {0} 조절 · 더블클릭으로 초기화', name)}
      onPointerDown={(e) => {
        if (e.button !== 0 || gesture.current) return
        e.preventDefault()
        const el = e.currentTarget
        el.focus({ preventScroll: true })
        el.setPointerCapture(e.pointerId)
        el.dataset.dragging = 'true'
        gesture.current = {
          pointer: e.pointerId,
          before: bounds.value,
          offset: horizontal ? e.clientY : e.clientX,
          original: el.parentElement!.style.getPropertyValue(property),
        }
      }}
      onPointerMove={(e) => {
        const drag = gesture.current
        if (!drag || e.pointerId !== drag.pointer) return
        const delta = horizontal
          ? ((drag.offset - e.clientY) * 100) / e.currentTarget.parentElement!.clientHeight
          : drag.offset - e.clientX
        resize(drag.before + delta)
      }}
      onPointerUp={(e) => {
        if (gesture.current?.pointer === e.pointerId) stop(false)
      }}
      onLostPointerCapture={() => stop(true)}
      onPointerCancel={() => stop(true)}
      onDoubleClick={() => resize(undefined, true)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 10 : 1
        if (e.key === 'Escape') {
          if (gesture.current) stop(true)
          else e.currentTarget.closest<HTMLElement>('.ms-dialog')?.focus()
        } else if (e.key === (horizontal ? 'ArrowUp' : 'ArrowLeft')) resize(bounds.value + step, true)
        else if (e.key === (horizontal ? 'ArrowDown' : 'ArrowRight')) resize(bounds.value - step, true)
        else if (e.key === 'Home') resize(min, true)
        else if (e.key === 'End') resize(bounds.max, true)
        else if (e.key === 'Enter') resize(undefined, true)
        else return
        e.preventDefault()
        e.stopPropagation()
      }}
    />
  )
}
