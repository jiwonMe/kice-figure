import { t } from '../../../src/i18n/index'
import { useMemo, useState, useRef } from 'react'
import {
  ArrowDownToLine,
  ArrowRightToLine,
  ArrowRightLeft,
  ArrowUpDown,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  ScanLine,
  Keyboard,
  CornerDownLeft,
  Sparkle,
  UnfoldHorizontal,
  UnfoldVertical,
  CaseUpper,
} from 'lucide-react'
import { tableSheet } from '../../../src/workspace/sheet'
import { markPath } from '../../model'
import { trackSizes, type TableAxis } from '../../../src/charts/table/sizing'
import { cellValue } from '../../../src/charts/table-compose'
import { NumberInput } from '../../components/ui/number-input'
import { Spreadsheet, type GridLink } from '../Spreadsheet'
import { paired, modes } from './selection'
import { PairControls } from './PairControls'
import { TearControls } from './TearControls'
import { tableKey } from './keyboard'
import type { TableSession } from './useTableSession'

export function RangeBox({ s }: { s: TableSession }) {
  const [draft, set] = useState<string>()
  const [invalid, flag] = useState(false)
  return (
    <input
      aria-label={t('셀 주소')}
      autoComplete="off"
      maxLength={24}
      spellCheck={false}
      className="cell-address"
      data-ui-hint={t('주소로 선택')}
      aria-description={t('B2 또는 A1:C3 입력 후 Enter')}
      aria-invalid={invalid || undefined}
      value={draft ?? s.label}
      placeholder="A1"
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        set(e.target.value)
        flag(false)
      }}
      onBlur={() => {
        set(undefined)
        flag(false)
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.stopPropagation()
          e.preventDefault()
          if (e.key === 'Escape') s.focus()
          else if (!s.jump(e.currentTarget.value)) flag(true)
        }
      }}
    />
  )
}

function SizeField({ s, axis }: { s: TableSession; axis: TableAxis }) {
  const indices = s.indices(axis)
  const sizes = trackSizes(s.grid, axis)
  const n = +sizes[indices[0]].toFixed(3)
  const mixed = indices.some((i) => Math.abs(sizes[i] - n) > 0.001)
  const horizontal = axis === 'col'
  const [short, name, key] = horizontal ? [t('열'), t('열 너비'), 'W'] : [t('행'), t('행 높이'), 'H']
  const Axis = horizontal ? ArrowRightLeft : ArrowUpDown
  const Same = horizontal ? AlignHorizontalSpaceAround : AlignVerticalSpaceAround
  const Fit = horizontal ? UnfoldHorizontal : UnfoldVertical
  return (
    <div className="cell-dimension">
      <span>
        <Axis />
        {short}
      </span>
      <NumberInput
        name={t('선택 {0}', name)}
        value={n}
        mixed={mixed}
        min={1}
        max={100000}
        commit={(v) => s.size(axis, { set: v }, 'field:' + axis + ':' + indices.join(','))}
      />
      <button
        aria-label={t('{0} 같게', name)}
        data-ui-hint=""
        aria-description={t('같은 크기로 분배 · 셀 블록 {0}', key)}
        disabled={indices.length < 2}
        onClick={() => s.size(axis, 'equal')}
      >
        <Same />
      </button>
      <button aria-label={t('내용에 {0} 맞춤', name)} data-ui-hint="" onClick={() => s.size(axis, 'fit')}>
        <Fit />
      </button>
    </div>
  )
}

function Entry({ s }: { s: TableSession }) {
  const [draft, write] = useState<string>()
  const cancel = useRef(false)
  const multiple = s.selected.length > 1
  const mixed = multiple && s.selected.some((c) => cellValue(c.cell) !== s.repeated)
  const apply = () => {
    if (draft !== undefined && !cancel.current && (mixed || draft !== s.repeated)) s.setValue(draft)
    write(undefined)
    cancel.current = false
  }
  return (
    <div className="cell-entry">
      <textarea
        rows={1}
        spellCheck={false}
        aria-label={multiple ? t('선택한 셀 내용') : t('셀 내용')}
        value={draft ?? (mixed ? '' : s.repeated)}
        placeholder={mixed ? t('여러 값 · 입력 시 일괄 변경') : t('내용 입력')}
        onFocus={(e) => e.target.select()}
        onChange={(e) => write(e.target.value)}
        onBlur={apply}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
            e.preventDefault()
            cancel.current = e.key === 'Escape'
            e.currentTarget.blur()
            s.focus()
          }
        }}
      />
      <button
        data-ui-hint=""
        aria-label={multiple ? t('선택한 셀에 적용') : t('셀에 적용')}
        disabled={draft === undefined}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => s.focus()}
      >
        <CornerDownLeft />
      </button>
    </div>
  )
}

