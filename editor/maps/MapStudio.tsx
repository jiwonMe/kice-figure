import { t } from '../../src/i18n/index'
import { styleDistrict, selectAllDistricts } from './district-actions'
import { keepPrintedMapOnPage } from '../../src/maps/fit-paper'
import { fitMapWindows } from '../../src/maps/map-envelope'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  Undo2,
  Redo2,
  Check,
  Map,
  Globe2,
  PanelsLeftBottom,
  SlidersHorizontal,
  Eye,
  ScanSearch,
  Pencil,
  AlertTriangle,
  X,
  CornerDownLeft,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import type { MapMark } from './map-preview'
import { metric } from '../workspace/analytics'
import { divisionKey, schemeName } from '../../src/maps/division-index'
import { countries } from '../../src/maps/map-places'
import { areaLabel } from './area-label'
import { MapSidebar } from './MapSidebar'
import { MapInspector } from './MapInspector'
import { MapCanvas } from './MapCanvas'
import { useMapStudio, type Mode, type Tool } from './useMapStudio'
import type { FigureGroupMark } from '../../src/types'
import { SectionDialog } from './sections/SectionDialog'
import { SheetDialog } from './sheets/SheetDialog'
import { MapChoices } from './MapChoices'
import { DataImport } from './MapPaste'
import './map-studio.css'
import './map-canvas.css'
import './routes/routes.css'
import './zones/zones.css'

