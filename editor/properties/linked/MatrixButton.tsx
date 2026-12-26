import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { Table2, Undo2, Redo2 } from 'lucide-react'
import { Grid } from '../../charts/Spreadsheet'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../../components/ui/dialog'
import { columnName, type Sheet } from '../../../src/workspace/sheet'
import type { Change } from '../../../src/workspace/figure-path'
import type { Field, Value } from '../../../src/authoring/fields'
import { readMatrix } from '../../../src/authoring/matrix'

type Props = { field: Field; value: Value; update: (v: Value) => void | string; headers?: string[] }
function read(f: Field, v: Value) {
  let raw: unknown[][]
  try {
    raw = f.read(v) as unknown[][]
  } catch {
    raw =
      f.kind === 'cells'
        ? readMatrix(v)
        : String(v)
            .trim()
            .split(/\r?\n|;/)
            .map((r) => r.trim().split(/[\s,]+/))
  }
  const w = f.columns ?? Math.min(f.maxColumns ?? 16, Math.max(2, ...raw.map((r) => r.length)))
  return Array.from({ length: Math.max(1, Math.min(f.max ?? 48, raw.length)) }, (_, i) =>
    Array.from({ length: w }, (_, j) => String(raw[i]?.[j] ?? '')),
  )
}
export function MatrixButton(props: Props) {
  const [open, set] = useState(false)
  return (
    <>
      <button className="linked-grid-open" onClick={() => set(true)} aria-label={t('{0} 표로 편집', props.field.label)}>
        <Table2 />
        <span>{props.field.label}</span>{t('표 편집')}
      </button>
      {open && <Edit {...props} close={() => set(false)} />}
    </>
  )
}
function Edit({ field: f, value, update, close, headers }: Props & { close: () => void }) {
  const [warning, warn] = useState<{ draft: string[][]; reason: string }>()
  const [undo, past] = useState<string[][][]>([])
  const [redo, next] = useState<string[][][]>([])
  const [draft, write] = useState(() => read(f, value))
  const w = draft[0].length,
    h = draft.length,
    max = f.max ?? 48,
    cols = f.columns ?? f.maxColumns ?? 16
  function commit(rows: string[][]): Change[] {
    return [[[], rows]]
  }
  const sheet: Sheet = {
    headers: Array.from({ length: w }, (_, j) => columnName(j) + (headers?.[j] ? ' · ' + headers[j] : '')),
    rows: draft.map((row) => row.map((value) => ({ value }))),
    write: ({ row, col }, values) => {
      const height = Math.max(h, row + values.length),
        width = Math.max(w, col + Math.max(...values.map((q) => q.length)))
      if (height > max || width > cols) throw Error(t('최대 {0}행, {1}열까지 입력할 수 있습니다.', max, cols))
      return commit(
        Array.from({ length: height }, (_, r) =>
          Array.from({ length: width }, (_, c) => values[r - row]?.[c - col] ?? draft[r]?.[c] ?? ''),
        ),
      )
    },
    append: h < max ? () => commit([...draft, Array(w).fill('')]) : undefined,
    removeRow: h > Math.max(1, f.min ?? 1) ? (i) => commit(draft.filter((_, j) => i !== j)) : undefined,
    resizeColumns: f.columns
      ? undefined
      : (i) => {
          if (i === undefined && w >= cols) throw Error(t('열은 최대 {0}개까지입니다.', cols))
          return commit(draft.map((q) => (i === undefined ? [...q, ''] : q.filter((_, j) => i !== j))))
        },
  }
  let problem = warning?.draft === draft ? warning.reason : ''
  try {
    f.read(draft)
  } catch (e) {
    problem = (e as Error).message
  }
  function back() {
    if (undo.length) {
      next([draft, ...redo])
      write(undo.at(-1)!)
      past(undo.slice(0, -1))
    }
  }
  function forward() {
    if (redo.length) {
      past([...undo, draft])
      write(redo[0])
      next(redo.slice(1))
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <DialogContent
        className="sheet-dialog linked-table-dialog"
        onKeyDown={(e) => {
          e.stopPropagation()
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault()
            if (e.shiftKey) forward()
            else back()
          }
        }}
      >
        <DialogTitle>{f.label}</DialogTitle>
        <DialogDescription>
          {t('표에서 복사한 값을 붙여넣으세요. Enter로 아래로, Tab으로 오른쪽으로 이동합니다.')}
        </DialogDescription>
        <Grid
          title={t('{0} 입력표', f.label)}
          sheet={sheet}
          maxCells={h * cols}
          update={(changes) => {
            const rows = changes[0]?.[1]
            if (Array.isArray(rows)) {
              past([...undo.slice(-39), draft])
              next([])
              write(rows)
            }
          }}
        />
        <div className="linked-sheet-actions">
          <button disabled={!undo.length} onClick={back} aria-label={t('표 입력 취소')}>
            <Undo2 />
          </button>
          <button disabled={!redo.length} onClick={forward} aria-label={t('표 입력 다시 실행')}>
            <Redo2 />
          </button>
          {problem ? (
            <span role="alert">{problem}</span>
          ) : (
            <span>
              {t('{0}행 · {1}열', h, w)}
            </span>
          )}
          <button onClick={close}>{t('취소')}</button>
          <button
            disabled={!!problem}
            onClick={() => {
              const reason = update(f.read(draft))
              if (reason) warn({ draft, reason })
              else close()
            }}
          >
            {t('표 적용')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
