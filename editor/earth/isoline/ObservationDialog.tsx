import { t } from '../../../src/i18n/index'
import { NumberInput } from '@/components/ui/number-input'
import { CheckBox } from '@/components/ui/check'
import { SearchSelect } from '@/components/ui/search-select'
import { useMemo, useRef, useState } from 'react'
import {
  CornerDownLeft,
  AlertCircle,
  Check,
  ClipboardPaste,
  RotateCcw,
  Table2,
  TableProperties,
} from 'lucide-react'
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
import { ReliefLibrary } from './ReliefLibrary'
import { SurveySource } from './SurveyPosition'
import { readAddress, type Point } from '../../../src/workspace/sheet'
import './observation.css'

type Props = { m: Field; typography?: Document['typography']; save: (edit: FieldEdit) => void }
type Close = { close: () => void }
export function ObservationButton({ compact, ...props }: Props & { compact?: boolean }) {
  const [open, show] = useState(false)
  const rows = props.m.grid?.values
  const label = compact ? t('관측값으로 등치선 만들기') : rows ? t('저장된 관측표 편집') : t('관측표로 그리기')
  return (
    <>
      <button
        onClick={() => show(true)}
        aria-label={label}
        data-ui-hint="" aria-description={t('관측값을 붙여 넣고 등치선 간격과 수치를 조정하세요')}
      >
        <TableProperties />
        <span>{compact ? t('관측표') : label}</span>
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

/** Direct access for long matrices, including cells outside the rendered window. */
function GoToCell({ rows, jump }: { rows: string[][]; jump: (p: Point) => void }) {
  const [key, type] = useState('')
  const pos = readAddress(key)
  const valid = pos && rows[pos.row]?.[pos.col] != null
  function open() {
    if (valid) {
      type('')
      jump(pos)
    }
  }
  return (
    <label className="ob-goto">
      {t('셀로 이동')}
      <input
        aria-label={t('셀로 이동')}
        placeholder="A1"
        value={key}
        autoComplete="off"
        maxLength={12}
        spellCheck={false}
        aria-invalid={!!key && !valid}
        data-ui-hint={key && !valid ? t('표 안의 셀 주소를 입력하세요') : t('셀 주소를 쓰고 Enter')}
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            e.stopPropagation()
            open()
          } else if (e.key === 'Escape' && key) {
            e.preventDefault()
            e.stopPropagation()
            type('')
          }
        }}
      />
      <button data-ui-hint="" aria-label={t('해당 셀 선택')} disabled={!valid} onClick={open}>
        <CornerDownLeft />
      </button>
    </label>
  )
}

