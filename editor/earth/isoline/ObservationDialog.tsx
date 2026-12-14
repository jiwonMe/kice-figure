import { useMemo, useRef, useState } from 'react'
import { AlertCircle, Check, ClipboardPaste, RotateCcw, Table2, TableProperties } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../../components/ui/dialog'
import { Grid } from '../../charts/Spreadsheet'
import type { Document } from '../../model'
import { isoLine, type FieldEdit } from '../../../src/earth/isoline/edit'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { applyGrid, gridRange, readGrid, type GridMode } from '../../../src/earth/isoline/grid'
import {
  loadSheet,
  asText,
  asRows,
  maxCells,
  observationSheet,
  parseSheet,
  samples,
  type Draft,
} from './observationSheet'
import { ObservationPreview } from './ObservationPreview'
import './observation.css'

type Props = { m: Field; typography?: Document['typography']; save: (edit: FieldEdit) => void }
type Close = { close: () => void }
export function ObservationButton({ compact, ...props }: Props & { compact?: boolean }) {
  const [open, show] = useState(false)
  const rows = props.m.grid?.values
  const label = compact ? '관측값으로 등치선 만들기' : rows ? '저장된 관측표 편집' : '관측표로 그리기'
  return (
    <>
      <button
        onClick={() => show(true)}
        aria-label={label}
        title="관측값을 붙여 넣고 등치선 간격과 수치를 조정하세요"
      >
        <TableProperties />
        <span>{compact ? '관측표' : label}</span>
        {!compact && rows && (
          <small>
            {rows.length} × {rows[0].length}
          </small>
        )}
      </button>
      {open && <ObservationDialog {...props} close={() => show(false)} />}
    </>
  )
}

