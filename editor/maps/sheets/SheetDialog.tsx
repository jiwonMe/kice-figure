import { t } from '../../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { useCallback, useMemo, useState } from 'react'
import { Check, Table2, Redo2, Undo2, X } from 'lucide-react'
import { SearchSelect } from '@/components/ui/search-select'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import {
  sheetSymbols,
  sheetTitles,
  type MapSheet,
  type SheetKind,
  type SheetSymbol,
} from '../../../src/maps/sheets/data'
import { mapSheet, type SheetLayout } from '../../../src/maps/sheets/layout'
import type { FigureGroupMark } from '../../../src/types'
import type { Studio } from '../useMapStudio'
import { Toggle } from '../MapInputs'
import { SheetGrid } from './SheetGrid'
import { FigureProof } from '../../components/FigureProof'
import { useSheetDraft } from './useSheetDraft'
import './sheet.css'

type Props = { s: Studio; creating?: boolean; apply: (group: FigureGroupMark) => void }
type Result = { layout: SheetLayout; error?: string }
const kinds = Object.keys(sheetTitles) as SheetKind[]

export function SheetDialog({ s, creating, apply }: Props) {
  const { m, page, paths } = s
  const box = useMemo(
    () =>
      creating
        ? { x: page.width * 0.03, y: page.height * 0.04, width: page.width * 0.94, height: page.height * 0.92 }
        : { x: m.x, y: m.y, width: m.width, height: m.height },
    [creating, page.width, page.height, m],
  )
  const draft = useSheetDraft(m, s.regions, box.width >= box.height * 1.18)
  const sheet = draft.now
  const [message, warn] = useState('')
  const [paste, show] = useState(false)
  const [ready, finish] = useState<Result>()
  const report = useCallback((layout: SheetLayout, error?: string) => finish({ layout, error }), [])
  const view = useMemo(() => {
    try {
      return { layout: mapSheet(m, sheet, box, paths) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : t('배치를 확인하세요.') }
    }
  }, [m, sheet, box, paths])
  const layout = view.layout
  const rendered = ready && ready.layout === layout ? ready : undefined
  const error = message || view.error || rendered?.error
  const allowed = !!rendered && !error && !paste
  const names = sheet.ids.map((id) => s.title(id))
  const existing = useMemo(() => {
    try {
      return sheetSymbols(m, { ...sheet, symbol: 'existing' }).every((text) => text.length <= 8)
    } catch {
      return false
    }
  }, [m, sheet.ids])
  const change = (q: MapSheet) => {
    warn('')
    draft.change(q)
  }
  const patch = (q: Partial<MapSheet>) => change({ ...sheet, ...q })
  const submit = () => {
    if (!allowed || !layout) return
    s.feature('worksheet')
    apply(layout.group)
  }
  const leave = () => s.worksheet(false)
  return (
    <Dialog open onOpenChange={(v) => !v && leave()}>
      <DialogContent
        className="map-data-dialog msw"
        showCloseButton={false}
        onPointerDownOutside={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.nativeEvent.isComposing || !(e.ctrlKey || e.metaKey)) return
          if (e.key === 'Enter') {
            e.preventDefault()
            submit()
          }
          if (e.target instanceof Element && e.target.closest('input,textarea,[contenteditable]')) return
          if (e.key.toLowerCase() === 'z') {
            e.preventDefault()
            warn('')
            if (e.shiftKey) draft.redo()
            else draft.undo()
          }
        }}
      >
        <DialogTitle>
          <Table2 />
          {t('지도와 자료표 만들기')}
          <button aria-label={t('자료표 설정 닫기')} onClick={leave}>
            <X />
          </button>
        </DialogTitle>
        <DialogDescription>
          {t('기호와 자료를 함께 배치합니다. 적용한 뒤에는 지도와 표를 각각 편집할 수 있습니다.')}
        </DialogDescription>
        <div className="msw-body">
          <section className="msw-left" aria-label={t('자료 배치')}>
            {layout ? (
              <FigureProof label={t('학생용 지도와 자료표 미리보기')} layout={layout} report={report} />
            ) : (
              <div className="msw-proof" />
            )}
            <div className="msw-position">
              <div className="msw-side">
                {t('표 위치')}
                <div role="group" aria-label={t('표 위치')}>
                  {(
                    [
                      ['left', t('왼쪽')],
                      ['right', t('오른쪽')],
                      ['bottom', t('아래')],
                    ] as const
                  ).map(([side, text]) => (
                    <button key={side} aria-pressed={sheet.side === side} onClick={() => patch({ side })}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>
              <label>
                {t('표 비중')}
                <Slider
                  min={26}
                  max={74}
                  aria-label={t('표 비중')}
                  value={Math.round(sheet.ratio * 100)}
                  onDoubleClick={() => patch({ ratio: 0.5 })}
                  onValueChange={(v) => patch({ ratio: v / 100 })}
                />
                <output>{Math.round(sheet.ratio * 100)}%</output>
              </label>
            </div>
            <div className="msw-flags">
              <Toggle checked={sheet.shade} change={(shade) => patch({ shade })}>
                {t('선택 지역 회색 채우기')}
              </Toggle>
              <Toggle checked={sheet.paper} change={(paper) => patch({ paper })}>
                {t('자료지')}
              </Toggle>
              {sheet.kind === 'trip' && (
                <Toggle checked={sheet.answers} change={(answers) => patch({ answers })}>
                  {t('방문 지역 답란')}
                </Toggle>
              )}
            </div>
          </section>
          <section className="msw-form" aria-label={t('표 작성')}>
            <div className="msw-toolbar">
              <div className="msw-kinds" role="group" aria-label={t('표 양식')}>
                {kinds.map((k) => (
                  <button
                    key={k}
                    aria-pressed={sheet.kind === k}
                    disabled={paste}
                    onClick={() => {
                      warn('')
                      draft.choose(k)
                    }}
                  >
                    {t(sheetTitles[k])}
                  </button>
                ))}
              </div>
              <button
                aria-label={t('표 실행 취소')}
                data-ui-hint=""
                disabled={paste || !draft.before.length}
                onClick={() => {
                  warn('')
                  draft.undo()
                }}
              >
                <Undo2 />
              </button>
              <button
                aria-label={t('표 다시 실행')}
                data-ui-hint=""
                disabled={paste || !draft.after.length}
                onClick={() => {
                  warn('')
                  draft.redo()
                }}
              >
                <Redo2 />
              </button>
            </div>
            <div className="msw-meta">
              <label>
                {t('제목')}
                <input
                  value={sheet.title}
                  placeholder={t('제목 없음')}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
              <label>
                {t('기호')}
                <SearchSelect
                  aria-label={t('지도와 표 기호')}
                  value={sheet.symbol}
                  onValueChange={(v) => patch({ symbol: v as SheetSymbol })}
                >
                  <option value="latin">A B C</option>
                  <option value="korean">{t('(가) (나) (다)')}</option>
                  <option value="circle">① ② ③</option>
                  <option value="jamo">㉠ ㉡ ㉢</option>
                  {existing && <option value="existing">{t('현재 기호')}</option>}
                </SearchSelect>
              </label>
            </div>
            <SheetGrid
              key={sheet.kind}
              sheet={sheet}
              names={names}
              places={sheet.ids.map((id) => s.names.get(id))}
              symbols={layout?.symbols ?? []}
              change={change}
              error={warn}
              paste={paste}
              show={show}
            />
          </section>
        </div>
        <footer>
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <small>{paste ? t('표 반영 후 미리보기를 확인하세요.') : t('한 번에 실행 취소할 수 있습니다.')}</small>
          )}
          <button onClick={leave}>{t('취소')}</button>
          <button disabled={!allowed} className="ms-primary" onClick={submit} data-ui-hint="" aria-description="Ctrl/⌘ Enter">
            <Check />
            {creating ? t('도판에 추가') : t('지도와 표로 교체')}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
