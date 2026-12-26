import { t } from '../../src/i18n/index'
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
        {t('{0}행 × {1}열', n, k)}
      </output>
      <div role="group" aria-label={t('표 크기 선택')} onPointerLeave={() => hover(undefined)}>
        {Array.from({ length: 60 }, (_, i) => {
          const r = Math.floor(i / 10) + 1,
            c = (i % 10) + 1
          return (
            <button
              key={i}
              aria-label={t('{0}행 {1}열', r, c)}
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
