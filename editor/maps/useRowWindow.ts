import { useState, useLayoutEffect, useRef } from 'react'

/** Bound the DOM when the search covers an entire atlas. Indices are always
 * in the full list, including Shift ranges and keyboard reordering. */
export function useRowWindow(length: number, height: number, threshold = 320) {
  const ref = useRef<HTMLDivElement>(null)
  const [viewport, view] = useState({ first: 0, rows: 26 })
  const large = length > threshold
  useLayoutEffect(() => {
    const el = ref.current
    if (!large || !el) return
    const update = () => {
      const first = Math.max(0, Math.floor(el.scrollTop / height) - 10)
      const rows = Math.ceil(el.clientHeight / height) + 21
      view((old) => (old.first === first && old.rows === rows ? old : { first, rows }))
    }
    const resize = new ResizeObserver(update)
    resize.observe(el)
    el.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      resize.disconnect()
      el.removeEventListener('scroll', update)
    }
  }, [large, height])
  const first = large ? Math.min(Math.max(0, length - viewport.rows), viewport.first) : 0
  const end = large ? Math.min(length, first + viewport.rows) : length
  function reveal(index: number) {
    const el = ref.current
    if (!el || index < 0) return
    const top = height * index
    if (top < el.scrollTop) el.scrollTop = top
    else if (top + height > el.scrollTop + el.clientHeight) el.scrollTop = top + height - el.clientHeight
  }
  return { ref, first, end, reveal, before: first * height, after: (length - end) * height }
}
