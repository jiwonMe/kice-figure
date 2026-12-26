import { t } from '../../../src/i18n/index'
import { useState, useMemo } from 'react'
import { ArrowLeftRight, ArrowUpDown, ClipboardPaste, Copy, Plus, Grid2x2, Check } from 'lucide-react'
import { DialogTitle, DialogDescription } from '../../components/ui/dialog'
import { NumberInput } from '../../components/ui/number-input'
import { PaintButton } from '../../properties/PaintPicker'
import { cellValue } from '../../../src/charts/table-compose'
import { applyPairMatrix, pairLabel, pairMatrix, readPairMatrix } from '../../../src/charts/table/pair-matrix'
import type { TablePairs } from '../../../src/charts/table-types'
import type { TableSession } from './useTableSession'
import './pair.css'

export function PairControls({ s }: { s: TableSession }) {
  const { m, grid } = s
  const p = m.pairs!
  const n = grid.rows.length
  const edit = (patch: Partial<TablePairs>, key?: string) =>
    s.change(() => ({ ...m, pairs: { ...p, ...patch } }), undefined, key)
  const label = (q: (typeof grid.cells)[number]) => cellValue(q.cell) || q.id
  const fill = p.labelFill ?? '#e6e6e6'
  const [copied, notify] = useState<string>()
  async function copyMatrix() {
    try {
      await navigator.clipboard.writeText(pairMatrix(m))
      notify(t('대칭 행렬을 복사했습니다'))
    } catch {
      notify(t('복사하려면 거리 행렬 창을 여세요'))
    }
  }
  const selectLabels = () => {
    const names = grid.rows.map((_, i) => pairLabel(grid, i))
    s.choose(names)
    s.focus()
  }
  return (
    <div className="pair-controls">
      <div className="pair-summary">
        <button
          data-ui-hint=""
          aria-label={t('항목 이름 모두 선택')}
          aria-description={t('대각선 이름의 글꼴과 채우기를 함께 조절합니다')}
          onClick={selectLabels}
        >
          <Grid2x2 />
          {t('{0}항목 · {1}쌍', n, (n * (n - 1)) / 2)}
        </button>
        <span />
        <button aria-label={t('항목 추가')} data-ui-hint="" disabled={n >= 256} onClick={() => s.add('row')}>
          <Plus />
        </button>
        <button aria-label={t('거리 행렬 붙여넣기')} data-ui-hint="" onClick={() => s.open('matrix')}>
          <ClipboardPaste />
        </button>
        <button aria-label={t('대칭 행렬 복사')} data-ui-hint="" onClick={copyMatrix} onBlur={() => notify(undefined)}>
          {copied === t('대칭 행렬을 복사했습니다') ? <Check /> : <Copy />}
        </button>
      </div>
      {copied && <p role="status">{copied}</p>}
      {s.pairNames.length === 2 && (
        <div className="pair-path">
          <button aria-label={t('{0} 이름 선택', label(s.pairNames[1]))} onClick={() => s.jump(s.pairNames[1].id)}>
            {label(s.pairNames[1])}
          </button>
          <ArrowLeftRight />
          <button aria-label={t('{0} 이름 선택', label(s.pairNames[0]))} onClick={() => s.jump(s.pairNames[0].id)}>
            {label(s.pairNames[0])}
          </button>
        </div>
      )}
      <div className="pair-sides">
        {(['left', 'right'] as const).map((side) => {
          const left = side === 'left',
            checked = (p.side ?? 'left') === side
          return (
            <button key={side} aria-pressed={checked} onClick={() => !checked && s.mirror()}>
              <svg viewBox="0 0 22 17" aria-hidden style={{ transform: left ? undefined : 'scaleX(-1)' }}>
                {[0, 1, 2].flatMap((r) =>
                  Array.from({ length: r + 1 }, (_, c) => (
                    <rect
                      key={r + '-' + c}
                      x={1 + c * 7}
                      y={1 + r * 5}
                      width={6}
                      height={4}
                      rx=".6"
                      fill="currentColor"
                      opacity={r === c ? 1 : 0.45}
                    />
                  )),
                )}
              </svg>
              {t('{0} 계단', left ? t('왼쪽') : t('오른쪽'))}
            </button>
          )
        })}
        <PaintButton
          label={t('항목 기본 배경색')}
          title={t('항목 기본 배경색')}
          className="pair-fill"
          value={fill}
          change={(labelFill, key) => edit({ labelFill }, key)}
          returnFocus={s.focus}
        >
          <span style={{ background: fill }} />
        </PaintButton>
      </div>
      <div className="pair-gaps">
        {(['gapX', 'gapY'] as const).map((k) => {
          const x = k === 'gapX'
          const Icon = x ? ArrowLeftRight : ArrowUpDown
          const name = t('{0} 간격', (x ? t('가로') : t('세로')))
          return (
            <div key={k}>
              <Icon />
              <span>{name}</span>
              <NumberInput
                min={0}
                max={Math.floor(((x ? grid.width : grid.height) / n) * 0.8)}
                name={name}
                value={p[k] ?? 0}
                commit={(v) => edit({ [k]: v }, k)}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
const example = '\t갑\t을\t병\n갑\t\t440\t190\n을\t440\t\t250\n병\t190\t250\t'
export function MatrixDialog({ s, close }: { s: TableSession; close: () => void }) {
  const [raw, set] = useState('')
  const result = useMemo(() => {
    if (!raw.trim()) return {}
    try {
      return { matrix: readPairMatrix(raw) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : t('항목과 값을 확인하세요.') }
    }
  }, [raw])
  const { matrix, error } = result
  function apply() {
    if (!matrix) return
    if (
      s.change(
        () => applyPairMatrix(s.m, matrix),
        (g) => s.choose([g.cells[0]]),
      )
    )
      close()
  }
  return (
    <>
      <DialogTitle>
        <ClipboardPaste />
        {t('거리 행렬 붙여넣기')}
      </DialogTitle>
      <DialogDescription>
        {t('스프레드시트의 첫 행과 첫 열에 같은 항목 이름을 넣어 함께 복사하세요. 양쪽 값이 같거나 한쪽이 비어 있으면 한 쌍으로 합칩니다.')}
      </DialogDescription>
      <div className="matrix-tools">
        <button onClick={() => set(example)}>{t('예시 채우기')}</button>
        <button onClick={() => set(pairMatrix(s.m))}>{t('현재 표 불러오기')}</button>
        <span />
        <button onClick={() => set('')} disabled={!raw}>
          {t('입력 비우기')}
        </button>
      </div>
      <textarea
        autoFocus
        spellCheck={false}
        value={raw}
        aria-label={t('거리 행렬 원본')}
        placeholder={example}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
            e.preventDefault()
            apply()
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
      {matrix && (
        <>
          <div className="matrix-preview" aria-label={t('거리표 미리보기')}>
            {matrix.data.slice(0, 7).map((line, i) => (
              <div key={i} data-side={s.m.pairs?.side}>
                {line.map((v, j) => (
                  <span key={j} data-name={i === j || undefined}>
                    {v}
                  </span>
                ))}
              </div>
            ))}
            {matrix.data.length > 7 && <small>{t('외 {0}항목', matrix.data.length - 7)}</small>}
          </div>
          <p role="status">
            {t('기존 {0}항목을 {1}항목 · {2}쌍으로 교체합니다.', s.grid.rows.length, matrix.labels.length, (matrix.labels.length * (matrix.labels.length - 1)) / 2)}
          </p>
        </>
      )}
      <div className="table-confirm">
        <span />
        <button type="button" onClick={close}>
          {t('취소')}
        </button>
        <button type="submit" onClick={apply} disabled={!matrix}>
          {t('거리표 적용')}<kbd aria-hidden="true">⌘/Ctrl ↵</kbd>
        </button>
      </div>
    </>
  )
}