function ObservationDialog({ m, typography, save, close }: Props & Close) {
  const [sheet, set] = useState<Draft>(() => loadSheet(m.grid ?? samples.기온))
  const [mode, choose] = useState<GridMode>('revise')
  const [active, focus] = useState<string>()
  const [jump, go] = useState<Point>()
  const [loading, wait] = useState(false)
  const [relief, pick] = useState<{ next: Field; id: string }>()
  const [revision, revise] = useState(0)
  const table = useMemo(() => observationSheet(sheet.rows), [sheet.rows])
  function replace(draft: Draft, load?: { next: Field; id: string }) {
    focus(undefined)
    go(undefined)
    wait(false)
    pick(load)
    revise((n) => n + 1)
    choose('revise')
    set(draft)
  }
  const apply = useRef<HTMLButtonElement>(null)
  const raw = sheet.raw
  const changed = m.lines.filter((q) => q.gridLevel != null).length
  const preview = useMemo(() => {
    let size: ReturnType<typeof gridRange> | undefined
    try {
      const grid = parseSheet(sheet)
      size = gridRange(grid.values)
      return { result: applyGrid(relief?.next ?? m, grid, mode), size }
    } catch (e) {
      return { size, error: e instanceof Error ? e.message : t('표를 확인하세요.') }
    }
  }, [sheet, mode, m, relief])
  const { result, size } = preview
  const patch = (next: Partial<Draft>) => set((old) => ({ ...old, ...next }))
  function finish() {
    if (!result) return
    close()
    save({ next: result.next, key: result.next.grid?.geo ? '' : isoLine(result.kept) })
  }
  const num = (key: 'step' | 'start' | 'majorEvery', title: string, min?: number) => (
    <label>
      {title}
      <NumberInput
        name={title}
        min={min}
        placeholder={key === 'start' ? t('자동') : undefined}
        optional={key === 'start'}
        integer={key === 'majorEvery'}
        value={sheet[key]}
        preview={(v) => patch({ [key]: v })}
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
        onEscapeKeyDown={(e) => {
          if (e.target instanceof Element && e.target.matches('.number-entry:focus')) e.preventDefault()
        }}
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
            {t('관측값으로 등치선 만들기')}
          </DialogTitle>
          <DialogDescription>
            {t('왼쪽 위가 A1입니다. 미리보기에서 위치를 누르면 해당 셀로 이동합니다.')}
          </DialogDescription>
        </div>
        <div className="ob-content">
          <div className="ob-data">
            <div className="ob-space">
              <div className="ob-modes" role="group" aria-label={t('자료 입력 방식')}>
                <button
                  aria-pressed={raw == null}
                  disabled={raw != null && (!matrix || big)}
                  onClick={() => {
                    if (matrix) patch({ raw: undefined, rows: asRows(matrix) })
                  }}
                  data-ui-hint="" aria-description={big ? t('관측표는 65,536칸까지 사용할 수 있습니다') : t('개별 셀과 범위 편집')}
                >
                  <Table2 />{t('표')}
                </button>
                <button
                  aria-pressed={raw != null}
                  onClick={() => {
                    if (raw == null) patch({ raw: asText(sheet.rows) })
                  }}
                  data-ui-hint="" aria-description={t('자료 전체를 붙여넣거나 교체')}
                >
                  <ClipboardPaste />
                  {t('텍스트 붙여넣기')}
                </button>
              </div>
              <div className="ob-sample" role="group" aria-label={t('예시 자료')}>
                {t('예시')}
                {Object.keys(samples).map((name) => (
                  <button onClick={() => replace(loadSheet(samples[name]))} key={name}>
                    {t(name)}
                  </button>
                ))}
              </div>
            </div>
            <ReliefLibrary
              loading={wait}
              key={revision}
              m={m}
              selected={relief?.id}
              choose={(next, id) => replace(loadSheet(next.grid!), { next, id })}
            />
            {raw != null ? (
              <div className="ob-raw">
                <textarea
                  autoFocus
                  spellCheck={false}
                  aria-label={t('관측값 붙여넣기')}
                  placeholder={'10, 12, 14\n8, 10, 12'}
                  value={raw}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => patch({ raw: e.target.value })}
                />
                <small>{t('행과 열 이름을 빼고 숫자만 넣으세요. 탭, 쉼표, 공백으로 열을 구분합니다.')}</small>
              </div>
            ) : (
              <div onFocus={(e) => focus(e.target.dataset.cell)} onBlur={() => focus(undefined)}>
                <Grid
                  title={t('관측값 표')}
                  windowed
                  key={revision}
                  jump={jump}
                  sheet={table}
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
                  ? t('{0}행 × {1}열  ·  {2} ~ {3}{4}', size.rows, size.cols, size.min, size.max, sheet.unit)
                  : t('관측값')}
              </span>
              {raw == null && <GoToCell key={revision} rows={sheet.rows} jump={go} />}
              <button
                data-ui-hint="" aria-description={t('편집을 시작했을 때의 표와 설정으로 돌아갑니다')}
                onClick={() => {
                  replace(loadSheet(m.grid ?? samples.기온))
                }}
              >
                <RotateCcw />
                {t('되돌리기')}
              </button>
            </div>
            <div className="ob-settings">
              <div className="ob-fields">
                {num('step', t('수치 간격'), 0)}
                {num('start', t('첫 수치'))}
                {num('majorEvery', t('굵은 선 주기'), 1)}
                <label>
                  {t('단위')}
                  <input
                    value={sheet.unit}
                    placeholder={t('없음')}
                    maxLength={20}
                    onChange={(e) => patch({ unit: e.target.value })}
                  />
                </label>
              </div>
              <div className="ob-options">
                <label>
                  {t('수치 표시')}
                  <SearchSelect
                    aria-label={t('수치 표시')}
                    value={sheet.labels}
                    onValueChange={(next) => patch({ labels: next as Draft['labels'] })}
                  >
                    {sheet.survey?.geo?.tags?.length ? <option value="tags">{t('기출 위치')}</option> : null}
                    <option value="auto">{t('여백에 맞춰')}</option>
                    <option value="major">{t('굵은 선만')}</option>
                    <option value="none">{t('표시 안 함')}</option>
                  </SearchSelect>
                </label>
                <label>
                  <CheckBox checked={sheet.smooth} onCheckedChange={(checked) => patch({ smooth: checked })} />
                  {t('부드러운 선')}
                </label>
                <label data-ui-hint={t('안으로 갈수록 값이 낮아지는 고리에 짧은 내리막 선을 추가합니다')}>
                  <CheckBox checked={sheet.hollows} onCheckedChange={(checked) => patch({ hollows: checked })} />
                  {t('함몰지 표시')}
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
                jump={(p) => {
                  if (raw != null && matrix) patch({ raw: undefined, rows: asRows(matrix) })
                  go(p)
                }}
                typography={typography}
              />
            ) : (
              <div className="ob-error" role="alert">
                <AlertCircle />
                {preview.error}
              </div>
            )}
            {sheet.survey?.geo && <SurveySource grid={sheet.survey} />}
            {relief &&
            (m.lines.length ||
              m.stations?.length ||
              m.areas?.length ||
              m.north ||
              m.scaleBar ||
              m.annotations?.length) ? (
              <div className="ob-route">
                <small data-warning="true">
                  {t('적용하면 이 지도의 선, 지점, 구역과 주석이 선택한 지형과 축척으로 교체됩니다. 다른 레이어는 유지됩니다.')}
                </small>
              </div>
            ) : (
              !relief &&
              m.lines.length > 0 && (
                <div className="ob-route">
                  <label>
                    {t('기존 선 처리')}
                    <SearchSelect
                      aria-label={t('기존 선 처리')}
                      value={mode}
                      onValueChange={(next) => choose(next as GridMode)}
                    >
                      <option value="revise">{changed ? t('표에서 만든 선만 갱신') : t('직접 그린 선 유지')}</option>
                      {changed > 0 && <option value="add">{t('모든 선을 유지하고 추가')}</option>}
                      <option value="replace">{t('모든 선 교체')}</option>
                    </SearchSelect>
                  </label>
                  <small data-warning={mode === 'replace'}>
                    {mode === 'replace'
                      ? t('{0}개 선을 모두 교체합니다. 지점과 지도 표시는 유지됩니다.', m.lines.length)
                      : changed && mode === 'revise'
                        ? t('표에서 만든 {0}개 선은 이후 편집한 모양까지 다시 그립니다. 직접 그린 선은 유지합니다.', changed)
                        : t('기존 {0}개 선과 관측점을 그대로 둡니다.', m.lines.length)}
                  </small>
                </div>
              )
            )}
          </div>
        </div>
        <div className="ob-footer">
          <span>{t('⌘ / Ctrl + Enter로 적용')}</span>
          <button onClick={close}>{t('취소')}</button>
          <button className="ob-primary" ref={apply} disabled={!result || loading} onClick={finish}>
            <Check />
            {t('등치선 적용')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
