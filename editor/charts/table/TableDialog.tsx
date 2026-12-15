import { useState } from 'react'
import { Columns3, Rows3, TableCellsSplit, Trash2, Plus, Keyboard } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../../components/ui/dialog'
import { NumberInput } from '../../components/ui/number-input'
import type { TableAxis } from '../../../src/charts/table/sizing'
import { MatrixDialog } from './PairControls'
import { trackLabel } from './selection'
import type { TableSession } from './useTableSession'

const groups = [
  [
    '셀과 셀 블록',
    [
      ['셀 블록 · 범위 확장 · 전체', 'F5', '×1–3'],
      ['커서부터 범위 확장', 'Shift', 'F5'],
      ['열 · 행 선택', 'F7', 'F8'],
      ['블록에서 범위 확장', 'F3'],
      ['블록 해제', 'Esc'],
    ],
  ],
  [
    '블록 편집',
    [
      ['셀 합치기 · 나누기', 'M', 'S'],
      ['너비 · 높이 같게', 'W', 'H'],
      ['테두리 · 배경색', 'L', 'C'],
      ['자동 채우기', 'A'],
      ['행·열 추가', 'Alt', 'Insert'],
      ['행·열 삭제', 'Alt', 'Delete'],
    ],
  ],
  [
    '크기와 순서',
    [
      ['행·열 크기 변경', 'Ctrl', '방향키'],
      ['표 크기를 유지하며 변경', 'Alt', '방향키'],
      ['선택 셀만 변경', 'Shift', '방향키'],
      ['행·열 순서 이동', 'Alt', 'Shift', '방향키'],
      ['행·열 머리글 선택 후 복제', 'Ctrl', 'D'],
    ],
  ],
  [
    '입력과 이동',
    [
      ['셀 입력', 'Enter'],
      ['줄바꿈', 'Shift', 'Enter'],
      ['선택한 셀에 동시 입력', 'Ctrl', 'Enter'],
      ['다음 셀 · 이전 셀', 'Tab', 'Shift Tab'],
      ['밑줄', 'Ctrl', 'U'],
      ['값을 아래 · 오른쪽으로 복사', 'Ctrl D', 'Ctrl R'],
    ],
  ],
] as const

