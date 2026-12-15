import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  TableCellsMerge,
  TableCellsSplit,
  Divide,
  FlipHorizontal2,
  ArrowLeftRight,
  Check,
  Ellipsis,
  ScanLine,
  TextSelect,
  Underline,
  TextCursorInput,
  Keyboard,
} from 'lucide-react'
import { NumberInput } from '../../components/ui/number-input'
import { PaintButton } from '../../properties/PaintPicker'
import { FoldGlyph, DiagonalGlyph } from '../DiagonalCell'
import { modes, paired } from './selection'
import { BorderPanel } from './BorderPanel'
import type { TableSession } from './useTableSession'

const colors = [
  ['#ffffff', '흰색'],
  ['#e6e6e6', '연회색'],
  ['#b2b2b2', '회색'],
  ['#cce6ff', '하늘색'],
]
export function TableTools({ s }: { s: TableSession }) {
  const { active: q, selected, mode, up, folded, diagonal, paint } = s
  if (!q) return null
  const masked = s.mask?.covered(q.row, q.col, q.colSpan)
  const size = q.style.fontSize ?? 18
  const sameSize = selected.every((c) => (c.style.fontSize ?? 18) === size)
  const fill = q.style.fill ?? '#ffffff'
  const different = selected.some((c) => (c.style.fill ?? '#ffffff') !== fill)
  return (
    <div
      className="float plot-ink table-tools"
      data-slot="plot-ink"
      data-table-selection=""
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row" role="group" aria-label="선택 셀 도구">
        <div className="cell-pack">
          <button
            type="button"
            className="cell-block"
            data-mode={mode}
            aria-pressed={mode !== 'cursor'}
            aria-label="셀 블록"
            data-ui-hint={modes[mode]}
            aria-description="F5로 셀 블록, 두 번으로 확장, 세 번으로 표 전체 선택"
            onClick={() => s.block()}
          >
            <ScanLine />
            <span>{s.label}</span>
          </button>
          <button onClick={() => s.begin(q)} data-ui-hint="" aria-description="Enter · F2" aria-label="셀 입력">
            <TextCursorInput />
          </button>
        </div>
        <i />
        <div className="cell-pack">
          {s.m.pairs ? (
            <button
              onClick={s.mirror}
              aria-label="거리표 좌우 반전"
              data-ui-hint=""
              aria-description="항목과 값을 함께 뒤집습니다"
            >
              <ArrowLeftRight />
            </button>
          ) : (
            <>
              <button
                aria-label="셀 병합"
                data-ui-hint=""
                aria-description="선택한 셀 합치기 · 셀 블록 M"
                disabled={!s.canMerge}
                onClick={s.merge}
              >
                <TableCellsMerge />
              </button>
              {s.canSplit ? (
                <button aria-label="병합 해제" data-ui-hint="" onClick={s.split}>
                  <TableCellsSplit />
                </button>
              ) : (
                <button
                  aria-label="셀 나누기"
                  data-ui-hint=""
                  aria-description="행·열 수를 지정해 나누기 · 셀 블록 S"
                  onClick={() => s.open('split')}
                >
                  <TableCellsSplit />
                </button>
              )}
            </>
          )}
          {!s.m.choices && <BorderPanel s={s} />}
        </div>
        <i />
        <div className="cell-pack">
          {diagonal ? (
            <>
              <button
                className="table-half"
                aria-label="대각선 윗칸 편집"
                data-ui-hint=""
                aria-description="Tab으로 아랫칸 이동"
                onClick={() => s.begin(q)}
              >
                윗칸
              </button>
              <button
                className="table-half"
                aria-label="대각선 아랫칸 편집"
                data-ui-hint=""
                onClick={() => s.begin(q, 1)}
              >
                아랫칸
              </button>
              <button
                aria-label="꺾은 머리글"
                aria-pressed={folded}
                data-current={folded}
                data-ui-hint=""
                onClick={s.toggleFold}
              >
                <FoldGlyph up={up} />
              </button>
              <button aria-label="대각선 방향 바꾸기" data-ui-hint="" onClick={s.flipDivider}>
                <FlipHorizontal2 />
              </button>
            </>
          ) : (
            (
              [
                ['left', '왼쪽', AlignLeft],
                ['center', '가운데', AlignCenter],
                ['right', '오른쪽', AlignRight],
              ] as const
            ).map(([a, name, I]) => (
              <button
                key={a}
                aria-label={'셀 ' + name + ' 정렬'}
                data-ui-hint=""
                aria-pressed={selected.every((c) => (c.style.align ?? 'center') === a)}
                onClick={() => paint({ align: a })}
              >
                <I />
              </button>
            ))
          )}
          <NumberInput
            name="셀 글자 크기"
            key={q.id}
            value={size}
            mixed={!sameSize}
            min={1}
            max={512}
            commit={(fontSize) => paint({ fontSize }, 'text:' + s.label)}
          />
        </div>
        <i />
        <div className="cell-pack">
          {!paired(q) && (
            <>
              <button
                aria-label="셀 답란"
                data-ui-hint=""
                aria-description="빈칸에는 (가)부터 자동 번호"
                aria-pressed={s.decorated('blank')}
                onClick={() => s.decorate('blank')}
              >
                <TextSelect />
              </button>
              <button
                aria-label="셀 밑줄"
                data-ui-hint=""
                aria-description="Ctrl U"
                aria-pressed={s.decorated('underline')}
                onClick={() => s.decorate('underline')}
              >
                <Underline />
              </button>
            </>
          )}
          <button
            aria-label="대각선 머리글"
            aria-pressed={!!diagonal}
            data-ui-hint=""
            aria-description="윗칸과 아랫칸을 각각 더블클릭하여 편집"
            onClick={s.toggleDivider}
          >
            <DiagonalGlyph up={up} />
          </button>
          <button
            aria-label="분수 셀"
            data-ui-hint=""
            aria-description="분수와 일반 텍스트 전환"
            aria-pressed={s.fraction}
            onClick={s.toggleFraction}
          >
            <Divide />
          </button>
        </div>
        <i />
        <div className="cell-pack">
          {colors.map(([c, name]) => (
            <button
              key={c}
              className="cell-quick-fill"
              aria-label={name + ' 셀 배경'}
              data-ui-hint=""
              aria-description={c}
              onClick={() => paint({ fill: c })}
            >
              <span className="table-swatch" style={{ background: c }} />
            </button>
          ))}
          <PaintButton
            label="셀 배경색"
            title="셀 배경색 · 셀 블록 C"
            className="table-ink"
            value={fill}
            change={(fill, key) => paint({ fill }, key)}
            triggerRef={s.color}
            returnFocus={s.focus}
          >
            <span className="table-swatch" data-mixed={different || undefined} style={{ background: fill }} />
          </PaintButton>
        </div>
        <i />
        <div className="cell-pack">
          <button
            data-ui-hint=""
            aria-label="표 편집 메뉴"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              s.menu({ x: r.left, y: r.bottom + 5 })
            }}
          >
            <Ellipsis />
          </button>
          <button aria-label="셀 선택 해제" data-ui-hint="" aria-description="Esc" onClick={() => s.choose([])}>
            <Check />
          </button>
        </div>
      </div>
      <div className="cell-feedback" aria-live="polite" aria-atomic="true">
        {s.message ? (
          <span>{s.message}</span>
        ) : mode !== 'cursor' || selected.length > 1 ? (
          <>
            <strong>{modes[mode]}</strong>
            <span>{selected.length}셀</span>
            {mode === 'extend' ? (
              <span>방향키로 범위 조절</span>
            ) : (
              <>
                {s.canMerge && (
                  <span>
                    <kbd>M</kbd> 합치기
                  </span>
                )}
                {!s.m.pairs && (
                  <span>
                    <kbd>S</kbd> 나누기
                  </span>
                )}
                {s.indices('col').length > 1 && (
                  <span>
                    <kbd>W</kbd> 너비
                  </span>
                )}
                {s.indices('row').length > 1 && (
                  <span>
                    <kbd>H</kbd> 높이
                  </span>
                )}
              </>
            )}
          </>
        ) : s.pairHint ? (
          <span>
            {s.pairNames.length === 1 ? '항목 이름 · ' : ''}
            {s.pairHint}
          </span>
        ) : masked ? (
          <span>가린 셀은 인쇄되지 않습니다.</span>
        ) : null}
        {(mode !== 'cursor' || selected.length > 1 || s.message || masked || s.pairHint) && (
          <button onClick={() => s.open('shortcuts')} aria-label="표 단축키" data-ui-hint="">
            <Keyboard />
          </button>
        )}
      </div>
    </div>
  )
}
