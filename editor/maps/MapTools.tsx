import { t } from '../../src/i18n/index'
import { styleDistrict, districtTitle, openDistrict } from './district-actions'
import { PointSnapSwitch } from '../canvas/snapping/PointSnapSwitch'
import { removeLens, zoomLens } from '../../src/maps/lens/edit'
import { removeDetail, zoomDetail } from '../../src/maps/world-enlargement'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { showReadouts } from '../../src/maps/pin-readout'
import { setPies } from '../../src/maps/pie-edit'
import { arrangeWind } from '../../src/maps/wind/edit'
import { toggleWind } from './wind/WindPanel'
import { togglePies } from './PiePanel'
import { divisionCountries } from '../../src/maps/division-index'
import { branches, setLeader, junctionAction } from './RegionLeaders'
import { setBorders } from '../../src/maps/world-borders'
import { canExplain, explainPlaces } from './PlaceLabel'
import { planCards } from '../../src/maps/card-plan'
import { linkCards } from '../../src/maps/card-edit'
import { ContextMenu } from 'radix-ui'
import {
  ZoomIn,
  PaintBucket,
  Wind,
  ChartPie,
  Hash,
  GitFork,
  Mountain,
  Table2,
  Columns3,
  Eraser,
  Grab,
  MessageSquareText,
  ListOrdered,
  MapPinPlus,
  Minus,
  MousePointer2,
  Plus,
  Route,
  Scan,
  ScanLine,
  EyeOff,
  Spline,
  CheckCheck,
  RotateCcw,
  PenLine,
  Pipette,
  Type,
  Trash2,
  CircleDashed,
  WandSparkles,
  Check,
  Pentagon,
  type LucideIcon,
} from 'lucide-react'
import { changeLabels } from '../../src/maps/map-labels'
import { resetView } from './MapAppearance'
import type { Studio, Tool } from './useMapStudio'

