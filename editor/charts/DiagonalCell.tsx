import { t } from '../../src/i18n/index'
import { useState, useRef, type PointerEvent } from 'react'
import type { TableDiagonal } from '../../src/charts/table-types'
import { diagonalOf, diagonalLayout } from '../../src/charts/table-diagonal'
import type { GridCell } from '../../src/charts/table-compose'

export function DiagonalGlyph({ up }: { up?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      stroke="currentColor"
      strokeWidth="1.15"
      fill="none"
    >
      <rect x="1" y="2" width="14" height="12" rx="1" />
      <path d={up ? 'M1 14L15 2M4 5h3m2 6h3' : 'M1 2L15 14M9 5h3M4 11h3'} />
    </svg>
  )
}
export function FoldGlyph({ up }: { up: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      stroke="currentColor"
      strokeWidth={1.15}
      fill="none"
    >
      <rect x="1" y="2" width="14" height="12" rx="1" />
      <path d={up ? 'M1 14L4 8H12L15 2M6 5h5m-6 6h5' : 'M1 2L4 8H12L15 14M5 5h5m-4 6h5'} />
    </svg>
  )
}

export function DividerGrip({
  cell,
  d,
  z,
  apply,
}: {
  cell: GridCell
  d: TableDiagonal
  z: number
  apply: (n: number | 'auto') => void
}) {
  const drag = useRef<{ id: number; x: number; sign: number } | null>(null)
  const [draft, set] = useState<number>()
  const w = cell.w * z,
    h = cell.h * z
  if (d.bend == null || w < 35 || h < 21) return null
  const bend = d.bend
  const u = (draft ?? bend) * w
  const up = d.direction === 'up'
  const get = (e: PointerEvent) => {
    const state = drag.current!
    const value = bend + (state.sign * (e.clientX - state.x)) / w
    const factor = e.shiftKey ? 20 : 1000
    return Math.max(0, Math.min(0.42, Math.round(value * factor) / factor))
  }
  const cancel = () => {
    drag.current = null
    set(undefined)
  }
  return (
    <svg
      className="table-fold-handle"
      data-table-selection=""
      style={{ left: cell.x * z, top: cell.y * z, width: w, height: h }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          cancel()
        }
      }}
    >
      <path
        d={'M0 ' + (up ? h : 0) + 'L' + u + ' ' + h / 2 + 'H' + (w - u) + 'L' + w + ' ' + (up ? 0 : h)}
        stroke="#0d99ff"
        strokeWidth={draft == null ? 1.25 : 2}
        fill="none"
      />
      {([1, -1] as const).map((sign) => (
        <g
          key={sign}
          role="slider"
          tabIndex={0}
          aria-label={t('머리글 {0} 꺾임', (sign === 1 ? t('왼쪽') : t('오른쪽')))}
          aria-valuemin={0}
          aria-valuemax={42}
          aria-valuenow={+((draft ?? bend) * 100).toFixed(1)}
          aria-valuetext={Math.round((draft ?? bend) * 100) + '%'}
          transform={'translate(' + (sign === 1 ? u : w - u) + ' ' + h / 2 + ')'}
          style={{ cursor: 'ew-resize', pointerEvents: 'all', touchAction: 'none' }}
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary) return
            e.preventDefault()
            e.stopPropagation()
            e.currentTarget.focus({ preventScroll: true })
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { id: e.pointerId, x: e.clientX, sign }
          }}
          onPointerMove={(e) => {
            if (drag.current?.id === e.pointerId) set(get(e))
          }}
          onPointerCancel={cancel}
          onLostPointerCapture={cancel}
          onPointerUp={(e) => {
            if (drag.current?.id !== e.pointerId) return
            const n = get(e)
            cancel()
            if (e.altKey) apply('auto')
            else if (n !== bend) apply(n)
          }}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
            e.preventDefault()
            e.stopPropagation()
            apply(
              e.altKey
                ? 'auto'
                : Math.round(
                    (bend + sign * (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 0.05 : 0.01)) * 1000,
                  ) / 1000,
            )
          }}
        >
          <title>{t('양쪽 꺾임 조정 · Shift 5%씩 · Alt 자동')}</title>
          <circle r={9} fill="transparent" />
          <g stroke="#0d99ff" strokeWidth={1.4} fill="white" pointerEvents="none">
            <circle r={3.65} />
            <path d="M-6 -2L-8 0L-6 2M6 -2L8 0L6 2" fill="none" />
          </g>
        </g>
      ))}
    </svg>
  )
}

export function DiagonalTargets({ value }: { value: TableDiagonal }) {
  const direction = value.direction ?? 'down'
  const edge = (value.bend ?? 0) * 100
  const slope =
    direction === 'down' ? edge + '% 50%, ' + (100 - edge) + '% 50%' : 100 - edge + '% 50%, ' + edge + '% 50%'
  const top =
    direction === 'down'
      ? '0% 0%, 100% 0%, 100% 100%, ' + (100 - edge) + '% 50%, ' + edge + '% 50%'
      : '0% 0%, 100% 0%, ' + slope + ', 0% 100%'
  const bottom =
    direction === 'down'
      ? '0% 0%, ' + slope + ', 100% 100%, 0% 100%'
      : '0% 100%, ' + edge + '% 50%, ' + (100 - edge) + '% 50%, 100% 0%, 100% 100%'
  return (
    <>
      <span
        aria-hidden="true"
        data-half="top"
        style={value.bend == null ? undefined : { clipPath: 'polygon(' + top + ')' }}
        data-slope={direction}
        data-ui-hint={t('윗칸 더블클릭 · Tab으로 아랫칸 편집')}
      />
      <span
        aria-hidden="true"
        data-half="bottom"
        style={value.bend == null ? undefined : { clipPath: 'polygon(' + bottom + ')' }}
        data-slope={direction}
        data-ui-hint={t('아랫칸 더블클릭 · Shift+Tab으로 윗칸 편집')}
      />
    </>
  )
}
export function diagonalEditor(cell: GridCell, half: 0 | 1, origin: { x: number; y: number }, z: number) {
  const d = diagonalOf(cell.cell)
  if (!d) return
  const { labels, size, lineHeight } = diagonalLayout({ ...cell.style, w: cell.w, h: cell.h }, d)
  const label = labels[half]
  const fs = Math.max(12, size * z)
  return {
    x: (origin.x + cell.x + label.x) * z,
    y: (origin.y + cell.y + label.center) * z,
    ratio: label.align === 'right' ? 1 : label.align === 'center' ? 0.5 : 0,
    fs,
    lineHeight: Math.max(fs, lineHeight * z),
    width: label.width * z,
  }
}