function Shortcuts() {
  return (
    <>
      <DialogTitle>
        <Keyboard />표 단축키
      </DialogTitle>
      <DialogDescription>
        셀을 선택하고 F5로 한글식 셀 블록을 켜세요. 글자를 입력할 때는 영문 키도 그대로 입력됩니다.
      </DialogDescription>
      <div className="table-key-grid">
        {groups.map(([title, keys]) => (
          <section key={title}>
            <h3>{title}</h3>
            {keys.map(([action, ...chords]) => (
              <div key={action}>
                <span>{action}</span>
                {chords.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </div>
            ))}
          </section>
        ))}
      </div>
      <p className="table-key-note">
        Mac에서는 fn + F5를 써 보세요. 행·열 추가와 삭제는 Ctrl + I, Ctrl + ⌫로도 열 수 있습니다. 일반 선택에서
        Shift + 방향키는 범위를 넓힙니다.
      </p>
    </>
  )
}

function SplitPreview({ rows, cols }: { rows: number; cols: number }) {
  const r = Math.min(32, Math.max(1, Math.floor(rows) || 1)),
    c = Math.min(32, Math.max(1, Math.floor(cols) || 1))
  return (
    <div className="table-split-preview" aria-hidden>
      <svg viewBox="0 0 180 96" preserveAspectRatio="none">
        <rect x="0" y="0" width={180 / c} height={96 / r} fill="#0d99ff44" />
        {Array.from({ length: c - 1 }, (_, i) => (
          <path key={'v' + i} d={'M' + (180 * (i + 1)) / c + ',0V96'} />
        ))}
        {Array.from({ length: r - 1 }, (_, i) => (
          <path key={'h' + i} d={'M0,' + (96 * (i + 1)) / r + 'H180'} />
        ))}
      </svg>
    </div>
  )
}

function Operation({ s, close }: { s: TableSession; close: () => void }) {
  const removing = s.dialog === 'delete',
    split = s.dialog === 'split'
  const [axis, track] = useState<TableAxis>(s.tracks?.axis ?? 'row')
  const [before, place] = useState(false)
  const [rows, height] = useState('1'),
    [cols, width] = useState('2'),
    [count, quantity] = useState('1')
  const list = s.indices(axis),
    col = axis === 'col'
  const limit = col ? s.grid.columns.length : s.grid.rows.length
  const n = Number(count),
    r = Number(rows),
    c = Number(cols)
  const good = (v: number, max: number) => Number.isInteger(v) && v >= 1 && v <= max
  const pairs = !!s.m.pairs
  const valid = split
    ? good(c, 32) && good(r, 32) && r * c > 1
    : removing
      ? list.length <= limit - (pairs ? 2 : 1)
      : good(n, pairs ? Math.min(100, 256 - limit) : 100)
  const line = col ? '열' : '행',
    side = before ? (col ? '왼쪽' : '위쪽') : col ? '오른쪽' : '아래쪽'
  const title = pairs
    ? removing
      ? '거리표 항목 삭제'
      : '거리표 항목 추가'
    : split
      ? '셀 나누기'
      : removing
        ? '행·열 삭제'
        : '행·열 추가'
  function submit() {
    if (!valid) return
    const ok = split ? s.divide(r, c) : s.line(axis, removing ? 'delete' : before ? 'before' : 'after', n)
    if (ok) close()
  }
  const Icon = split ? TableCellsSplit : removing ? Trash2 : Plus
  return (
    <form
      className="table-operation"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      onKeyDownCapture={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement) {
          e.preventDefault()
          e.stopPropagation()
          submit()
        }
      }}
    >
      <DialogTitle>
        <Icon />
        {title}
      </DialogTitle>
      <DialogDescription>
        {pairs
          ? trackLabel(axis, list) +
            (removing
              ? '의 항목과 그 항목이 포함된 값을 모두 삭제합니다.'
              : ' ' + side + '에 새 항목을 넣고 반대쪽 축에도 한 칸씩 추가합니다.')
          : split
            ? s.label + '의 각 셀을 균등하게 나눕니다. 내용은 첫 칸에 남습니다.'
            : removing
              ? trackLabel(axis, list) + '과 해당 내용을 삭제합니다.'
              : trackLabel(axis, list) + ' ' + side + '에 새 ' + line + '을 넣습니다.'}
      </DialogDescription>
      {split ? (
        <div className="table-split">
          <SplitPreview rows={r} cols={c} />
          <div>
            <label>
              행
              <NumberInput
                name="나눌 행 수"
                value={rows}
                preview={height}
                min={1}
                max={32}
                integer
                disabled={!!s.m.choices}
              />
            </label>
            <label>
              열<NumberInput name="나눌 열 수" value={cols} preview={width} min={1} max={32} integer />
            </label>
          </div>
          <div className="table-switches">
            {[
              [1, 2],
              [2, 1],
              [2, 2],
              [1, 3],
              [3, 1],
            ].map(([a, b]) => (
              <button
                type="button"
                key={a + '-' + b}
                disabled={!!s.m.choices && a > 1}
                aria-pressed={a === r && b === c}
                onClick={() => {
                  height(String(a))
                  width(String(b))
                }}
              >
                {a} × {b}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="table-switches">
            <button type="button" aria-pressed={!col} onClick={() => track('row')}>
              <Rows3 />
              {pairs ? '행 기준' : '행'}
            </button>
            <button type="button" aria-pressed={col} onClick={() => track('col')}>
              <Columns3 />
              {pairs ? '열 기준' : '열'}
            </button>
          </div>
          {!removing && (
            <div className="add-tracks">
              <div className="table-switches">
                <button type="button" aria-pressed={before} onClick={() => place(true)}>
                  {col ? '왼쪽' : '위쪽'}
                </button>
                <button type="button" aria-pressed={!before} onClick={() => place(false)}>
                  {col ? '오른쪽' : '아래쪽'}
                </button>
              </div>
              <label>
                개수
                <NumberInput name="추가할 개수" value={count} preview={quantity} min={1} max={100} integer />
              </label>
            </div>
          )}
        </>
      )}
      {!valid && (
        <p role="alert">
          {pairs
            ? removing
              ? '항목을 2개 이상 남겨 주세요.'
              : '한 번에 100개, 전체 256개까지 추가할 수 있습니다.'
            : split
              ? '행 또는 열을 두 개 이상으로 나누세요.'
              : removing
                ? '마지막 행과 열은 삭제할 수 없습니다.'
                : '1~100 사이의 수를 입력하세요.'}
        </p>
      )}
      <div className="table-confirm">
        {split && s.canSplit && (
          <button
            type="button"
            onClick={() => {
              if (s.split()) close()
            }}
          >
            기존 병합 해제
          </button>
        )}
        <span />
        <button type="button" onClick={close}>
          취소
        </button>
        <button type="submit" disabled={!valid} data-danger={removing}>
          {split ? '나누기' : removing ? '삭제' : '추가'}
          <kbd aria-hidden="true">↵</kbd>
        </button>
      </div>
    </form>
  )
}

export function TableDialog({ s }: { s: TableSession }) {
  const close = () => s.open(undefined)
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <DialogContent
        className={
          'table-dialog ' +
          (s.dialog === 'shortcuts' ? 'table-key-dialog' : s.dialog === 'matrix' ? 'matrix-dialog' : '')
        }
        onPointerDown={(e) => e.stopPropagation()}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          s.focus()
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {s.dialog === 'shortcuts' ? (
          <Shortcuts />
        ) : s.dialog === 'matrix' ? (
          <MatrixDialog s={s} close={close} />
        ) : (
          <Operation s={s} close={close} />
        )}
      </DialogContent>
    </Dialog>
  )
}