const tools: [Tool, string, string, LucideIcon][] = [
  ['select', t('선택'), 'V', MousePointer2],
  ['paint', t('지역 색칠'), 'S', PaintBucket],
  ['border', t('경계선 편집'), 'B', Spline],
  ['stamp', t('기호 찍기'), 'M', ListOrdered],
  ['hand', t('지도 이동'), 'H · Space', Grab],
  ['point', t('지점 찍기'), 'P', MapPinPlus],
  ['area', t('영역 표시'), 'O', CircleDashed],
  ['zone', t('자유 영역 그리기'), 'Shift+O', Pentagon],
  ['route', t('경로 그리기'), 'R', Route],
  ['track', t('노선 그리기'), 'Shift+R', PenLine],
  ['detail', t('확대도 만들기'), 'Z', ZoomIn],
]
const shortTools: Record<Tool, string> = {
  select: t('선택'),
  paint: t('색칠'),
  border: t('경계선'),
  stamp: t('기호'),
  hand: t('이동'),
  point: t('지점'),
  area: t('분포'),
  zone: t('영역'),
  route: t('경로'),
  track: t('노선'),
  detail: t('확대도'),
}
export function Tools({ s }: { s: Studio }) {
  const plane = s.m.type === 'worldMap' && !!coordinateGrid(s.m)
  const tool = s.space ? 'hand' : s.tool
  return (
    <div className="ms-tools" role="toolbar" aria-label={t('지도 도구')}>
      {tools.map(([id, name, key, Icon]) =>
        (plane && (id === 'stamp' || id === 'detail' || id === 'paint')) ||
        (id === 'border' && (plane || s.m.type !== 'worldMap')) ? null : (
          <button
            key={id}
            data-tool={id}
            data-short={shortTools[id]}
            onClick={() => (id === 'border' ? s.border.openFor(s.regions) : s.setTool(id))}
            aria-pressed={tool === id}
            aria-label={name}
            data-ui-hint="" aria-description={name + ' · ' + key}
          >
            <Icon />
            {id === 'paint' && <span>{t('색칠')}</span>}
            {id === 'border' && <span>{t('경계선')}</span>}
            {id === 'zone' && <span className="ms-pen-tool">{t('영역')}</span>}
            {id === 'track' && <span className="ms-pen-tool">{t('노선')}</span>}
            {id === 'stamp' && <span>{tool === 'stamp' ? s.next : t('기호 찍기')}</span>}
          </button>
        ),
      )}
      <i />
      <button
        data-ui-hint="" aria-description={t('클릭으로 다중 선택')}
        aria-label={t('다중 선택')}
        data-short={t('다중 선택')}
        aria-pressed={s.additive}
        onClick={() => {
          if (s.tool !== 'border') s.setTool('select')
          s.multi(!s.additive)
        }}
      >
        <CheckCheck />
      </button>
    </div>
  )
}
export function ZoomTools({ s }: { s: Studio }) {
  return (
    <div className="ms-zoom">
      <PointSnapSwitch />
      <button aria-label={t('지도 축소')} data-ui-hint="" aria-description={t('지도 축소 · −')} onClick={() => s.zoom(1 / 1.23)}>
        <Minus />
      </button>
      <button data-ui-hint="" aria-description={t('도곽에 맞추기')} onClick={() => resetView(s)}>
        <Scan />
        {t('맞춤')}
      </button>
      <button aria-label={t('지도 확대')} data-ui-hint="" aria-description={t('지도 확대 · +')} onClick={() => s.zoom(1.23)}>
        <Plus />
      </button>
    </div>
  )
}
export function Context({ s, restoreFocus }: { s: Studio; restoreFocus: () => void }) {
  const id = s.ids.length === 1 ? s.ids[0] : undefined
  const marked = s.ids.some((x) => s.label(x))
  const join = junctionAction(s)
  const world = s.m.type === 'worldMap' && !coordinateGrid(s.m) ? s.m : undefined
  const panel = world?.enlargements?.[s.detailMenu]
  const korea = s.m.type === 'koreaMap' ? s.m : undefined
  const readouts = s.points.length > 0 && s.points.every((id) => s.byId.get(id)?.pin?.readout)
  const winds = s.points.length > 0 && s.points.every((id) => s.byId.get(id)?.pin?.windRose)
  const pies = s.points.length > 0 && s.points.every((id) => s.byId.get(id)?.pin?.pie)
  function item(Icon: LucideIcon, title: string, fn: () => void, key?: string) {
    return (
      <ContextMenu.Item onSelect={fn}>
        <Icon />
        {title}
        {key && <kbd>{key}</kbd>}
      </ContextMenu.Item>
    )
  }
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content
        className="ms-menu"
        collisionPadding={8}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          restoreFocus()
        }}
      >
        <ContextMenu.Label>
          {s.districts.length
            ? t('확대도 · {0}', districtTitle(s.districts))
            : id
              ? s.title(id, true)
              : s.ids.length
                ? t('{0}곳 선택', s.ids.length)
                : t('지도')}
        </ContextMenu.Label>
        {world && s.regions.length > 0 && !s.points.length && (
          <>
            {world.divisions &&
              s.regions.length >= 2 &&
              !!s.border.fromDivisions(s.regions).length &&
              item(Spline, t('선택한 지역 사이 경계 편집'), () =>
                s.border.open('divisions', s.border.fromDivisions(s.regions)),
              )}
            {world.divisions &&
              !!s.border.fromDivisions(s.regions, 'outline').length &&
              item(ScanLine, t('선택한 지역 외곽 경계 편집'), () =>
                s.border.open('divisions', s.border.fromDivisions(s.regions, 'outline')),
              )}
            {s.regions.length >= 2 &&
              !!s.border.fromRegions(s.regions).length &&
              item(Spline, t('선택한 국가 사이 국경선 편집'), () =>
                s.border.open('borders', s.border.fromRegions(s.regions)),
              )}
            {!!s.border.fromRegions(s.regions, 'outline').length &&
              item(ScanLine, t('선택한 국가 외곽 국경선 편집'), () =>
                s.border.open('borders', s.border.fromRegions(s.regions, 'outline')),
              )}
          </>
        )}
        {s.tool === 'paint' && s.paint.menu && (
          <>
            {item(PaintBucket, t('{0} 분류로 칠하기', s.paint.active.text), () => s.paint.assign([s.paint.menu!]))}
            {item(Pipette, t('이 지역의 색과 무늬 가져오기'), () => s.paint.sample(s.paint.menu!), 'F')}
            {item(Eraser, t('색칠만 지우기'), () => s.paint.assign([s.paint.menu!], true), 'Shift')}
            <ContextMenu.Separator />
          </>
        )}
        {s.tool !== 'paint' && s.regions.length > 0 && (
          <>
            {item(PaintBucket, t('분류로 색칠하기'), () => s.paint.open(), 'S')}
            {item(Eraser, t('색칠만 지우기'), () =>
              s.paint.assign(
                s.regions.map((id) => ({ id })),
                true,
              ),
            )}
          </>
        )}
        {!!s.districts.length && (
          <>
            {s.districts.length === 1 &&
              item(PenLine, t('확대도 기호 편집'), () => s.edit('district:' + s.districts[0]), 'Enter')}
            {item(Pipette, t('확대도 음영 넣기'), () => styleDistrict(s, { fill: '#b2b2b2' }))}
            {item(ListOrdered, t('선택 순서대로 기호 넣기'), () => styleDistrict(s, 'mark'))}
            {item(Eraser, t('확대도 표시 지우기'), () => styleDistrict(s, 'clear'), 'Delete')}
            <ContextMenu.Separator />
          </>
        )}
        {id &&
          s.m.type === 'koreaMap' &&
          !s.points.length &&
          !s.m.districtView &&
          item(ZoomIn, t('시군구 확대도 만들기'), () => openDistrict(s, id.slice(0, 2)))}
        {korea?.lenses?.[s.detailMenu] ? (
          <>
            {item(ZoomIn, t('확대도 배율 높이기'), () => s.change(zoomLens(korea, s.detailMenu, 1.25)))}
            {item(Minus, t('확대도 배율 낮추기'), () => s.change(zoomLens(korea, s.detailMenu, 0.8)))}
            {item(Trash2, t('확대도만 삭제'), () => s.change(removeLens(korea, s.detailMenu)))}
            <ContextMenu.Separator />
          </>
        ) : world && panel ? (
          <>
            {item(ZoomIn, t('확대도 배율 높이기'), () => s.change(zoomDetail(world, s.detailMenu, 1.25)))}
            {item(Minus, t('확대도 배율 낮추기'), () => s.change(zoomDetail(world, s.detailMenu, 0.8)))}
            {item(Trash2, t('확대도만 삭제'), () => s.change(removeDetail(world, s.detailMenu)))}
            <ContextMenu.Separator />
          </>
        ) : (world || korea) && s.ids.length > 0 ? (
          item(ZoomIn, s.enlargeLabel, s.enlargeSelection)
        ) : null}
        {s.ids.length > 0 && (
          <>
            {s.canEnclose && item(CircleDashed, t('점선으로 묶기'), s.enclose)}
            {join && item(GitFork, join.title, join.run)}
            {id &&
              s.byId.has(id) &&
              item(
                PenLine,
                t('기호 편집'),
                () => s.edit(panel && s.points.length ? 'detail:' + s.detailMenu + ':' + id : id),
                'Enter',
              )}
            {!!s.points.length && item(Wind, winds ? t('풍향도 제거') : t('풍향도 추가'), () => toggleWind(s, winds))}
            {!!s.points.length &&
              item(ChartPie, pies ? t('원그래프 제거') : t('구성비 원그래프 추가'), () => togglePies(s, pies))}
            {winds && item(Scan, t('풍향도 위치 정돈'), () => s.change(arrangeWind(s.m, s.points, s.items), s.ids))}
            {pies &&
              item(Scan, t('원그래프 위치 정돈'), () => s.change(setPies(s.m, s.points, 'fit', s.items), s.ids))}
            {!!s.points.length &&
              item(Hash, readouts ? t('수치 상자 숨기기') : t('수치 상자 표시'), () =>
                s.change(showReadouts(s.m, s.points, !readouts), s.ids),
              )}
            {readouts &&
              id &&
              item(PenLine, t('수치 상자 편집'), () =>
                s.edit('readout:' + (panel ? 'detail:' + s.detailMenu + ':' : '') + id),
              )}
            {s.ids.length > 1 &&
              s.ids.every((k) => s.byId.get(k)?.row.card) &&
              item(Scan, t('지도 둘레에 카드 배치'), () =>
                s.change(planCards(s.m, s.items, s.ids, { placement: 'around' })),
              )}
            {canExplain(s) && item(MessageSquareText, t('지명 두고 설명 추가'), () => explainPlaces(s))}
            {s.ids.some((k) => s.byId.get(k) && !s.byId.get(k)?.row.card) &&
              item(MessageSquareText, t('설명 카드 연결'), () => s.change(linkCards(s.m, s.items, s.ids)))}
            {id &&
              !s.points.length &&
              !s.byId.get(id)?.row.card &&
              branches(s, id) > 1 &&
              item(GitFork, t('떨어진 구역 함께 가리키기'), () => setLeader(s, 'fork'))}
            {item(ListOrdered, t('선택 순서로 기호 넣기'), () => s.mark())}
            {s.regions.length > 0 && !s.points.length && item(Type, t('지명 넣기'), () => s.mark(s.ids, 'name'))}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              id &&
              divisionCountries.includes(id) &&
              item(ScanLine, t('주·도 단위로 보기'), () => s.divisions(id))}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              s.regions.length > 1 &&
              s.regions.every((k) => divisionCountries.includes(k)) &&
              item(ScanLine, t('선택 국가의 주·도 함께 보기'), () => s.worldLayer(s.regions, true))}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              s.regions.length > 1 &&
              item(ScanLine, t('선택국 사이 국경선 숨기기'), () => {
                if (s.m.type === 'worldMap') s.change(setBorders(s.m, s.regions, 'hideWithin'))
              })}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              s.regions.length > 0 &&
              !s.points.length &&
              item(Scan, t('선택 국가만 표시'), () => s.showOnly(s.regions))}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              s.regions.length > 0 &&
              !s.points.length &&
              item(EyeOff, t('선택 국가 숨기기'), () => s.background(s.regions, true))}
            {s.section && item(Mountain, t('지형 단면도 만들기'), () => s.openSection(true))}
            {s.canSheet && s.atlas.ready && item(Table2, t('지도와 자료표 만들기'), () => s.worksheet(true))}
            {s.canCompare && s.atlas.ready && item(Columns3, t('비교 보기 만들기'), () => s.choices(true))}
            {s.regions.length > 0 && item(Pipette, t('회색 음영'), () => s.style({ fill: '#c4c4c4' }))}
            {marked && item(WandSparkles, t('기호 겹침 정리'), () => s.arrange())}
            {s.points.length > 0 && s.regions.length === 0 && item(Scan, t('선택 지점 맞춤'), () => s.frame())}
            {s.regions.length > 0 &&
              item(
                Scan,
                s.m.type === 'koreaMap' ? t('선택 지역만 보기') : s.m.divisions ? t('선택 지역 확대') : t('선택 국가 확대'),
                () => s.frame(),
              )}
            <ContextMenu.Separator />
            {marked &&
              item(Eraser, t('기호만 비우기'), () => s.change(changeLabels(s.m, s.ids, () => ({ label: '' }))))}
            {item(Trash2, t('선택한 표시 지우기'), () => s.remove(), 'Del')}
            <ContextMenu.Separator />
          </>
        )}
        {s.m.type === 'worldMap' &&
          (s.m.include || s.m.exclude) &&
          !s.m.divisions?.isolate &&
          item(RotateCcw, t('모든 국가 복원'), () => s.showOnly())}
        {item(Check, t('보이는 지역 모두 선택'), () => s.select(s.items.map((q) => q.id)), 'Ctrl/⌘ A')}
        {item(ScanLine, t('지명 대조'), () => s.setMode('proof'), 'I')}
        {item(RotateCcw, t('도곽에 맞추기'), () => resetView(s))}
      </ContextMenu.Content>
    </ContextMenu.Portal>
  )
}