function ObservationDialog({ m, typography, save, close }: Props & Close) {
  const [sheet, set] = useState<Draft>(() => loadSheet(m.grid ?? samples.기온))
  const [mode, choose] = useState<GridMode>('revise')
  const [active, focus] = useState<string>()
  const apply = useRef<HTMLButtonElement>(null)
  const raw = sheet.raw
  const changed = m.lines.filter((q) => q.gridLevel != null).length
  const preview = useMemo(() => {
    let size: ReturnType<typeof gridRange> | undefined
    try {
      const grid = parseSheet(sheet)
      size = gridRange(grid.values)
      return { result: applyGrid(m, grid, mode), size }
    } catch (e) {
      return { size, error: e instanceof Error ? e.message : '표를 확인하세요.' }
    }
  }, [sheet, mode, m])
  const { result, size } = preview
  const patch = (next: Partial<Draft>) => set((old) => ({ ...old, ...next }))
  function finish() {
    if (!result) return
    close()
    save({ next: result.next, key: isoLine(result.kept) })
  }
  const num = (key: 'step' | 'start' | 'majorEvery', title: string, min?: number) => (
    <label>
      {title}
      <input
        type="number"
        inputMode="decimal"
        min={min}
        placeholder={key === 'start' ? '자동' : ''}
        step={key === 'majorEvery' ? 1 : 'any'}
        value={sheet[key]}
        onChange={(e) => patch({ [key]: e.target.value })}
      />
    </label>
  )
  // A rectangular constant table is editable although no line can be printed yet.
  const matrix = useMemo(() => {
    if (raw == null) return
    try {
      return readGrid(raw)
    } catch {
      return
    }
  }, [raw])
  const big = !!matrix && matrix.length * matrix[0].length > maxCells
  return (
    <Dialog
      open
      onOpenChange={(on) => {
        if (!on) close()
      }}
    >
      <DialogContent
        className="ob-dialog"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDownCapture={(e) => {
          if (e.nativeEvent.isComposing || e.key !== 'Enter' || (!e.ctrlKey && !e.metaKey)) return
          e.preventDefault()
          e.stopPropagation()
          if (e.target instanceof HTMLElement) e.target.blur()
          // A focused spreadsheet cell writes to the draft on blur.
          requestAnimationFrame(() => apply.current?.click())
        }}
      >
        <div className="ob-heading">
          <DialogTitle>
            <TableProperties />
            관측값으로 등치선 만들기
          </DialogTitle>
          <DialogDescription>
            왼쪽 위가 A1입니다. 행은 아래로, 열은 오른쪽으로 같은 간격으로 배치합니다.
          </DialogDescription>
        </div>
        <div className="ob-content">
          <div className="ob-data">
            <div className="ob-space">
              <div className="ob-modes" role="group" aria-label="자료 입력 방식">
                <button
                  aria-pressed={raw == null}
                  disabled={raw != null && (!matrix || big)}
                  onClick={() => {
                    if (matrix) patch({ raw: undefined, rows: asRows(matrix) })
                  }}
                  title={big ? '큰 자료는 텍스트로 편집하세요' : '개별 셀과 범위 편집'}
                >
                  <Table2 />표
                </button>
                <button
                  aria-pressed={raw != null}
                  onClick={() => {
                    if (raw == null) patch({ raw: asText(sheet.rows) })
                  }}
                  title="자료 전체를 붙여넣거나 교체"
                >
                  <ClipboardPaste />
                  텍스트 붙여넣기
                </button>
              </div>
              <div className="ob-sample" role="group" aria-label="예시 자료">
                예시
                {Object.keys(samples).map((name) => (
                  <button onClick={() => set(loadSheet(samples[name]))} key={name}>
                    {name}
                  </button>
                ))}
              </div>
            </div>
            {raw != null ? (
              <div className="ob-raw">
                <textarea
                  autoFocus
                  spellCheck={false}
                  aria-label="관측값 붙여넣기"
                  placeholder={'10, 12, 14\n8, 10, 12'}
                  value={raw}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => patch({ raw: e.target.value })}
                />
                <small>행과 열 이름을 빼고 숫자만 넣으세요. 탭, 쉼표, 공백으로 열을 구분합니다.</small>
              </div>
            ) : (
              <div onFocus={(e) => focus(e.target.dataset.cell)} onBlur={() => focus(undefined)}>
                <Grid
                  title="관측값 표"
                  sheet={observationSheet(sheet.rows)}
                  minColumns={2}
                  maxCells={maxCells}
                  update={(changes) => {
                    if (changes[0]) patch({ rows: changes[0][1] as string[][] })
                  }}
                />
              </div>
            )}
            <div className="ob-space ob-meta">
              <span>
                {size
                  ? size.rows + '행 × ' + size.cols + '열  ·  ' + size.min + ' ~ ' + size.max + sheet.unit
                  : '관측값'}
              </span>
              <button
                title="편집을 시작했을 때의 표와 설정으로 돌아갑니다"
                onClick={() => {
                  set(loadSheet(m.grid ?? samples.기온))
                  choose('revise')
                }}
              >
                <RotateCcw />
                되돌리기
              </button>
            </div>
            <div className="ob-settings">
              <div className="ob-fields">
                {num('step', '수치 간격', 0)}
                {num('start', '첫 수치')}
                {num('majorEvery', '굵은 선 주기', 1)}
                <label>
                  단위
                  <input
                    value={sheet.unit}
                    placeholder="없음"
                    maxLength={20}
                    onChange={(e) => patch({ unit: e.target.value })}
                  />
                </label>
              </div>
              <div className="ob-options">
                <label>
                  수치 표시
                  <select
                    value={sheet.labels}
                    onChange={(e) => patch({ labels: e.target.value as Draft['labels'] })}
                  >
                    <option value="auto">여백에 맞춰</option>
                    <option value="major">굵은 선만</option>
                    <option value="none">표시 안 함</option>
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={sheet.smooth}
                    onChange={(e) => patch({ smooth: e.target.checked })}
                  />
                  부드러운 선
                </label>
                <label title="안으로 갈수록 값이 낮아지는 고리에 짧은 내리막 선을 추가합니다">
                  <input
                    type="checkbox"
                    checked={sheet.hollows}
                    onChange={(e) => patch({ hollows: e.target.checked })}
                  />
                  함몰지 표시
                </label>
              </div>
            </div>
          </div>
          <div className="ob-right">
            {result ? (
              <ObservationPreview
                m={result.next}
                count={result.curves.length}
                active={active}
                typography={typography}
              />
            ) : (
              <div className="ob-error" role="alert">
                <AlertCircle />
                {preview.error}
              </div>
            )}
            {m.lines.length > 0 && (
              <div className="ob-route">
                <label>
                  기존 선 처리
                  <select value={mode} onChange={(e) => choose(e.target.value as GridMode)}>
                    <option value="revise">{changed ? '표에서 만든 선만 갱신' : '직접 그린 선 유지'}</option>
                    {changed > 0 && <option value="add">모든 선을 유지하고 추가</option>}
                    <option value="replace">모든 선 교체</option>
                  </select>
                </label>
                <small data-warning={mode === 'replace'}>
                  {mode === 'replace'
                    ? m.lines.length + '개 선을 모두 교체합니다. 지점과 지도 표시는 유지됩니다.'
                    : changed && mode === 'revise'
                      ? '표에서 만든 ' +
                        changed +
                        '개 선은 이후 편집한 모양까지 다시 그립니다. 직접 그린 선은 유지합니다.'
                      : '기존 ' + m.lines.length + '개 선과 관측점을 그대로 둡니다.'}
                </small>
              </div>
            )}
          </div>
        </div>
        <div className="ob-footer">
          <span>⌘ / Ctrl + Enter로 적용</span>
          <button onClick={close}>취소</button>
          <button className="ob-primary" ref={apply} disabled={!result} onClick={finish}>
            <Check />
            등치선 적용
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
