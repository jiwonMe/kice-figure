import { t } from '../../src/i18n/index'
import { useRef, useState, type PointerEvent } from 'react'
import type { GridCell } from '../../src/charts/table-compose'
import { tableTextLayout } from '../../src/charts/table-inline'

type Props = {
  cell: GridCell
  z: number
  apply: (width?: number) => void
}

// All answers in one cell share a width. Outline every box, but only give
// the outer edge a thumb so adjacent centered answers move with the pointer.
export function AnswerGrip({ cell, z, apply }: Props) {
  const drag = useRef<{ id: number; start: number; width: number; factor: number } | null>(null)
  const [draft, setDraft] = useState<{ cell: GridCell; width: number }>()
  const box = { x: cell.x, y: cell.y, w: cell.w, h: cell.h, ...cell.style }
  const preview = draft?.cell === cell ? draft.width : undefined
  const spec =
    preview === undefined
      ? cell.cell
      : { ...(typeof cell.cell === 'object' ? cell.cell : { text: cell.cell }), blankWidth: preview }
  const q = tableTextLayout(box, spec)
  if (!q?.blanks.length) return null
  const first = q.blanks.filter((b) => b.y === q.blanks[0].y)
  const justify = typeof cell.cell === 'object' && 'text' in cell.cell && cell.cell.justify
  const align = justify ? 'left' : (cell.style.align ?? 'center')
  const left = align === 'right'
  const a = left ? first[0] : first.at(-1)!
  if (preview === undefined && (a.h * z < 9 || a.w * z < 10)) return null
  const scale = (align === 'center' ? 2 : left ? -1 : 1) / first.length
  const max = Math.max(1, cell.w - 2 * (cell.style.padding ?? 4))
  const clamp = (w: number) => Math.min(max, Math.max(1, Math.round(w * 10) / 10))
  const target = (e: PointerEvent) => {
    const d = drag.current!
    const value = d.width + (e.clientX - d.start) * d.factor
    return clamp(e.shiftKey ? Math.round(value / 5) * 5 : value)
  }
  const cancel = () => {
    drag.current = null
    setDraft(undefined)
  }
  const at = (left ? a.x : a.x + a.w) * z,
    mid = (a.y + a.h / 2) * z
  return (
    <svg
      className="cell-answer-grip"
      style={{ width: cell.w * z, height: cell.h * z, left: cell.x * z, top: cell.y * z }}
      viewBox={`${cell.x * z} ${cell.y * z} ${cell.w * z} ${cell.h * z}`}
    >
      {q.blanks.map((b, i) => (
        <rect
          key={i}
          x={b.x * z}
          y={b.y * z}
          width={b.w * z}
          height={b.h * z}
          fill={preview === undefined ? 'none' : '#0d99ff1a'}
          stroke="#0d99ff"
          strokeWidth={1}
        />
      ))}
      <g
        role="slider"
        aria-label={t('답란 너비')}
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={max}
        aria-valuenow={clamp(q.width)}
        aria-valuetext={clamp(q.width) + ' px'}
        transform={`translate(${at} ${mid})`}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          e.preventDefault()
          e.stopPropagation()
          e.currentTarget.focus({ preventScroll: true })
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = {
            id: e.pointerId,
            start: e.clientX,
            width: clamp(q.width),
            factor: scale / (z * q.scale),
          }
        }}
        onPointerMove={(e) => {
          if (drag.current?.id === e.pointerId) setDraft({ cell, width: target(e) })
        }}
        onPointerCancel={cancel}
        onLostPointerCapture={() => {
          if (drag.current) cancel()
        }}
        onPointerUp={(e) => {
          if (drag.current?.id !== e.pointerId) return
          const value = target(e),
            start = drag.current.width
          drag.current = null
          if (e.altKey) {
            setDraft(undefined)
            apply()
          } else if (value !== start) {
            setDraft({ cell, width: value })
            apply(value)
          } else setDraft(undefined)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && drag.current) {
            e.preventDefault()
            e.stopPropagation()
            cancel()
            return
          }
          if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return
          e.preventDefault()
          e.stopPropagation()
          if (e.key === 'Home') apply()
          else apply(clamp(q.width + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 5 : 1)))
        }}
      >
        <title>{t('답란 너비 · Shift 5씩 · Alt 클릭 또는 Home으로 기본 너비')}</title>
        <rect width={18} height={22} x={-9} y={-11} fill="transparent" />
        <rect x={-3.4} y={-7.5} width={6.8} height={15} rx={3.4} fill="white" stroke="#0d99ff" strokeWidth={1.5} />
        <path d="M0 -3V3" stroke="#0d99ff" strokeWidth={1.3} strokeLinecap="round" />
      </g>
      {preview !== undefined && (
        <g transform={`translate(${at} ${mid - 23})`}>
          <rect x={-23} y={-10} width={46} height={19} rx={4} fill="#0d85e3" />
          <text textAnchor="middle" y={3.5} fill="white" fontSize="11">
            {clamp(q.width)}
          </text>
        </g>
      )}
    </svg>
  )
}