export function TablePanel({ s }: { s: TableSession }) {
  const { active, selected, grid } = s
  const sheet = useMemo(() => tableSheet(s.doc, markPath(s.id)), [s.doc, s.id])
  const many = selected.length > 1
  const writable = active && selected.every((c) => !paired(c))
  const link: GridLink = {
    anchor: s.anchor,
    focus: active,
    selected: new Set(selected.map((c) => c.id)),
    related: s.pairNames.length === 2 ? new Set(s.pairNames.map((q) => q.id)) : undefined,
    masked: s.mask
      ? new Set(grid.cells.filter((q) => s.mask?.covered(q.row, q.col, q.colSpan)).map((q) => q.id))
      : undefined,
    tracks: { row: new Set(s.indices('row')), col: new Set(s.indices('col')) },
    label: s.label,
    pick: (p, mods) => s.pick(grid.view(p.row, p.col), mods),
    line: (axis, i, e) => s.pickLine(axis === 'col', i, e, false),
    context: (e, p) => s.context(e, grid.view(p.row, p.col)),
    copy: s.copy,
    paste: s.paste,
    clear: s.clear,
    all: s.all,
    command: (e) => tableKey(s, e, true),
  }
  return (
    <div className="table-side" data-slot="table-inspector" onPointerDown={(e) => e.stopPropagation()}>
      <div className="cell-location">
        <RangeBox s={s} />
        <button
          className="cell-state"
          data-ui-hint=""
          aria-label={t('셀 블록 전환')}
          aria-description={t('F5 · 두 번 눌러 범위 확장 · 세 번 눌러 표 전체')}
          data-mode={s.mode}
          onClick={() => s.block()}
        >
          <ScanLine />
          {active ? modes[s.mode] : t('셀 블록')}
          <kbd>F5</kbd>
        </button>
        <button data-ui-hint="" aria-label={t('표 단축키 보기')} onClick={() => s.open('shortcuts')}>
          <Keyboard />
        </button>
      </div>
      {!active ? (
        <div className="cell-no-focus">
          <ScanLine />
          {t('표에서 편집할 셀을 선택하세요')}
        </div>
      ) : writable ? (
        <Entry key={s.label + ':' + selected.length} s={s} />
      ) : (
        <button className="cell-pair" onClick={() => s.begin(active)}>
          <CaseUpper />
          {s.diagonal ? t('대각선 제목 편집') : s.fraction ? t('분수 편집') : t('현재 셀 편집')}
          <kbd>Enter</kbd>
        </button>
      )}
      {s.m.pairs && <PairControls s={s} />}
      {sheet && <Spreadsheet sheet={sheet} title={t('표 내용')} update={s.update} link={link} />}
      {active && (
        <>
          {writable && (
            <div className="cell-token-row">
              {['○', '×', t('예'), t('아니요'), '㉠'].map((v) => (
                <button
                  key={v}
                  aria-label={t('{0} 입력', v)}
                  data-ui-hint=""
                  aria-description={many ? t('선택한 셀에 일괄 입력') : t('선택한 셀에 입력')}
                  aria-pressed={selected.every((c) => cellValue(c.cell) === v)}
                  onClick={() => s.setValue(v)}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
          <div className="cell-dimensions">
            <SizeField s={s} axis="col" />
            <SizeField s={s} axis="row" />
          </div>
          {many && writable && (
            <div className="cell-fill">
              <button
                data-ui-hint=""
                aria-label={t('자동 채우기')}
                aria-description={t('첫 두 값의 규칙에 맞춰 채우기 · 셀 블록 A')}
                onClick={() => s.fill()}
              >
                <Sparkle />
                {t('자동 채우기 ')}<kbd>A</kbd>
              </button>
              <button
                data-ui-hint=""
                aria-label={t('아래로 채우기')}
                aria-description="Ctrl D"
                disabled={s.indices('row').length < 2}
                onClick={() => s.fill('down', false)}
              >
                <ArrowDownToLine />
              </button>
              <button
                data-ui-hint=""
                aria-label={t('오른쪽으로 채우기')}
                aria-description="Ctrl R"
                disabled={s.indices('col').length < 2}
                onClick={() => s.fill('right', false)}
              >
                <ArrowRightToLine />
              </button>
            </div>
          )}
        </>
      )}
      {!s.m.choices && !s.m.pairs && <TearControls s={s} />}
    </div>
  )
}
