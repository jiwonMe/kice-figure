import { useRef, useState, type PointerEvent } from 'react'
import { ArrowLeftRight, Minus, Plus } from 'lucide-react'
import { addStop, finishColors, moveStop, reverseGradient, type ColorStop } from '../../src/drawing/gradient'
import { PaintField } from '../properties/PaintField'
import { Numeric } from '../properties/PropertyControls'
import './gradient.css'

export function gradientBar(stops: ColorStop[]) {
  return 'linear-gradient(90deg,' + stops.map((q) => q.color + ' ' + q.offset * 100 + '%').join(',') + ')'
}
const presets = [
  ['metal', '금속'],
  ['glass', '유리'],
  ['tube', '원통'],
  ['depth', '농도'],
] as const
export function GradientEditor({
  value,
  change,
}: {
  value: ColorStop[]
  change: (value: ColorStop[], key?: string) => void
}) {
  const [focus, pick] = useState(0)
  const [draft, preview] = useState<ColorStop[]>()
  const rail = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const stops = draft ?? value
  const i = Math.min(focus, stops.length - 1),
    selected = stops[i]
  if (!selected || stops.length < 2) return null
  const inner = (j: number) => j > 0 && j < value.length - 1
  function at(x: number) {
    const rect = rail.current!.getBoundingClientRect()
    return (x - rect.left) / Math.max(1, rect.width)
  }
  function add(offset?: number) {
    const { next, index } = addStop(value, offset)
    change(next)
    pick(index)
  }
  function remove(j: number) {
    if (!inner(j)) return
    change(value.filter((_, k) => k !== j))
    pick(j - 1)
  }
  function move(e: PointerEvent<HTMLButtonElement>, index: number, finish: boolean) {
    if (!inner(index) || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    if (finish) {
      if (draft) change(moveStop(value, index, at(e.clientX), e.shiftKey))
      preview(undefined)
    } else preview(moveStop(value, index, at(e.clientX), e.shiftKey))
  }
  return (
    <div ref={root} className="color-ramp">
      <div className="gradient-actions">
        <b>그라데이션</b>
        <button
          aria-label="색상 순서 뒤집기"
          data-ui-hint=""
          onClick={() => {
            change(reverseGradient(value))
            pick(value.length - 1 - i)
          }}
        >
          <ArrowLeftRight />
        </button>
        <button aria-label="색상점 추가" data-ui-hint="" aria-description="가장 넓은 구간에 색상점 추가" onClick={() => add()}>
          <Plus />
        </button>
        <button disabled={!inner(i)} aria-label="색상점 삭제" data-ui-hint="" aria-description="선택한 색상점 삭제" onClick={() => remove(i)}>
          <Minus />
        </button>
      </div>
      <div
        className="gradient-rail"
        ref={rail}
        style={{ background: gradientBar(stops) }}
        data-ui-hint="막대를 눌러 색상점을 추가합니다"
        onClick={(e) => {
          if (e.target === e.currentTarget) add(at(e.clientX))
        }}
      >
        {stops.map((q, j) => (
          <button
            key={j}
            className="stop-marker"
            role="slider"
            aria-label={'색상점 ' + (j + 1)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={+(q.offset * 100).toFixed(2)}
            aria-readonly={!inner(j)}
            data-ui-hint="" aria-description={
              (q.offset * 100).toFixed(1) +
              '% · 더블클릭으로 색상 선택' +
              (inner(j) ? ' · 드래그로 위치 조절 · 우클릭으로 삭제' : '')
            }
            data-picked={i === j}
            style={{ left: q.offset * 100 + '%', background: q.color }}
            onClick={(e) => {
              e.stopPropagation()
              pick(j)
            }}
            onDoubleClick={() => root.current?.querySelector<HTMLButtonElement>('.paint-chip')?.click()}
            onContextMenu={(e) => {
              e.preventDefault()
              if (inner(j)) remove(j)
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              pick(j)
              if (inner(j)) e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => move(e, j, false)}
            onPointerUp={(e) => move(e, j, true)}
            onLostPointerCapture={() => preview(undefined)}
            onKeyDown={(e) => {
              if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault()
                remove(j)
              }
              if (inner(j) && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault()
                change(moveStop(stops, j, q.offset + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.1 : 0.01)))
              }
            }}
          />
        ))}
      </div>
      <div className="gradient-fields">
        <PaintField
          key={i}
          name="선택한 색"
          value={selected.color}
          change={(color, key) =>
            change(
              value.map((q, j) => (j === i ? { ...q, color } : q)),
              key,
            )
          }
        />
        {inner(i) && (
          <Numeric
            name="색상점 위치 %"
            value={+(selected.offset * 100).toFixed(2)}
            bounds={[0, 100, 0.1]}
            change={(n, k) => change(moveStop(value, i, n / 100), k)}
          />
        )}
      </div>
      <div className="finish-presets">
        {presets.map(([k, name]) => (
          <button
            key={k}
            onClick={() => {
              change(finishColors[k])
              pick(0)
            }}
            data-ui-hint=""
            aria-label={name + ' 명암'}
          >
            <i style={{ background: gradientBar(finishColors[k]) }} />
            {name}
          </button>
        ))}
      </div>
      <p className="science-help">
        막대를 눌러 색을 추가하고 양쪽으로 끌어 조절하세요. Shift는 10% 단위, 우클릭은 삭제입니다.
      </p>
    </div>
  )
}
