import { t as tr } from '../../../src/i18n/index'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Plus } from 'lucide-react'
import { cellValue, selectionRect, type GridCell } from '../../../src/charts/table-compose'
import { applyExtension, extendSelection, type FillAxis } from '../../../src/charts/table/extend'
import { paired } from './selection'
import type { TableSession } from './useTableSession'
import './fill.css'

type Aim = { axis: FillAxis; to: number; repeat: boolean }
type Pointer = { x: number; y: number }
type Drag = { id: number; start: Pointer; at: Pointer }
type Props = { s: TableSession; z: number }
const at = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
const axisIndex = (edges: number[], v: number) => {
  const n = edges.findIndex((edge) => edge > v)
  return n < 0 ? edges.length - 2 : Math.max(0, n - 1)
}

export function FillGrip({ s, z }: Props) {
  const { selected } = s
  const box = selectionRect(selected)
  if (!box.full || selected.some(paired) || !selected.some((q) => cellValue(q.cell))) return null
  return <Grip key={s.label} s={s} z={z} box={box} />
}

function Grip({ s, z, box }: { box: ReturnType<typeof selectionRect> } & Props) {
  const { grid, selected, body } = s
  const { xs, ys } = grid
  const x0 = xs[box.col],
    y0 = ys[box.row],
    right = xs[box.col + box.colSpan],
    bottom = ys[box.row + box.rowSpan]
  const drag = useRef<Drag | undefined>(undefined)
  const [aim, point] = useState<Aim>()
  const [pointer, move] = useState<Pointer>()
  const describe = (p: Pointer, repeat: boolean): Aim | undefined => {
    const frame = body.current!.getBoundingClientRect()
    const x = (p.x - frame.left) / z,
      y = (p.y - frame.top) / z
    const dx = Math.max(0, x - right, x0 - x),
      dy = Math.max(0, y - bottom, y0 - y)
    if (Math.max(dx, dy) * z < 3) return
    return dx > dy ? { axis: 'col', to: axisIndex(xs, x), repeat } : { axis: 'row', to: axisIndex(ys, y), repeat }
  }
  const preview = useMemo(() => {
    if (!aim) return
    try {
      return { plan: extendSelection(grid, selected, aim.axis, aim.to, aim.repeat) }
    } catch (err) {
      return { error: err instanceof Error ? err.message : tr('채울 범위를 확인하세요.') }
    }
  }, [grid, selected, aim])
  function clear() {
    drag.current = undefined
    move(undefined)
    point(undefined)
  }
  useEffect(() => {
    if (!pointer) return
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        clear()
      } else if (e.key === 'Control' || e.key === 'Meta') {
        setRepeat(e.ctrlKey || e.metaKey)
      }
    }
    function setRepeat(repeat: boolean) {
      point((t) => (t && t.repeat !== repeat ? { ...t, repeat } : t))
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('keyup', key, true)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('keyup', key, true)
      window.removeEventListener('blur', clear)
    }
  }, [!!pointer])
  function update(e: PointerEvent) {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    d.at = at(e)
    move(d.at)
    if (Math.hypot(d.start.x - d.at.x, d.start.y - d.at.y) < 4) {
      point(undefined)
      return
    }
    const t = describe(d.at, e.ctrlKey || e.metaKey)
    point((prev) => (prev && prev.axis === t?.axis && prev.to === t.to && prev.repeat === t.repeat ? prev : t))
    return t
  }
  function apply(t: Aim) {
    let count = 0
    const ok = s.change(
      () => {
        const plan = extendSelection(grid, selected, t.axis, t.to, t.repeat)
        if (!plan) return s.m
        count = plan.targets.length
        return applyExtension(s.m, plan)
      },
      (g) => {
        const begin = g.view(
          t.axis === 'row' ? Math.min(t.to, box.row) : box.row,
          t.axis === 'col' ? Math.min(t.to, box.col) : box.col,
        )
        const end = g.view(
          t.axis === 'row' ? Math.max(t.to, box.row + box.rowSpan - 1) : box.row + box.rowSpan - 1,
          t.axis === 'col' ? Math.max(t.to, box.col + box.colSpan - 1) : box.col + box.colSpan - 1,
        )
        s.choose(g.range(begin, end), begin, end, 'block')
      },
    )
    if (ok && count) s.note(tr('{0}개 셀을 채웠습니다.', count))
  }
  const plan = preview?.plan
  const overflow = plan && plan.targets.length > 500 ? selectionRect(plan.targets.map((t) => t.cell)) : undefined
  const position = (q: GridCell) => ({ left: q.x * z, top: q.y * z, width: q.w * z, height: q.h * z })
  return (
    <>
      {overflow ? (
        <div
          className="table-fill-target large"
          data-existing={!!plan?.overwrite || undefined}
          style={{
            left: xs[overflow.col] * z,
            top: ys[overflow.row] * z,
            width: (xs[overflow.col + overflow.colSpan] - xs[overflow.col]) * z,
            height: (ys[overflow.row + overflow.rowSpan] - ys[overflow.row]) * z,
          }}
        />
      ) : (
        plan &&
        plan.targets.map(({ cell: q, value }) => (
          <div
            key={q.id}
            className="table-fill-target"
            data-existing={(!!cellValue(q.cell) && cellValue(q.cell) !== value) || undefined}
            style={position(q)}
          >
            {q.w * z >= 27 && q.h * z >= 20 && <span>{value}</span>}
          </div>
        ))
      )}
      <button
        type="button"
        className="table-fill-grip"
        data-table-selection=""
        data-dragging={!!pointer || undefined}
        aria-label={tr('드래그로 셀 채우기')}
        data-ui-hint={tr('끌어서 자동 채우기')}
        aria-description={tr('Ctrl 또는 ⌘를 누르면 선택한 값을 반복합니다. Esc로 취소합니다.')}
        style={{ left: right * z, top: bottom * z }}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          e.preventDefault()
          e.stopPropagation()
          s.focus()
          drag.current = { id: e.pointerId, start: at(e), at: at(e) }
          e.currentTarget.setPointerCapture(e.pointerId)
          move(at(e))
        }}
        onPointerMove={update}
        onPointerUp={(e) => {
          const t = update(e)
          clear()
          if (t) apply(t)
        }}
        onPointerCancel={clear}
        onLostPointerCapture={clear}
        onDoubleClick={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (!e.detail) {
            s.focus()
            s.note(tr('채울 범위까지 선택한 뒤 셀 블록에서 A를 누르세요.'))
          }
        }}
      >
        <Plus strokeWidth={3} />
      </button>
      {pointer &&
        createPortal(
          <div
            className="table-fill-tip"
            role="status"
            data-alert={!!preview?.error || !!plan?.overwrite || undefined}
            style={{
              left: Math.max(8, Math.min(innerWidth - 286, pointer.x + 14)),
              top: Math.max(8, Math.min(innerHeight - 68, pointer.y + 19)),
            }}
          >
            {preview?.error ??
              (plan ? (
                <>
                  <strong>
                    {tr('{0} · {1}셀', plan.series ? tr('연속 채우기') : tr('반복 채우기'), plan.targets.length)}
                  </strong>
                  <b>{plan.targets.at(-1)?.value}</b>
                  <span>
                    {plan.overwrite
                      ? tr('{0}개 값 덮어쓰기 · Esc 취소', plan.overwrite)
                      : plan.series
                        ? tr('Ctrl / ⌘로 반복')
                        : tr('Esc 취소')}
                  </span>
                </>
              ) : (
                tr('원하는 방향으로 끌어 채우기')
              ))}
          </div>,
          document.body,
        )}
    </>
  )
}
