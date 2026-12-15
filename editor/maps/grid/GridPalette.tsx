import { useState } from 'react'
import { PaintBucket, ArrowDown01, Eraser, Check, WholeWord, PanelsTopLeft, CircleDot, Focus } from 'lucide-react'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '../../components/ui/dropdown-menu'
import {
  type GridMapMark as Grid,
  maxGridDots,
  gridFills,
  type GridFill,
  type GridSymbol,
} from '../../../src/maps/grid/types'
import { type Cell, paintCells, cellKey, gridCells, addGridPoint } from '../../../src/maps/grid/edit'
import { partSelection } from '../../canvas/selection'
import { cellPick } from './cell-selection'
import type { SelectionTools } from '../../canvas/useSelection'
import { markPath, type Update } from '../../model'
import { Section } from '../../properties/PropertyControls'
import './grid.css'

export const colors: Record<GridFill, string> = {
  '': '흰색',
  gray: '회색',
  light: '연한 회색',
  black: '검정',
  hatch: '사선',
  lines: '가로줄',
  cross: '교차선',
}
export const symbols: Record<GridSymbol, string> = {
  white: '흰색',
  gray: '회색',
  light: '연한 회색',
  black: '검정',
  hatch: '사선',
  lines: '가로줄',
  cross: '교차선',
  dot: '분포점',
  target: '기준점',
  road: '도로',
}
export function Swatch({ fill }: { fill: GridFill }) {
  return <span className="grid-swatch" data-fill={fill} aria-hidden="true" />
}
export function GridPalette({ fill, set }: { fill?: GridFill; set: (k: GridFill) => void }) {
  return (
    <div className="grid-palette" role="group" aria-label="격자 채우기">
      {gridFills.map((k) => (
        <button
          key={k}
          aria-label={colors[k] + ' 채우기'}
          data-ui-hint="" aria-description={colors[k]}
          aria-pressed={k === fill}
          onClick={() => set(k)}
        >
          <Swatch fill={k} />
        </button>
      ))}
    </div>
  )
}
function common(m: Grid, items: Cell[]) {
  const unique = new Set(items.map((q) => m.panels[q.i].fills?.[q.r]?.[q.c] ?? ''))
  return unique.size === 1 ? unique.values().next().value : undefined
}
function sequence(m: Grid, items: Cell[], letters = false) {
  const sorted = [...items].sort((a, b) => a.i - b.i || a.r - b.r || a.c - b.c)
  return paintCells(m, sorted, (_, k) => ({ value: letters ? String.fromCharCode(65 + k) : k + 1 }))
}
type Props = { tools: SelectionTools; update: Update }
export function GridMenu({ tools: t, update }: Props) {
  const m = t.grid
  if (!m) return null
  const items = gridCells(
      m,
      t.parts.map((q) => q.focus),
    ),
    id = t.ids[0]
  if (!items.length || items.length !== t.parts.length) return null
  const save = (n: Grid) => update([[markPath(id), n]])
  const here = items[0],
    fill = common(m, items)
  const choose = (list: Cell[]) => t.select(partSelection(id, list.map(cellPick)))
  const place = (shared: boolean) => {
    const { next, key } = addGridPoint(m, here.i, { c: here.c + 0.5, r: here.r + 0.5 }, shared)
    t.editGrid(next, key)
  }
  return (
    <>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <PaintBucket />칸 채우기
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="selection-menu">
          {gridFills.map((k) => (
            <DropdownMenuItem key={k} onSelect={() => save(paintCells(m, items, { fill: k }))}>
              <Swatch fill={k} />
              {colors[k]}
              {fill === k && <Check />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      {items.length > 1 ? (
        <>
          <DropdownMenuItem onSelect={() => save(sequence(m, items))}>
            <ArrowDown01 />
            1부터 번호 매기기
          </DropdownMenuItem>
          {items.length <= 26 && (
            <DropdownMenuItem onSelect={() => save(sequence(m, items, true))}>
              <WholeWord />
              A부터 기호 넣기
            </DropdownMenuItem>
          )}
        </>
      ) : (
        <>
          <DropdownMenuItem
            disabled={(m.panels[here.i].dots?.length ?? 0) >= maxGridDots}
            onSelect={() => place(false)}
          >
            <CircleDot />칸 중앙에 분포점
          </DropdownMenuItem>
          <DropdownMenuItem disabled={(m.targets?.length ?? 0) >= maxGridDots} onSelect={() => place(true)}>
            <Focus />
            모든 지도에 기준점
          </DropdownMenuItem>
        </>
      )}
      {m.panels.length > 1 && (
        <DropdownMenuItem
          onSelect={() => {
            const cells = new Map<string, Cell>()
            for (const c of items)
              for (let i = 0; i < m.panels.length; i++) {
                const q = { ...c, i }
                cells.set(cellKey(q), q)
              }
            choose([...cells.values()])
          }}
        >
          <PanelsTopLeft />
          다른 지도의 같은 칸 선택
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => save(paintCells(m, items, { value: '' }))}>
        <Eraser />칸 내용만 지우기
      </DropdownMenuItem>
    </>
  )
}
export function GridBatch({ tools: t, update }: Props) {
  const [value, write] = useState('')
  const m = t.grid
  if (!m) return null
  const items = gridCells(
    m,
    t.parts.map((q) => q.focus),
  )
  if (!items.length || items.length !== t.parts.length) return null
  const save = (n: Grid) => update([[markPath(t.ids[0]), n]])
  return (
    <Section name={'선택한 ' + items.length + '칸'} summary="채우기 · 번호 매기기">
      <div className="grid-batch">
        <GridPalette fill={common(m, items)} set={(fill) => save(paintCells(m, items, { fill }))} />
        <form
          data-property-name="선택 칸에 넣을 값"
          data-property-kind="text"
          onSubmit={(e) => {
            e.preventDefault()
            save(paintCells(m, items, { value }))
          }}
        >
          <input
            placeholder="같은 값 입력"
            aria-label="선택 칸에 넣을 값"
            value={value}
            onChange={(e) => write(e.target.value)}
          />
          <button type="submit" data-ui-hint="" aria-label="선택한 모든 칸에 적용">
            <Check />
          </button>
        </form>
        <div className="science-row">
          <button onClick={() => save(sequence(m, items))}>
            <ArrowDown01 />
            번호 매기기
          </button>
          {items.length <= 26 && (
            <button onClick={() => save(sequence(m, items, true))}>
              <WholeWord />
              A부터
            </button>
          )}
        </div>
        <p>위에서 아래로, 같은 행은 왼쪽부터 값을 넣습니다.</p>
      </div>
    </Section>
  )
}
