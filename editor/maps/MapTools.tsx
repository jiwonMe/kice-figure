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
  ['select', '선택', 'V', MousePointer2],
  ['paint', '지역 색칠', 'S', PaintBucket],
  ['border', '경계선 편집', 'B', Spline],
  ['stamp', '기호 찍기', 'M', ListOrdered],
  ['hand', '지도 이동', 'H · Space', Grab],
  ['point', '지점 찍기', 'P', MapPinPlus],
  ['area', '영역 표시', 'O', CircleDashed],
  ['zone', '자유 영역 그리기', 'Shift+O', Pentagon],
  ['route', '경로 그리기', 'R', Route],
  ['track', '노선 그리기', 'Shift+R', PenLine],
  ['detail', '확대도 만들기', 'Z', ZoomIn],
]
const shortTools: Record<Tool, string> = {
  select: '선택',
  paint: '색칠',
  border: '경계선',
  stamp: '기호',
  hand: '이동',
  point: '지점',
  area: '분포',
  zone: '영역',
  route: '경로',
  track: '노선',
  detail: '확대도',
}
export function Tools({ s }: { s: Studio }) {
  const plane = s.m.type === 'worldMap' && !!coordinateGrid(s.m)
  const tool = s.space ? 'hand' : s.tool
  return (
    <div className="ms-tools" role="toolbar" aria-label="지도 도구">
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
            {id === 'paint' && <span>색칠</span>}
            {id === 'border' && <span>경계선</span>}
            {id === 'zone' && <span className="ms-pen-tool">영역</span>}
            {id === 'track' && <span className="ms-pen-tool">노선</span>}
            {id === 'stamp' && <span>{tool === 'stamp' ? s.next : '기호 찍기'}</span>}
          </button>
        ),
      )}
      <i />
      <button
        data-ui-hint="" aria-description="클릭으로 다중 선택"
        aria-label="다중 선택"
        data-short="다중 선택"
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
      <button aria-label="지도 축소" data-ui-hint="" aria-description="지도 축소 · −" onClick={() => s.zoom(1 / 1.23)}>
        <Minus />
      </button>
      <button data-ui-hint="" aria-description="도곽에 맞추기" onClick={() => resetView(s)}>
        <Scan />
        맞춤
      </button>
      <button aria-label="지도 확대" data-ui-hint="" aria-description="지도 확대 · +" onClick={() => s.zoom(1.23)}>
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
            ? '확대도 · ' + districtTitle(s.districts)
            : id
              ? s.title(id, true)
              : s.ids.length
                ? s.ids.length + '곳 선택'
                : '지도'}
        </ContextMenu.Label>
        {world && s.regions.length > 0 && !s.points.length && (
          <>
            {world.divisions &&
              s.regions.length >= 2 &&
              !!s.border.fromDivisions(s.regions).length &&
              item(Spline, '선택한 지역 사이 경계 편집', () =>
                s.border.open('divisions', s.border.fromDivisions(s.regions)),
              )}
            {world.divisions &&
              !!s.border.fromDivisions(s.regions, 'outline').length &&
              item(ScanLine, '선택한 지역 외곽 경계 편집', () =>
                s.border.open('divisions', s.border.fromDivisions(s.regions, 'outline')),
              )}
            {s.regions.length >= 2 &&
              !!s.border.fromRegions(s.regions).length &&
              item(Spline, '선택한 국가 사이 국경선 편집', () =>
                s.border.open('borders', s.border.fromRegions(s.regions)),
              )}
            {!!s.border.fromRegions(s.regions, 'outline').length &&
              item(ScanLine, '선택한 국가 외곽 국경선 편집', () =>
                s.border.open('borders', s.border.fromRegions(s.regions, 'outline')),
              )}
          </>
        )}
        {s.tool === 'paint' && s.paint.menu && (
          <>
            {item(PaintBucket, s.paint.active.text + ' 분류로 칠하기', () => s.paint.assign([s.paint.menu!]))}
            {item(Pipette, '이 지역의 색과 무늬 가져오기', () => s.paint.sample(s.paint.menu!), 'F')}
            {item(Eraser, '색칠만 지우기', () => s.paint.assign([s.paint.menu!], true), 'Shift')}
            <ContextMenu.Separator />
          </>
        )}
        {s.tool !== 'paint' && s.regions.length > 0 && (
          <>
            {item(PaintBucket, '분류로 색칠하기', () => s.paint.open(), 'S')}
            {item(Eraser, '색칠만 지우기', () =>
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
              item(PenLine, '확대도 기호 편집', () => s.edit('district:' + s.districts[0]), 'Enter')}
            {item(Pipette, '확대도 음영 넣기', () => styleDistrict(s, { fill: '#b2b2b2' }))}
            {item(ListOrdered, '선택 순서대로 기호 넣기', () => styleDistrict(s, 'mark'))}
            {item(Eraser, '확대도 표시 지우기', () => styleDistrict(s, 'clear'), 'Delete')}
            <ContextMenu.Separator />
          </>
        )}
        {id &&
          s.m.type === 'koreaMap' &&
          !s.points.length &&
          !s.m.districtView &&
          item(ZoomIn, '시군구 확대도 만들기', () => openDistrict(s, id.slice(0, 2)))}
        {korea?.lenses?.[s.detailMenu] ? (
          <>
            {item(ZoomIn, '확대도 배율 높이기', () => s.change(zoomLens(korea, s.detailMenu, 1.25)))}
            {item(Minus, '확대도 배율 낮추기', () => s.change(zoomLens(korea, s.detailMenu, 0.8)))}
            {item(Trash2, '확대도만 삭제', () => s.change(removeLens(korea, s.detailMenu)))}
            <ContextMenu.Separator />
          </>
        ) : world && panel ? (
          <>
            {item(ZoomIn, '확대도 배율 높이기', () => s.change(zoomDetail(world, s.detailMenu, 1.25)))}
            {item(Minus, '확대도 배율 낮추기', () => s.change(zoomDetail(world, s.detailMenu, 0.8)))}
            {item(Trash2, '확대도만 삭제', () => s.change(removeDetail(world, s.detailMenu)))}
            <ContextMenu.Separator />
          </>
        ) : (world || korea) && s.ids.length > 0 ? (
          item(ZoomIn, s.enlargeLabel, s.enlargeSelection)
        ) : null}
        {s.ids.length > 0 && (
          <>
            {s.canEnclose && item(CircleDashed, '점선으로 묶기', s.enclose)}
            {join && item(GitFork, join.title, join.run)}
            {id &&
              s.byId.has(id) &&
              item(
                PenLine,
                '기호 편집',
                () => s.edit(panel && s.points.length ? 'detail:' + s.detailMenu + ':' + id : id),
                'Enter',
              )}
            {!!s.points.length && item(Wind, winds ? '풍향도 제거' : '풍향도 추가', () => toggleWind(s, winds))}
            {!!s.points.length &&
              item(ChartPie, pies ? '원그래프 제거' : '구성비 원그래프 추가', () => togglePies(s, pies))}
            {winds && item(Scan, '풍향도 위치 정돈', () => s.change(arrangeWind(s.m, s.points, s.items), s.ids))}
            {pies &&
              item(Scan, '원그래프 위치 정돈', () => s.change(setPies(s.m, s.points, 'fit', s.items), s.ids))}
            {!!s.points.length &&
              item(Hash, readouts ? '수치 상자 숨기기' : '수치 상자 표시', () =>
                s.change(showReadouts(s.m, s.points, !readouts), s.ids),
              )}
            {readouts &&
              id &&
              item(PenLine, '수치 상자 편집', () =>
                s.edit('readout:' + (panel ? 'detail:' + s.detailMenu + ':' : '') + id),
              )}
            {s.ids.length > 1 &&
              s.ids.every((k) => s.byId.get(k)?.row.card) &&
              item(Scan, '지도 둘레에 카드 배치', () =>
                s.change(planCards(s.m, s.items, s.ids, { placement: 'around' })),
              )}
            {canExplain(s) && item(MessageSquareText, '지명 두고 설명 추가', () => explainPlaces(s))}
            {s.ids.some((k) => s.byId.get(k) && !s.byId.get(k)?.row.card) &&
              item(MessageSquareText, '설명 카드 연결', () => s.change(linkCards(s.m, s.items, s.ids)))}
            {id &&
              !s.points.length &&
              !s.byId.get(id)?.row.card &&
              branches(s, id) > 1 &&
              item(GitFork, '떨어진 구역 함께 가리키기', () => setLeader(s, 'fork'))}
            {item(ListOrdered, '선택 순서로 기호 넣기', () => s.mark())}
            {s.regions.length > 0 && !s.points.length && item(Type, '지명 넣기', () => s.mark(s.ids, 'name'))}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              id &&
              divisionCountries.includes(id) &&
              item(ScanLine, '주·도 단위로 보기', () => s.divisions(id))}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              s.regions.length > 1 &&
              s.regions.every((k) => divisionCountries.includes(k)) &&
              item(ScanLine, '선택 국가의 주·도 함께 보기', () => s.worldLayer(s.regions, true))}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              s.regions.length > 1 &&
              item(ScanLine, '선택국 사이 국경선 숨기기', () => {
                if (s.m.type === 'worldMap') s.change(setBorders(s.m, s.regions, 'hideWithin'))
              })}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              s.regions.length > 0 &&
              !s.points.length &&
              item(Scan, '선택 국가만 표시', () => s.showOnly(s.regions))}
            {s.m.type === 'worldMap' &&
              !s.m.divisions &&
              s.regions.length > 0 &&
              !s.points.length &&
              item(EyeOff, '선택 국가 숨기기', () => s.background(s.regions, true))}
            {s.section && item(Mountain, '지형 단면도 만들기', () => s.openSection(true))}
            {s.canSheet && s.atlas.ready && item(Table2, '지도와 자료표 만들기', () => s.worksheet(true))}
            {s.canCompare && s.atlas.ready && item(Columns3, '비교 보기 만들기', () => s.choices(true))}
            {s.regions.length > 0 && item(Pipette, '회색 음영', () => s.style({ fill: '#c4c4c4' }))}
            {marked && item(WandSparkles, '기호 겹침 정리', () => s.arrange())}
            {s.points.length > 0 && s.regions.length === 0 && item(Scan, '선택 지점 맞춤', () => s.frame())}
            {s.regions.length > 0 &&
              item(
                Scan,
                s.m.type === 'koreaMap' ? '선택 지역만 보기' : s.m.divisions ? '선택 지역 확대' : '선택 국가 확대',
                () => s.frame(),
              )}
            <ContextMenu.Separator />
            {marked &&
              item(Eraser, '기호만 비우기', () => s.change(changeLabels(s.m, s.ids, () => ({ label: '' }))))}
            {item(Trash2, '선택한 표시 지우기', () => s.remove(), 'Del')}
            <ContextMenu.Separator />
          </>
        )}
        {s.m.type === 'worldMap' &&
          (s.m.include || s.m.exclude) &&
          !s.m.divisions?.isolate &&
          item(RotateCcw, '모든 국가 복원', () => s.showOnly())}
        {item(Check, '보이는 지역 모두 선택', () => s.select(s.items.map((q) => q.id)), 'Ctrl/⌘ A')}
        {item(ScanLine, '지명 대조', () => s.setMode('proof'), 'I')}
        {item(RotateCcw, '도곽에 맞추기', () => resetView(s))}
      </ContextMenu.Content>
    </ContextMenu.Portal>
  )
}
