import { t } from '../../../src/i18n/index'
import { useRef, useState, type PointerEvent, type MouseEvent } from 'react'
import { GripVertical } from 'lucide-react'
import type { TableMark } from '../../../src/charts/table-types'
import type { CellGrid } from '../../../src/charts/table-compose'
import { choiceLayout } from '../../../src/charts/choices/layout'
import { round } from '../../model'
import './choices.css'

type Props = {
  mark: TableMark
  grid: CellGrid
  z: number
  selected: number[]
  move: (indices: number[], to: number) => void
  pick: (row: number, event: MouseEvent) => void
  context: (row: number, event: MouseEvent) => void
  change: (m: TableMark) => void
}
type Drag = { row: number; start: number; rows: number[]; to: number; pointer: number; top: number }
type Position = 'numberGap' | 'underlineWidth'

function Slider({
  x,
  y,
  z,
  title,
  value,
  gain,
  apply,
}: {
  x: number
  y: number
  z: number
  title: string
  value: number
  gain: number
  apply: (v: number) => void
}) {
  const start = useRef<{ x: number; value: number } | undefined>(undefined)
  const [preview, show] = useState<number>()
  function current(e: PointerEvent) {
    const down = start.current!
    const n = Math.max(0, down.value + ((e.clientX - down.x) * gain) / z)
    return e.shiftKey ? Math.round(n / 5) * 5 : round(n)
  }
  return (
    <button
      type="button"
      className="choice-slider"
      data-live={preview != null || undefined}
      style={{ left: (x + ((preview ?? value) - value) / gain) * z, top: y * z }}
      data-ui-hint="" aria-description={t('{0} · 좌우로 끌기 · Shift 5 단위', title)}
      aria-label={title}
      role="slider"
      aria-valuemin={0}
      aria-valuenow={preview ?? value}
      onPointerDown={(e) => {
        if (e.button || !e.isPrimary) return
        e.stopPropagation()
        e.preventDefault()
        start.current = { x: e.clientX, value }
        e.currentTarget.focus({ preventScroll: true })
        e.currentTarget.setPointerCapture(e.pointerId)
        show(value)
      }}
      onPointerMove={(e) => {
        if (start.current && e.currentTarget.hasPointerCapture(e.pointerId)) show(current(e))
      }}
      onPointerUp={(e) => {
        if (!start.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const n = current(e)
        if (n !== value) apply(n)
        start.current = undefined
        show(undefined)
      }}
      onLostPointerCapture={() => {
        start.current = undefined
        show(undefined)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && start.current) {
          e.stopPropagation()
          start.current = undefined
          show(undefined)
          return
        }
        if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
        e.preventDefault()
        e.stopPropagation()
        apply(
          Math.max(0, round(value + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1) * (e.shiftKey ? 5 : 1))),
        )
      }}
    >
      <i />
      {preview != null && (
        <span>
          {title} {+preview.toFixed(1)}
        </span>
      )}
    </button>
  )
}
export function ChoiceHandles({ mark: m, grid, z, selected, move, pick, context, change }: Props) {
  const layout = choiceLayout(m, grid.xs, grid.ys)
  const source = useRef<Drag | undefined>(undefined)
  const [drag, setDrag] = useState<Drag>()
  if (!layout || !m.choices) return null
  const { numbers, numberSize, offset, width, first, gap } = layout
  const target = (e: PointerEvent, d: Drag) => {
    const y = (e.clientY - d.top) / z
    const index = grid.ys.findIndex((v) => v > y)
    return Math.max(first, index < 0 ? grid.rows.length - 1 : index - 1)
  }
  const set = (key: Position, v: number) => change({ ...m, choices: { ...m.choices, [key]: v } })
  const line = layout.lines[0]
  const y = first ? (grid.ys[0] + grid.ys[1]) / 2 : 0
  const preview = drag && !drag.rows.includes(drag.to)
  return (
    <div className="choice-handles" data-slot="table-cells" data-table-selection="">
      {numbers.map(({ row, x, y, label }) => {
        const h = Math.min((grid.ys[row + 1] - grid.ys[row]) * z - 2, Math.max(numberSize * z + 8, 22))
        return (
          <button
            key={row}
            type="button"
            className="choice-move"
            aria-label={t('{0} 선택지 이동', label)}
            data-ui-hint="" aria-description={t('{0} 선택지 · 끌어서 순서 변경 · Alt+↑↓', label)}
            data-moving={drag?.rows.includes(row) || undefined}
            style={{ left: x * z, top: y * z, height: Math.max(8, h), width: Math.max(18, numberSize * z + 6) }}
            aria-pressed={selected.includes(row)}
            onContextMenu={(e) => {
              e.preventDefault()
              e.stopPropagation()
              if (e.ctrlKey && e.button === 0) return
              context(row, e)
            }}
            onPointerDown={(e) => {
              if (e.button || !e.isPrimary) return
              e.preventDefault()
              e.stopPropagation()
              if (e.shiftKey || e.ctrlKey || e.metaKey) {
                pick(row, e)
                return
              }
              const rows = selected.includes(row) ? selected : [row]
              if (!selected.includes(row)) pick(row, e)
              const top = e.currentTarget.parentElement!.getBoundingClientRect().top
              source.current = { row, start: e.clientY, top, rows, to: row, pointer: e.pointerId }
              e.currentTarget.focus({ preventScroll: true })
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const d = source.current
              if (!d || d.pointer !== e.pointerId) return
              if (Math.abs(d.start - e.clientY) < 3 && !drag) return
              setDrag({ ...d, to: target(e, d) })
            }}
            onPointerUp={(e) => {
              const d = source.current
              if (!d || d.pointer !== e.pointerId) return
              source.current = undefined
              setDrag(undefined)
              if (Math.abs(d.start - e.clientY) >= 3) move(d.rows, target(e, d))
              else pick(row, e)
            }}
            onLostPointerCapture={() => {
              source.current = undefined
              setDrag(undefined)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && source.current) {
                source.current = undefined
                setDrag(undefined)
                e.stopPropagation()
              }
              if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
                e.preventDefault()
                e.stopPropagation()
                const group = selected.includes(row) ? selected : [row]
                move(group, e.key === 'ArrowUp' ? Math.min(...group) - 1 : Math.max(...group) + 1)
              }
            }}
            onClick={(e) => {
              if (e.detail === 0) pick(row, e)
            }}
          >
            <GripVertical aria-hidden />
          </button>
        )
      })}
      {drag && preview && (
        <div
          className="choice-drop"
          style={{ left: -(gap + numberSize) * z, top: grid.ys[drag.to + (drag.to > drag.rows[0] ? 1 : 0)] * z }}
        >
          <span>
            {t('{0} 이동', drag.rows.length > 1 ? t('{0}개 선택지', drag.rows.length) : numbers[drag.row - first].label)}
          </span>
        </div>
      )}
      {numbers.length > 0 && (
        <Slider
          x={-gap}
          y={first ? y : -13 / z}
          title={t('선택지 번호 간격')}
          value={gap}
          z={z}
          gain={-1}
          apply={(v) => set('numberGap', v)}
        />
      )}
      {first === 1 && (
        <Slider
          x={line?.x2 ?? grid.xs[1] / 2}
          y={y + offset}
          title={t('머리글 밑줄 길이')}
          value={width}
          z={z}
          gain={0.5}
          apply={(v) => set('underlineWidth', v)}
        />
      )}
    </div>
  )
}
