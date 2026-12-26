import { t } from '../../src/i18n/index'
import { CheckBox } from '@/components/ui/check'
import { useEffect, useRef, useState } from 'react'
import { Check, LayoutGrid, LoaderCircle, RotateCcw, X } from 'lucide-react'
import {
  maxPanels,
  panelGrid,
  panelLabels,
  type PanelSettings,
  type GridSource,
  type GridPanel,
} from '../../src/workspace/panel-grid'
import { Dialog, DialogTitle, DialogContent, DialogDescription } from '../components/ui/dialog'
import { Numeric } from '../properties/PropertyControls'
import { Pick } from '../properties/DialFields'
import { draw, drawingElement, type Drawing } from '../render'
import './arrange-panels.css'

type Preview = { settings: PanelSettings; sources: GridSource['sources'] } & (
  | { panel: GridPanel; drawing: Drawing }
  | { error: string }
)
type Props = {
  source: GridSource
  close: () => void
  apply: (panel: GridPanel, drawing: Drawing) => Promise<boolean>
}

function presets({ repeat, initial: { count } }: GridSource): [string, number, number, PanelSettings['label']?][] {
  if (repeat)
    return [
      [t('2개 비교'), 2, 2, 'hangul'],
      [t('3개 비교'), 3, 3, 'hangul'],
      ['2 × 2', 4, 2, 'none'],
      [t('5지선다'), 5, 3, 'numbers'],
    ]
  const lines: [string, number, number][] = [
    [t('가로 한 줄'), count, count],
    [t('세로 한 줄'), count, 1],
  ]
  if (count > 2) lines.push([t('격자'), count, Math.ceil(Math.sqrt(count))])
  return lines
}

