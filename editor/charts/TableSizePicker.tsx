import { useState } from 'react'
import './table-canvas.css'
export function TableSizePicker({
  rows,
  columns,
  onPick,
}: {
  rows: number
  columns: number
  onPick: (n: number, k: number) => void
}) {
  const [preview, hover] = useState<[number, number]>()
  const [n, k] = preview ?? [rows, columns]
  return (
    <div className="table-size">
      <output>
        {n}행 × {k}열
      </output>
      <div role="group" aria-label="표 크기 선택" onPointerLeave={() => hover(undefined)}>
        {Array.from({ length: 60 }, (_, i) => {
          const r = Math.floor(i / 10) + 1,
            c = (i % 10) + 1
          return (
            <button
              key={i}
              aria-label={r + '행 ' + c + '열'}
              aria-pressed={r === rows && c === columns}
              data-on={r <= n && c <= k}
              onPointerEnter={() => hover([r, c])}
              onClick={() => onPick(r, c)}
            />
          )
        })}
      </div>
    </div>
  )
}