type Props = {
  initial: MapMark
  page: { width: number; height: number }
  creating?: boolean
  initialTool?: 'track' | 'zone' | 'paint'
  initialFocus?: import('./MapProvider').MapFocus
  apply: (map: MapMark | FigureGroupMark) => void
  close: () => void
}
const modes = [
  ['edit', t('편집'), Pencil],
  ['proof', t('지명 대조'), ScanSearch],
  ['print', t('학생용'), Eye],
] as const
const shortcuts: Record<string, Tool> = {
  v: 'select',
  s: 'paint',
  m: 'stamp',
  h: 'hand',
  p: 'point',
  o: 'area',
  r: 'route',
  z: 'detail',
}
export default function MapStudio({ initial, initialTool, initialFocus, creating, page, apply, close }: Props) {
  const s = useMapStudio(initial, page, initialTool, initialFocus)
  const { m } = s
  const map = m.type === 'koreaMap' ? 'korea' : 'world'
  const [confirm, ask] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const opened = useRef(false)
  useEffect(() => {
    if (!opened.current) metric('Map Studio', { map, action: creating ? 'create' : 'edit' })
    opened.current = true
    const release = () => {
      s.hold(false)
      s.cancelDrag.current?.()
    }
    window.addEventListener('blur', release)
    return () => window.removeEventListener('blur', release)
  }, [])
  function save(group?: FigureGroupMark) {
    if ((!group && s.dialogOpen) || confirm || !s.atlas.ready) return
    const drawing = s.drawing && s.pen.sites.length
    const ready = drawing ? s.pen.preview() : m
    if (drawing && ready === m) {
      s.notify(
        s.tool === 'zone'
          ? t('영역에는 일직선 위에 있지 않은 점이 세 개 이상 필요합니다. Esc를 누르면 그리기를 취소합니다.')
          : t('노선을 끝내려면 서로 다른 두 지점을 찍으세요. Esc를 누르면 그리기를 취소합니다.'),
      )
      return
    }
    const hasNotes = s.items.some((q) => q.row.card || q.pin?.placeLabel)
    const placed = !creating
      ? ready
      : hasNotes
        ? keepPrintedMapOnPage(ready, page, s.paths)
        : ready.type === 'worldMap'
          ? fitMapWindows(ready, page)
          : ready
    if (group || s.dirty || creating) apply(JSON.parse(JSON.stringify(group ?? placed)))
    metric('Map Studio', { map, action: 'apply' })
    close()
  }
  function leave(discard = false) {
    if (!discard && s.dirty) {
      ask(true)
      return
    }
    metric('Map Studio', { map, action: 'cancel' })
    close()
  }
  function escape() {
    if (s.cancelDrag.current) s.cancelDrag.current()
    else if (confirm) ask(false)
    else if (s.sectionOpen) s.openSection(false)
    else if (s.sheetOpen) s.worksheet(false)
    else if (s.choiceOpen) s.choices(false)
    else if (s.dataOpen) s.data(false)
    else if (s.editId) s.edit('')
    else if (s.mode !== 'edit') s.setMode('edit')
    else if (s.panel !== 'canvas') s.side('canvas')
    else if (s.drawing) s.cancelPen()
    else if (s.tool === 'border' && s.border.edges.length) s.border.select(s.border.listLayer)
    else if (s.tool !== 'select') s.setTool('select')
    else if (s.zone.pick) s.zone.points.length ? s.zone.focus() : s.select([])
    else if (s.road.pick) s.road.points.length ? s.road.focus(s.road.index) : s.select([])
    else if (s.ids.length || s.districts.length) s.select([])
    else leave()
  }
  function key(e: KeyboardEvent) {
    e.stopPropagation()
    if (
      e.nativeEvent.isComposing ||
      e.defaultPrevented ||
      // Let the slider handle arrows while undo, duplicate and
      // deletion still reach the active region after adjusting a slider.
      (e.target instanceof Element && e.target.closest('.ui-slider')
        ? !e.metaKey && !e.ctrlKey && !['Backspace', 'Delete'].includes(e.key)
        : e.target instanceof Element &&
          e.target.closest('input,textarea,select,[role=combobox],[role="menu"],[contenteditable]')) ||
      confirm ||
      s.dialogOpen
    )
      return
    const border = s.tool === 'border' && s.mode === 'edit'
    const k = e.key.toLowerCase(),
      mod = e.metaKey || e.ctrlKey
    if (mod && k === 'z') s.step(e.shiftKey)
    else if (mod && k === 'y') s.step(true)
    else if (mod && k === 'enter') save()
    else if (border && mod && k === 'a') s.border.selectVisible()
    else if (border && mod && e.shiftKey && k === 'c') s.border.copy()
    else if (border && mod && e.shiftKey && k === 'v') s.border.paste()
    else if (mod && k === 'a' && s.zone.pick && s.mode === 'edit') s.zone.selectAll()
    else if (mod && k === 'd' && s.zone.pick && s.mode === 'edit') s.zone.duplicate()
    else if (mod && k === 'a' && s.road.pick && s.mode === 'edit') s.road.selectAll()
    else if (mod && k === 'a' && s.districts.length) selectAllDistricts(s)
    else if (mod && k === 'a') s.select(s.items.map((q) => q.id))
    else if (k === '/' || (mod && k === 'f')) {
      s.side('regions')
      requestAnimationFrame(() => s.search.current?.focus())
    } else if (mod || e.altKey) return
    else if (k === ' ' && !(e.target instanceof HTMLButtonElement)) s.hold(true)
    else if (s.tool === 'paint' && s.mode === 'edit' && !e.shiftKey && s.paint.shortcut(k)) {
    } else if (k === 'b' && e.shiftKey) s.drawBoundary()
    else if (k === 'b' && s.m.type === 'worldMap' && !coordinateGrid(s.m)) {
      if (border) s.setTool('select')
      else s.border.openFor(s.regions)
    } else if (k === 'o' && e.shiftKey) s.setTool('zone')
    else if (k === 'r' && e.shiftKey) s.setTool('track')
    else if (k === 'enter' && s.drawing && !(e.target instanceof HTMLButtonElement)) s.pen.complete()
    else if (k === 'backspace' || k === 'delete') {
      if (border && s.border.edges.length) s.border.patch({ hidden: true })
      else if (s.drawing) s.pen.step()
      else if (s.mode === 'edit' && s.zone.pick) s.zone.remove()
      else if (s.mode === 'edit' && s.road.pick) s.road.remove()
      else if (s.mode === 'edit' && s.districts.length) styleDistrict(s, 'clear')
      else if (s.mode === 'edit' && s.ids.length) s.remove()
    } else if (k === 'enter' && s.districts.length === 1 && !(e.target instanceof HTMLButtonElement)) {
      s.setMode('edit')
      s.edit('district:' + s.districts[0])
    } else if (k === 'enter' && s.ids.length === 1 && !(e.target instanceof HTMLButtonElement)) {
      s.setMode('edit')
      s.edit(s.ids[0])
    } else if (k === 'i') s.setMode(s.mode === 'proof' ? 'edit' : 'proof')
    else if (k === 'w') s.setMode(s.mode === 'print' ? 'edit' : 'print')
    else if (k === '+' || k === '=') s.zoom(1.24)
    else if (k === '-') s.zoom(1 / 1.24)
    else if (k.startsWith('arrow') && (s.road.points.length || s.zone.pick) && s.mode === 'edit') {
      const step = e.shiftKey ? 10 : 1
      const move = s.zone.pick ? s.zone.nudge : s.road.nudge
      move(
        k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0,
        k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0,
      )
    } else if (k.startsWith('arrow') && s.ids.length && s.mode === 'edit') {
      const step = e.shiftKey ? 10 : 1
      s.move(
        k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0,
        k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0,
        'nudge',
      )
    } else if (shortcuts[k]) s.setTool(shortcuts[k])
    else return
    e.preventDefault()
  }
  const warning = s.issues.size
  function changeMode(mode: Mode) {
    s.setMode(mode)
    s.side('canvas')
  }
  const tools = s.tool
  const hint =
    s.mode === 'print'
      ? t('학생용 도판에는 편집 표시와 대조용 지명이 나오지 않습니다.')
      : s.mode === 'proof'
        ? t('파란 지명과 기호를 대조하세요. 지명 표시는 저장되지 않습니다.')
        : tools === 'border'
          ? t('국경선 클릭 · Shift 또는 Ctrl/⌘로 여러 선 선택 · Shift B 직접 그리기 · Delete 숨기기 · Esc 완료')
        : tools === 'paint'
          ? t('드래그로 연속 칠하기 · Shift로 지우기 · F 색 추출 · 숫자 키로 분류 선택 · Esc 완료')
          : tools === 'detail'
            ? t('확대할 범위를 드래그하세요. 한 번 누르면 그 지점을 중심으로 만듭니다.')
            : tools === 'zone'
              ? t('점을 찍거나 드래그로 그리세요 · 첫 점 클릭이나 Enter로 닫기 · Shift로 방향 고정 · Alt로 모서리')
              : tools === 'select' && s.zone.pick
                ? t('선을 끌어 점 추가 · Shift 또는 Ctrl/⌘로 다중 선택 · Alt+클릭으로 모서리 전환')
                : tools === 'track'
                  ? t('클릭해 경유점 추가 · 드래그로 따라 그리기 · Shift 방향 고정 · Ctrl/⌘ 맞춤 해제 · Enter로 완료')
                  : tools === 'select' && s.road.pick
                    ? t('선 더블클릭으로 점 추가 · Shift 또는 Ctrl/⌘로 여러 점 선택 · Alt+클릭으로 모서리 전환')
                    : tools === 'stamp'
                      ? t('원하는 순서로 지역을 누르세요. 이미 있는 기호는 그대로 유지됩니다.')
                      : tools === 'hand' || s.space
                        ? t('드래그해 지도 범위를 옮기세요. 휠로 커서 위치를 확대합니다.')
                        : tools === 'point'
                          ? t('클릭해 지점 추가 · 드래그해 이동 · 자석으로 경계와 교점에 맞춤 · Ctrl/⌘로 잠시 끄기')
                          : tools === 'area'
                            ? t('드래그로 타원 범위를 지정하세요. 클릭하면 기본 크기로 들어갑니다.')
                            : tools === 'route'
                              ? s.routeStart === undefined
                                ? t('출발 지점을 선택하거나 지도를 눌러 새 지점을 만드세요.')
                                : t('다음 지점 클릭 · Esc로 경로 종료 · 노선 편집에서 지형 단면도 만들기')
                              : s.ids.length
                                ? t('기호를 드래그해 위치 조정 · 더블클릭해 수정 · 방향키로 미세 이동')
                                : t('클릭해 지역 선택 · Shift 또는 Ctrl/⌘로 추가 · 드래그로 여러 지역 선택')
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !s.dialogOpen) leave()
      }}
    >
      <DialogContent
        ref={root}
        className="map-studio"
        data-panel={s.panel}
        showCloseButton={false}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          root.current?.focus()
        }}
        onEscapeKeyDown={(e) => {
          if (e.isComposing) return e.preventDefault()
          if (e.target instanceof Element && e.target.closest('[role="menu"]')) return
          e.preventDefault()
          // Radix sees Escape in capture, before the field can revert its draft.
          // Let the local editor handle it without deselecting the point.
          if (
            e.target instanceof Element &&
            e.target.closest('.numeric-field, .ms-coordinate, .ms-label-editor, .ms-section .ms-input')
          )
            return
          if (e.target instanceof HTMLInputElement && e.target === s.search.current) {
            e.target.blur()
            return
          }
          escape()
        }}
        onPointerDownOutside={(e) => {
          if (s.dirty || s.dialogOpen) {
            e.preventDefault()
            if (!s.dialogOpen) ask(true)
          }
        }}
        onKeyDown={key}
        onKeyUp={(e) => {
          e.stopPropagation()
          if (e.code === 'Space') s.hold(false)
        }}
      >
        <DialogDescription className="sr-only">
          {t('범위를 정하고 지역과 지점을 선택해 기호를 배치합니다. 적용하면 한 번의 실행 취소로 되돌릴 수 있습니다.')}
        </DialogDescription>
        <header className="ms-head">
          <DialogTitle>
            {m.type === 'koreaMap' ? <Map /> : <Globe2 />}{t('지도 편집')}
            <span>
              {m.type === 'koreaMap'
                ? areaLabel(m)
                : coordinateGrid(m)
                  ? t('경위도 좌표망')
                  : m.divisions
                    ? (m.divisions.country === 'world'
                        ? m.divisions.countries?.length
                          ? t('{0}개국', m.divisions.countries.length)
                          : t('세계')
                        : countries.find((p) => p.id === m.divisions?.country)?.name) +
                      ' · ' +
                      t(schemeName(divisionKey(m.divisions)))
                    : t('세계 지도')}
            </span>
          </DialogTitle>
          <div className="ms-mode" role="group" aria-label={t('지도 보기')}>
            {modes.map(([id, name, Icon]) => (
              <button
                key={id}
                aria-pressed={s.mode === id}
                onClick={() => changeMode(id)}
                data-ui-hint="" aria-description={name + (id === 'proof' ? ' (I)' : id === 'print' ? ' (W)' : '')}
              >
                <Icon />
                {name}
              </button>
            ))}
          </div>
          <div className="ms-actions">
            <button
              aria-label={t('지도 실행 취소')}
              data-ui-hint="" aria-description={t('실행 취소 · Ctrl/⌘ Z')}
              disabled={!s.canUndo}
              onClick={() => s.step()}
            >
              <Undo2 />
            </button>
            <button
              aria-label={t('지도 다시 실행')}
              data-ui-hint="" aria-description={t('다시 실행 · Ctrl/⌘ Shift Z')}
              disabled={!s.canRedo}
              onClick={() => s.step(true)}
            >
              <Redo2 />
            </button>
            <i />
            <button className="ms-cancel" onClick={() => leave()} aria-label={t('지도 취소')}>
              <X />
              <span>{t('취소')}</span>
            </button>
            <button
              className="ms-primary"
              data-ui-hint="" aria-description={t('도판에 적용 · Ctrl/⌘ Enter')}
              disabled={!s.atlas.ready}
              onClick={() => save()}
            >
              <Check />
              {creating ? t('지도 추가') : t('적용')}
            </button>
          </div>
        </header>
        <div className="ms-body">
          <MapSidebar s={s} />
          <MapCanvas s={s} />
          <MapInspector s={s} />
        </div>
        <footer className="ms-foot">
          <button
            className="ms-panel-toggle"
            aria-pressed={s.panel === 'regions'}
            onClick={() => s.side(s.panel === 'regions' ? 'canvas' : 'regions')}
          >
            <PanelsLeftBottom />
            {t('지역')}
          </button>
          <span className="ms-hint" role="status">
            {s.atlas.notice || s.notice || hint}
            {s.atlas.error && <button onClick={s.atlas.retry}>{t('다시 시도')}</button>}
          </span>
          {warning > 0 && (
            <button
              className="ms-warning"
              data-ui-hint="" aria-description={t('문제가 있는 기호를 선택합니다')}
              onClick={() => {
                s.setMode('proof')
                s.select([...s.issues.keys()])
                s.side('options')
              }}
            >
              <AlertTriangle />
              {t('기호 확인 {0}', warning)}
            </button>
          )}
          <span className="ms-meta">
            {m.type === 'worldMap' && coordinateGrid(m)
              ? t('경도 −180° ~ 180° · 위도 −90° ~ 90°')
              : map === 'korea'
                ? m.type === 'koreaMap' && m.peninsula
                  ? 'SGIS · Natural Earth'
                  : 'SGIS · 2025. 1. 1.'
                : m.type === 'worldMap' && m.divisions?.scheme === 'language'
                  ? 'Natural Earth · SIG-GR 2026 · CC BY 4.0'
                  : t('Natural Earth · 1:1,000만')}
          </span>
          <button
            className="ms-panel-toggle"
            aria-pressed={s.panel === 'options'}
            onClick={() => s.side(s.panel === 'options' ? 'canvas' : 'options')}
          >
            <SlidersHorizontal />
            {t('속성')}
          </button>
        </footer>
        {s.choiceOpen && s.canCompare && (
          <MapChoices
            s={s}
            creating={creating}
            box={
              creating
                ? {
                    x: page.width * 0.03,
                    y: page.height * 0.04,
                    width: page.width * 0.94,
                    height: page.height * 0.92,
                  }
                : m
            }
            apply={save}
          />
        )}
        {s.sectionOpen && s.section && (
          <SectionDialog s={s} selection={s.section} creating={creating} apply={save} />
        )}
        {s.sheetOpen && <SheetDialog s={s} creating={creating} apply={save} />}
        {s.dataOpen && <DataImport s={s} restore={() => root.current?.focus({ preventScroll: true })} />}
        {confirm && (
          <div
            className="ms-veil"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) ask(false)
            }}
          >
            <div className="ms-pop" role="alertdialog" aria-label={t('지도 변경 취소')}>
              <h3>{t('지도 편집을 그만둘까요?')}</h3>
              <p>{t('아직 적용하지 않은 변경 사항이 사라집니다.')}</p>
              <div className="ms-row">
                <button className="ms-danger" onClick={() => leave(true)}>
                  {t('변경 사항 버리기')}
                </button>
                <button autoFocus className="ms-primary" onClick={() => ask(false)}>
                  <CornerDownLeft />
                  {t('계속 편집')}
                </button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