export function ArrangePanels({ source, close, apply }: Props) {
  const { board, repeat, initial } = source
  const [settings, set] = useState(initial)
  const [sources, reorder] = useState(source.sources)
  const [first, choose] = useState<number>()
  const [preview, show] = useState<Preview>()
  const [saving, save] = useState(false)
  const [problem, fail] = useState('')
  const [requested, request] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const latest = preview?.settings === settings && preview.sources === sources ? preview : undefined
  const ready = latest && 'panel' in latest ? latest : undefined
  const error = latest && 'error' in latest ? latest.error : problem

  useEffect(() => {
    let cancelled = false
    const delay = setTimeout(async () => {
      try {
        const panel = panelGrid({ ...source, sources }, settings)
        const drawing = await draw(panel.doc)
        if (cancelled) return
        host.current?.replaceChildren(drawingElement(drawing.svg, panel.hidden))
        show({ settings, sources, panel, drawing })
      } catch (e) {
        if (!cancelled)
          show({ settings, sources, error: e instanceof Error ? e.message : t('배치를 확인할 수 없어요.') })
      }
    }, 55)
    return () => {
      cancelled = true
      clearTimeout(delay)
    }
  }, [source, settings, sources])

  function patch(next: Partial<PanelSettings>) {
    fail('')
    choose(undefined)
    set((prev) => ({ ...prev, ...next }))
  }
  function reset() {
    patch(initial)
    reorder(source.sources)
  }
  function swap(i: number) {
    if (first === undefined) {
      choose(i)
      return
    }
    choose(undefined)
    if (first === i) return
    const order = sources.slice()
    ;[order[first], order[i]] = [order[i], order[first]]
    reorder(order)
    fail('')
  }
  async function commit() {
    if (!ready || saving) return
    save(true)
    try {
      if (await apply(ready.panel, ready.drawing)) close()
      else fail(t('배치를 적용하지 못했어요. 선택한 레이어를 다시 확인해 주세요.'))
    } finally {
      save(false)
    }
  }

  // A numeric field commits on blur. Wait for the preview of the new value
  // before honoring a shortcut pressed during typing.
  useEffect(() => {
    if (requested && latest) {
      request(false)
      if (ready) void commit()
    }
  }, [requested, latest])
  const { count, columns, gap, margin, label, numberSize, fit, area, centerEnd } = settings
  const space = area === 'page' ? board : source.selection
  const limit = Math.max(1, Math.ceil(Math.min(space.w, space.h) / 2))
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !saving) close()
      }}
    >
      <DialogContent
        className="panel-layout"
        showCloseButton={false}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
            e.preventDefault()
            if (e.target instanceof HTMLInputElement) {
              if (e.target.closest('[data-invalid=true]')) return
              e.target.blur()
            }
            request(true)
          }
        }}
      >
        <div className="pl-heading">
          <LayoutGrid />
          <DialogTitle>{t('비교·선택지 배치')}</DialogTitle>
          <DialogDescription>
            {repeat ? t('선택한 레이어를 반복해서 배치합니다.') : t('{0}개 레이어를 선택한 순서로 배치합니다.', count)}
          </DialogDescription>
          <button disabled={saving} aria-label={t('배치 창 닫기')} onClick={close}>
            <X />
          </button>
        </div>
        <div className="pl-options">
          {presets(source).map(([name, n, c, style]) => (
            <button
              key={name}
              aria-pressed={count === n && columns === c && (!style || label === style)}
              onClick={() => patch({ count: n, columns: c, label: style ?? label })}
            >
              <span aria-hidden style={{ gridTemplateColumns: 'repeat(' + c + ',1fr)' }}>
                {Array.from({ length: n }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              {name}
            </button>
          ))}
        </div>
        <div className="pl-content">
          <div className="pl-sheet">
            <div className="pl-space">
              <div
                className="pl-page"
                style={{
                  width: 'min(100cqw, ' + (100 * board.w) / board.h + 'cqh)',
                  aspectRatio: String(board.w / board.h),
                }}
              >
                <div className="pl-preview" ref={host} aria-hidden style={{ opacity: error ? 0.35 : 1 }} />
                {!repeat &&
                  ready?.panel.cells.map(({ x, y, w, h }, i) => (
                    <button
                      key={i}
                      className="pl-cell"
                      style={{
                        left: (x / board.w) * 100 + '%',
                        top: (y / board.h) * 100 + '%',
                        width: (w / board.w) * 100 + '%',
                        height: (h / board.h) * 100 + '%',
                      }}
                      aria-label={t('{0}번 칸', i + 1)}
                      aria-pressed={first === i}
                      onClick={() => swap(i)}
                    />
                  ))}
              </div>
            </div>
            <div className="pl-info" role="status">
              {!latest ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  {t('미리보기 준비 중')}
                </>
              ) : error ? (
                <span role="alert">{error}</span>
              ) : repeat ? (
                t('배치 후 각 칸의 내용을 따로 편집할 수 있어요.')
              ) : first === undefined ? (
                t('두 칸을 차례로 눌러 위치를 바꿔 보세요.')
              ) : (
                t('{0}번 칸과 위치를 바꿀 칸을 선택하세요.', first + 1)
              )}
            </div>
          </div>
          <div className="pl-settings">
            <Pick
              label={t('배치 영역')}
              value={area}
              change={(v) => patch({ area: v as PanelSettings['area'] })}
              options={[
                ['page', t('도판 전체')],
                ['selection', t('선택 영역 안')],
              ]}
            />
            <div className="pl-pair">
              {repeat ? (
                <Numeric
                  name={t('개수')}
                  value={count}
                  bounds={[2, maxPanels, 1]}
                  change={(n) => patch({ count: n, columns: Math.min(n, columns) })}
                />
              ) : (
                <span>{t('총 {0}개', count)}</span>
              )}
              <Numeric
                name={t('열 수')}
                value={columns}
                bounds={[1, count, 1]}
                change={(columns) => patch({ columns })}
              />
            </div>
            <div className="pl-pair">
              <Numeric name={t('간격')} value={gap} bounds={[0, limit, 1]} change={(gap) => patch({ gap })} />
              <Numeric name={t('여백')} value={margin} bounds={[0, limit, 1]} change={(margin) => patch({ margin })} />
            </div>
            {!!(count % columns) && (
              <label className="pl-check">
                <CheckBox
                  checked={centerEnd}
                  onCheckedChange={(checked) => patch({ centerEnd: checked })}
                />
                {t('마지막 줄 가운데 정렬')}
              </label>
            )}
            <div className="pl-rule" />
            <Pick
              label={t('크기')}
              value={fit}
              change={(v) => patch({ fit: v as PanelSettings['fit'] })}
              options={(
                [
                  ['shrink', t('넘칠 때만 축소')],
                  ['same', repeat ? t('칸에 맞추기') : t('같은 비율로 조절')],
                  ['each', t('각 칸에 맞추기')],
                ] as [string, string][]
              ).slice(0, repeat ? 2 : 3)}
            />
            <Pick
              label={t('번호')}
              options={Object.entries(panelLabels).map(([key, name]): [string, string] => [key, t(name)])}
              value={label}
              change={(v) => patch({ label: v as PanelSettings['label'] })}
            />
            {label !== 'none' && (
              <Numeric
                name={t('번호 크기')}
                value={numberSize}
                bounds={[1, limit, 1]}
                change={(numberSize) => patch({ numberSize })}
              />
            )}
          </div>
        </div>
        <div className="pl-actions">
          <button disabled={saving} onClick={reset}>
            <RotateCcw />
            {t('초기화')}
          </button>
          <button disabled={saving} onClick={close}>
            {t('취소')}
          </button>
          <button
            className="pl-apply"
            disabled={!ready || saving}
            onClick={commit}
            aria-keyshortcuts="Control+Enter Meta+Enter"
            data-ui-hint="" aria-description={t('배치하기 (⌘/Ctrl + Enter)')}
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Check />}{t('배치하기')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
