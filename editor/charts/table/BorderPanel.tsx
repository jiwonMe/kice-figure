import { useState } from 'react'
import { Popover } from 'radix-ui'
import { X, RotateCcw, Eraser, Grid2x2 } from 'lucide-react'
import type { TableBorder } from '../../../src/charts/table-types'
import type { BorderTarget } from '../../../src/charts/table/borders'
import { NumberInput } from '../../components/ui/number-input'
import { PaintButton } from '../../properties/PaintPicker'
import type { TableSession } from './useTableSession'

const sides = [
  ['top', '위쪽', 'M3 3H21'],
  ['bottom', '아래쪽', 'M3 21H21'],
  ['left', '왼쪽', 'M3 3V21'],
  ['right', '오른쪽', 'M21 3V21'],
  ['horizontal', '안쪽 가로', 'M3 12H21'],
  ['vertical', '안쪽 세로', 'M12 3V21'],
] as const
const pens = [
  ['solid', '실선'],
  ['dashed', '파선'],
  ['dotted', '점선'],
  ['double', '이중선'],
  ['none', '선 지우기'],
] as const
function Edges({ target }: { target: BorderTarget }) {
  const all = target === 'all'
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      {sides.map(([key, , d], i) => {
        const on = all || target === key || (target === 'outside' && i < 4) || (target === 'inside' && i >= 4)
        return (
          <path
            key={key}
            d={d}
            stroke="currentColor"
            opacity={on ? 1 : 0.4}
            strokeWidth={on ? 2.2 : 1}
            strokeDasharray={on ? undefined : '2 2'}
            strokeLinecap="square"
          />
        )
      })}
    </svg>
  )
}
export function BorderPanel({ s }: { s: TableSession }) {
  const [style, pen] = useState<NonNullable<TableBorder['style']>>('solid')
  const [width, size] = useState(s.m.strokeWidth || 1)
  const [color, ink] = useState(s.m.stroke ?? '#111111')
  const [recent, applied] = useState<BorderTarget>()
  const brush = { style, width, color }
  const draw = (target: BorderTarget) => {
    if (s.border(target, brush)) applied(target)
  }
  return (
    <Popover.Root open={s.borders} onOpenChange={s.borderPanel}>
      <Popover.Trigger
        type="button"
        aria-label="셀 테두리"
        data-ui-hint=""
        aria-description="선 종류와 위치 · 셀 블록 L"
      >
        <Grid2x2 />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="center"
          side="bottom"
          collisionPadding={12}
          sideOffset={10}
          className="table-popover"
          aria-label="셀 테두리 설정"
          data-slot="cell-borders"
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            s.focus()
          }}
        >
          <div className="cell-pop-head">
            <strong>셀 테두리</strong>
            <span>{s.label}</span>
            <Popover.Close aria-label="테두리 닫기">
              <X />
            </Popover.Close>
          </div>
          <div className="table-switches cell-pens">
            {pens.map(([v, title]) => (
              <button
                key={v}
                aria-label={title}
                aria-pressed={style === v}
                data-ui-hint=""
                onClick={() => {
                  pen(v)
                  applied(undefined)
                }}
              >
                {v === 'none' ? (
                  <Eraser />
                ) : (
                  <svg viewBox="0 0 30 16">
                    <path
                      d={v === 'double' ? 'M2 6H28M2 10H28' : 'M2 8H28'}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={v === 'dotted' ? 2.3 : 1.6}
                      strokeDasharray={v === 'dashed' ? '5 2' : v === 'dotted' ? '.01 4' : undefined}
                      strokeLinecap={v === 'dotted' ? 'round' : 'butt'}
                    />
                  </svg>
                )}
              </button>
            ))}
          </div>
          <div className="cell-line-props">
            <PaintButton
              label="셀 테두리 색"
              value={color}
              change={(c) => {
                ink(c)
                applied(undefined)
              }}
            >
              <i style={{ background: color }} />
              {color}
            </PaintButton>
            <label>
              굵기
              <NumberInput
                name="셀 테두리 굵기"
                value={width}
                min={0.1}
                max={32}
                step={0.25}
                commit={(v) => {
                  size(v)
                  applied(undefined)
                }}
              />
            </label>
          </div>
          <div className="cell-edge-grid">
            {([['all', '전체'], ['outside', '바깥쪽'], ['inside', '안쪽'], ...sides] as const).map(
              ([target, title]) => (
                <button
                  key={target}
                  aria-label={title + ' 테두리'}
                  disabled={s.selected.length < 2 && ['inside', 'horizontal', 'vertical'].includes(target)}
                  data-current={recent === target}
                  onClick={() => draw(target)}
                >
                  <Edges target={target} />
                  {title}
                </button>
              ),
            )}
          </div>
          <div className="cell-pop-foot">
            <button
              onClick={() => {
                s.border('all')
                applied(undefined)
              }}
            >
              <RotateCcw />
              기본 선 복원
            </button>
            <Popover.Close>완료</Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
