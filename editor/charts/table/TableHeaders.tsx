import { t } from '../../../src/i18n/index'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { columnName } from '../../../src/workspace/sheet'
import type { TableSession } from './useTableSession'
import type { TableAxis } from '../../../src/charts/table/sizing'
import { trackLabel } from './selection'

type Drag = { axis: TableAxis; indices: number[]; id: number; start: number; gap?: number }

export function TableHeaders({ s, z, lift }: { s: TableSession; z: number; lift: number }) {
  const { grid, tracks } = s
  const drag = useRef<Drag | undefined>(undefined)
  const [preview, show] = useState<Drag>()
  function end() {
    drag.current = undefined
    show(undefined)
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (!drag.current || e.key !== 'Escape') return
      e.stopPropagation()
      e.preventDefault()
      end()
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [])
  function pointer(e: PointerEvent, d: Drag) {
    const rect = s.body.current!.getBoundingClientRect()
    const col = d.axis === 'col',
      u = col ? e.clientX : e.clientY
    if (d.gap === undefined && Math.abs(u - d.start) < 5) return
    const edges = col ? grid.xs : grid.ys
    const value = (u - (col ? rect.left : rect.top)) / z
    const i = edges.findIndex((p, j) => j < edges.length - 1 && value < (p + edges[j + 1]) / 2)
    return i < 0 ? edges.length - 1 : i
  }
  const col = preview?.axis === 'col'
  const edge = (col ? grid.xs : grid.ys)[preview?.gap ?? 0] * z
  return (
    <>
      {(['col', 'row'] as const).map((axis) => {
        if (axis === 'row' && s.m.choices) return null
        const horizontal = axis === 'col',
          edges = horizontal ? grid.xs : grid.ys
        const hit = new Set(s.indices(axis))
        return edges.slice(0, -1).map((start, i) => {
          const label = horizontal ? t('{0}열', columnName(i)) : t('{0}행', i + 1)
          const list = horizontal ? grid.map.map((row) => row[i]) : grid.map[i]
          const len = (edges[i + 1] - start) * z
          if (len < 14) return null
          const held = tracks?.axis === axis && tracks.indices.includes(i)
          const picked = held ? tracks.indices : [i]
          const gap = Math.min(5, Math.max(2, (len - 14) / 2))
          return (
            <button
              type="button"
              key={axis + i}
              className="table-caption"
              data-table-selection=""
              aria-label={t('{0} 선택', label)}
              data-ui-hint={label}
              aria-description={t('끌어 순서 변경 · 더블클릭으로 내용에 맞춤 · Shift 범위 · ⌘/Ctrl 추가')}
              aria-pressed={held || list.every((c) => !c || s.chosen.has(c))}
              data-active={hit.has(i) || undefined}
              data-axis={axis}
              onPointerDown={(e) => {
                if (e.button || !e.isPrimary) return
                e.preventDefault()
                e.stopPropagation()
                s.focus()
                if (e.shiftKey || e.ctrlKey || e.metaKey) {
                  s.pickLine(horizontal, i, e)
                  return
                }
                if (!held) s.pickLine(horizontal, i, e)
                drag.current = {
                  axis,
                  indices: picked,
                  id: e.pointerId,
                  start: horizontal ? e.clientX : e.clientY,
                }
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                const d = drag.current
                if (!d || d.id !== e.pointerId) return
                const gap = pointer(e, d)
                if (gap !== undefined && gap !== d.gap) {
                  d.gap = gap
                  show({ ...d })
                }
              }}
              onPointerUp={(e) => {
                const d = drag.current
                if (!d || d.id !== e.pointerId) return
                const gap = pointer(e, d)
                if (gap !== undefined) s.move(axis, d.indices, gap)
                else if (d.indices.length > 1) s.pickLine(horizontal, i, e)
                end()
              }}
              onPointerCancel={end}
              onLostPointerCapture={end}
              onDoubleClick={(e) => {
                e.preventDefault()
                s.size(axis, 'fit', undefined, picked)
              }}
              onClick={(e) => {
                if (!e.detail) s.pickLine(horizontal, i, e)
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                e.stopPropagation()
                if (e.ctrlKey && e.button === 0) return
                if (!held) s.pickLine(horizontal, i, {})
                s.menu({ x: e.clientX, y: e.clientY })
              }}
              style={
                horizontal
                  ? { left: start * z + gap, top: -24 - lift, width: len - gap * 2, height: 18 }
                  : { left: -24, top: start * z + gap, height: len - gap * 2, width: 18 }
              }
            >
              {horizontal ? columnName(i) : i + 1}
            </button>
          )
        })
      })}
      {preview && (
        <div
          className="table-line-drop"
          data-axis={preview.axis}
          style={col ? { left: edge, top: -24 - lift, bottom: 0 } : { top: edge, left: -24, right: 0 }}
        >
          <span>{t('{0} 이동', trackLabel(preview.axis, preview.indices))}</span>
        </div>
      )}
    </>
  )
}
