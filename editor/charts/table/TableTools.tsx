import { t } from '../../../src/i18n/index'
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
  ['#ffffff', t('흰색')],
  ['#e6e6e6', t('연회색')],
  ['#b2b2b2', t('회색')],
  ['#cce6ff', t('하늘색')],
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
      <div className="plot-ink-row" role="group" aria-label={t('선택 셀 도구')}>
        <div className="cell-pack">
          <button
            type="button"
            className="cell-block"
            data-mode={mode}
            aria-pressed={mode !== 'cursor'}
            aria-label={t('셀 블록')}
            data-ui-hint={modes[mode]}
            aria-description={t('F5로 셀 블록, 두 번으로 확장, 세 번으로 표 전체 선택')}
            onClick={() => s.block()}
          >
            <ScanLine />
            <span>{s.label}</span>
          </button>
          <button onClick={() => s.begin(q)} data-ui-hint="" aria-description="Enter · F2" aria-label={t('셀 입력')}>
            <TextCursorInput />
          </button>
        </div>
        <i />
        <div className="cell-pack">
          {s.m.pairs ? (
            <button
              onClick={s.mirror}
              aria-label={t('거리표 좌우 반전')}
              data-ui-hint=""
              aria-description={t('항목과 값을 함께 뒤집습니다')}
            >
              <ArrowLeftRight />
            </button>
          ) : (
            <>
              <button
                aria-label={t('셀 병합')}
                data-ui-hint=""
                aria-description={t('선택한 셀 합치기 · 셀 블록 M')}
                disabled={!s.canMerge}
                onClick={s.merge}
              >
                <TableCellsMerge />
              </button>
              {s.canSplit ? (
                <button aria-label={t('병합 해제')} data-ui-hint="" onClick={s.split}>
                  <TableCellsSplit />
                </button>
              ) : (
                <button
                  aria-label={t('셀 나누기')}
                  data-ui-hint=""
                  aria-description={t('행·열 수를 지정해 나누기 · 셀 블록 S')}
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
                aria-label={t('대각선 윗칸 편집')}
                data-ui-hint=""
                aria-description={t('Tab으로 아랫칸 이동')}
                onClick={() => s.begin(q)}
              >
                {t('윗칸')}
              </button>
              <button
                className="table-half"
                aria-label={t('대각선 아랫칸 편집')}
                data-ui-hint=""
                onClick={() => s.begin(q, 1)}
              >
                {t('아랫칸')}
              </button>
              <button
                aria-label={t('꺾은 머리글')}
                aria-pressed={folded}
                data-current={folded}
                data-ui-hint=""
                onClick={s.toggleFold}
              >
                <FoldGlyph up={up} />
              </button>
              <button aria-label={t('대각선 방향 바꾸기')} data-ui-hint="" onClick={s.flipDivider}>
                <FlipHorizontal2 />
              </button>
            </>
          ) : (
            (
              [
                ['left', t('왼쪽'), AlignLeft],
                ['center', t('가운데'), AlignCenter],
                ['right', t('오른쪽'), AlignRight],
              ] as const
            ).map(([a, name, I]) => (
              <button
                key={a}
                aria-label={t('셀 {0} 정렬', name)}
                data-ui-hint=""
                aria-pressed={selected.every((c) => (c.style.align ?? 'center') === a)}
                onClick={() => paint({ align: a })}
              >
                <I />
              </button>
            ))
          )}
          <NumberInput
            name={t('셀 글자 크기')}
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
                aria-label={t('셀 답란')}
                data-ui-hint=""
                aria-description={t('빈칸에는 (가)부터 자동 번호')}
                aria-pressed={s.decorated('blank')}
                onClick={() => s.decorate('blank')}
              >
                <TextSelect />
              </button>
              <button
                aria-label={t('셀 밑줄')}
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
            aria-label={t('대각선 머리글')}
            aria-pressed={!!diagonal}
            data-ui-hint=""
            aria-description={t('윗칸과 아랫칸을 각각 더블클릭하여 편집')}
            onClick={s.toggleDivider}
          >
            <DiagonalGlyph up={up} />
          </button>
          <button
            aria-label={t('분수 셀')}
            data-ui-hint=""
            aria-description={t('분수와 일반 텍스트 전환')}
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
              aria-label={t('{0} 셀 배경', name)}
              data-ui-hint=""
              aria-description={c}
              onClick={() => paint({ fill: c })}
            >
              <span className="table-swatch" style={{ background: c }} />
            </button>
          ))}
          <PaintButton
            label={t('셀 배경색')}
            title={t('셀 배경색 · 셀 블록 C')}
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
            aria-label={t('표 편집 메뉴')}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              s.menu({ x: r.left, y: r.bottom + 5 })
            }}
          >
            <Ellipsis />
          </button>
          <button aria-label={t('셀 선택 해제')} data-ui-hint="" aria-description="Esc" onClick={() => s.choose([])}>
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
            <span>{t('{0}셀', selected.length)}</span>
            {mode === 'extend' ? (
              <span>{t('방향키로 범위 조절')}</span>
            ) : (
              <>
                {s.canMerge && (
                  <span>
                    <kbd>M</kbd>{t(' 합치기')}
                  </span>
                )}
                {!s.m.pairs && (
                  <span>
                    <kbd>S</kbd>{t(' 나누기')}
                  </span>
                )}
                {s.indices('col').length > 1 && (
                  <span>
                    <kbd>W</kbd>{t(' 너비')}
                  </span>
                )}
                {s.indices('row').length > 1 && (
                  <span>
                    <kbd>H</kbd>{t(' 높이')}
                  </span>
                )}
              </>
            )}
          </>
        ) : s.pairHint ? (
          <span>
            {s.pairNames.length === 1 ? t('항목 이름 · ') : ''}
            {s.pairHint}
          </span>
        ) : masked ? (
          <span>{t('가린 셀은 인쇄되지 않습니다.')}</span>
        ) : null}
        {(mode !== 'cursor' || selected.length > 1 || s.message || masked || s.pairHint) && (
          <button onClick={() => s.open('shortcuts')} aria-label={t('표 단축키')} data-ui-hint="">
            <Keyboard />
          </button>
        )}
      </div>
    </div>
  )
}
