import { t as tr } from '../../../src/i18n/index'
import { useRef, useState, type PointerEvent } from 'react'
import { Scissors } from 'lucide-react'
import { address } from '../../../src/workspace/cell-address'
import type { TableTear } from '../../../src/charts/table-types'
import { tearLayout, setTearAddresses, tearAddresses } from '../../../src/charts/table/tear'
import type { TableSession } from './useTableSession'

type Props = { s: TableSession; z: number; tear: TableTear; layout: ReturnType<typeof tearLayout> }
type Drag = { index: number; pointer: number; ox: number; oy: number; row: number; col: number }
type Target = { key: string; tear: TableTear; x: number; y: number }
function closest(lines: number[], v: number, right: boolean) {
  let id = 0,
    dist = Infinity
  for (let j = 0; j < lines.length - 1; j++) {
    const d = Math.abs(v - lines[j + (right ? 1 : 0)])
    if (d < dist) {
      id = j
      dist = d
    }
  }
  return id
}

export function TearGrip({ s, z, tear, layout }: Props) {
  const { xs, ys, width, height } = s.grid
  const left = tear.side === 'left'
  const drag = useRef<Drag | undefined>(undefined)
  const [pending, set] = useState<Target>()
  const keys = tearAddresses(tear)
  function end() {
    drag.current = undefined
    set(undefined)
  }
  function remap(index: number, key: string) {
    const list = keys.slice()
    list[index] = key
    return setTearAddresses(tear, list)
  }
  function target(e: PointerEvent) {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    let dx = (e.clientX - d.ox) / z,
      dy = (e.clientY - d.oy) / z
    if (e.shiftKey) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0
      else dx = 0
    }
    const column = closest(xs, xs[d.col + (left ? 1 : 0)] + dx, left)
    const row = closest(ys, ys[d.row] + dy, false)
    const key = address(row, column)
    const next = remap(d.index, key)
    return { key, tear: next, x: xs[column + (left ? 1 : 0)], y: ys[row] }
  }
  const preview = pending && tearLayout(pending.tear, xs, ys)
  return (
    <>
      {pending && preview && (
        <>
          <svg
            className="tear-preview"
            viewBox={'0 0 ' + width + ' ' + height}
            style={{ width: width * z, height: height * z }}
          >
            <path d={'M0,0H' + width + 'V' + height + 'H0Z' + preview.clip} fill="#0889ee24" fillRule="evenodd" />
            <path
              d={preview.edge}
              stroke="#0889ee"
              fill="none"
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
          </svg>
          <span className="tear-tip" style={{ left: pending.x * z, top: pending.y * z }}>
            {tr('{0}부터 가리기', pending.key)}
          </span>
        </>
      )}
      {layout.handles.map((q) => {
        const id = keys[q.index],
          label = tr('찢김 시작점 {0}', id)
        return (
          <button
            key={q.index}
            type="button"
            className="table-tear-handle"
            data-active={drag.current?.index === q.index || undefined}
            aria-label={label}
            data-table-selection=""
            data-ui-hint={label}
            aria-description={tr('셀 경계로 끌기 · 방향키 이동 · Shift로 축 고정 · Delete로 해제')}
            style={{ left: q.x * z, top: q.y * z }}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return
              e.preventDefault()
              e.stopPropagation()
              e.currentTarget.focus({ preventScroll: true })
              drag.current = {
                index: q.index,
                pointer: e.pointerId,
                ox: e.clientX,
                oy: e.clientY,
                row: q.row,
                col: q.col,
              }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const t = target(e)
              if (t && t.key !== pending?.key) set(t)
            }}
            onPointerUp={(e) => {
              const t = target(e)
              if (t && t.key !== id) s.setTear(t.tear)
              end()
            }}
            onPointerCancel={end}
            onLostPointerCapture={end}
            onDoubleClick={(e) => {
              e.stopPropagation()
              s.jump(id)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                end()
                s.focus()
                return
              }
              if (e.key === 'Backspace' || e.key === 'Delete') {
                e.preventDefault()
                e.stopPropagation()
                s.setTear(
                  keys.length === 1
                    ? undefined
                    : setTearAddresses(
                        tear,
                        keys.filter((_, i) => i !== q.index),
                      ),
                )
                s.focus()
              }
              if (!e.key.startsWith('Arrow')) return
              e.stopPropagation()
              e.preventDefault()
              if (drag.current) return
              const col = q.col + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0)
              const row = q.row + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0)
              if (row >= 0 && col >= 0 && col < xs.length - 1 && row < ys.length - 1)
                s.setTear(remap(q.index, address(row, col)))
            }}
          >
            <Scissors />
          </button>
        )
      })}
    </>
  )
}
