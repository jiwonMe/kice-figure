import { t as tr } from '../../src/i18n/index'
import { useIllustrations, asPlate } from '../illustration/IllustrationProvider'
import { CarFront, FlaskConical, ImageUp } from 'lucide-react'
import { isLaboratory, isRoadLab, roadSettings } from '../../src/integrated/linked'
import { useLab } from '../physics/suspension/LabProvider'
import type { SuspensionLabMark } from '../../src/physics/suspension/types'
import { PlotLinkMenu } from '../charts/PlotLinks'
import { SelectionSize } from './LayerResize'
import { usePreview, type Previews } from './useGestureEdit'
import { SectionMenu } from '../math/sections/SectionControls'
import type { Solid } from '../../src/math/sections/types'
import { PinMenu, PinBatch } from '../maps/PagePins'
import { ZoneMenu, ZoneBatch } from '../maps/zones/PageZones'
import { RouteMenu } from '../maps/routes/PageRoutes'
import { RouteStripMenu } from '../diagrams/route-strip/RouteStripMenu'
import { ProfileMenu } from '../earth/profile/ProfileMenu'
import { SeismicMenu } from '../earth/seismic/SeismicMenu'
import { IsolineMenu } from '../earth/isoline/IsolineMenu'
import { GridMenu, GridBatch } from '../maps/grid/GridPalette'
import { KitMenu } from '../probability/KitMenu'
import { KitItemControls } from '../probability/KitItemControls'
import { PathMenu } from '../drawing/PathTools'
import { printPage } from '../../src/workspace/artboard'
import type { FitPage } from './Artboard'
import { pointNames, type PointNames } from '../../src/charts/plot-points'
import { Numeric, PropertyPanel, PropertyTools, Section } from '../properties/PropertyControls'
import { LayerBlend } from '../properties/LayerBlend'
import { BatchActions, SelectionList, SharedStyles } from './BatchProperties'
import {
  Diamond,
  ScrollText,
  MapPinned,
  NotebookPen,
  MessagesSquare,
  Maximize2,
  Sparkles,
  MoveDown,
  MoveLeft,
  Scan,
  Type,
  CircleDot,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignHorizontalSpaceBetween,
  AlignVerticalSpaceBetween,
  BringToFront,
  SendToBack,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  ArrowLeftRight,
  CodeXml,
  Copy,
  CopyPlus,
  Component,
  TextCursorInput,
  ClipboardPaste,
  Equal,
  Scissors,
  Group,
  Ungroup,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Trash2,
  MousePointer2,
  Layers3,
  LayoutGrid,
  ListPlus,
  ChevronLeft,
  Check,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuShortcut,
  DropdownMenuSeparator,
} from '../components/ui/dropdown-menu'
import { useMaps } from '../maps/MapProvider'
import type { MapMark } from '../maps/map-preview'
import { markPath, node, label, parent, type Document, type Update } from '../model'
import type { SelectionTools, Command } from './useSelection'
import type { Alignment } from '../../src/workspace/layer-geometry'
import './selection.css'

const mod = /Mac|iPad|iPhone/.test(navigator.platform) ? '⌘' : 'Ctrl+'
export const alignments: [Alignment, string, LucideIcon][] = [
  ['left', tr('왼쪽 정렬'), AlignStartVertical],
  ['centerX', tr('가로 가운데 정렬'), AlignCenterVertical],
  ['right', tr('오른쪽 정렬'), AlignEndVertical],
  ['top', tr('위쪽 정렬'), AlignStartHorizontal],
  ['centerY', tr('세로 가운데 정렬'), AlignCenterHorizontal],
  ['bottom', tr('아래쪽 정렬'), AlignEndHorizontal],
  ['distributeX', tr('가로 간격 균등하게'), AlignHorizontalSpaceBetween],
  ['distributeY', tr('세로 간격 균등하게'), AlignVerticalSpaceBetween],
]
function name(doc: Document, id: string) {
  return label(node(doc, id), Number(id.split('.').at(-1)))
}
export function SelectionMenu({
  update,
  assist,
  fitPage,
  tools: t,
  doc,
  hidden,
}: {
  update: Update
  assist: (selected: boolean) => void
  fitPage: FitPage
  tools: SelectionTools
  doc: Document
  hidden: Set<string>
}) {
  const illustrations = useIllustrations()
  const lab = useLab()
  const maps = useMaps()
  const site = t.menu
  if (!site) return null
  const { ids, parts, inside } = t,
    id = ids.at(-1)
  function item(cmd: Command, Icon: LucideIcon, text: string, key?: string, disabled = false) {
    return (
      <DropdownMenuItem
        key={cmd}
        disabled={disabled}
        onSelect={() => t.run(cmd)}
        variant={cmd.endsWith('Delete') || cmd === 'delete' ? 'destructive' : 'default'}
      >
        <Icon />
        {text}
        {key && <DropdownMenuShortcut>{key}</DropdownMenuShortcut>}
      </DropdownMenuItem>
    )
  }
  return (
    <DropdownMenu
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) t.close()
      }}
    >
      <DropdownMenuTrigger
        style={{
          position: 'fixed',
          left: site.x,
          top: site.y,
          width: 0,
          height: 0,
          padding: 0,
          pointerEvents: 'none',
        }}
        tabIndex={-1}
        aria-hidden
      />
      <DropdownMenuContent
        align="start"
        sideOffset={1}
        collisionPadding={9}
        className="selection-menu"
        aria-label={tr('선택 메뉴')}
        onContextMenu={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <DropdownMenuLabel>
          {site.locked
            ? name(doc, site.locked)
            : inside
              ? parts.length > 1
                ? tr('{0}개 요소', parts.length)
                : (parts[0].label ?? parts[0].focus)
              : ids.length > 1
                ? tr('{0}개 레이어', ids.length)
                : id
                  ? name(doc, id)
                  : tr('아트보드')}
        </DropdownMenuLabel>
        {id && ids.length === 1 && !site.locked && isLaboratory(node(doc, id)) && (
          <DropdownMenuItem onSelect={() => {
            const mark = node(doc, id)
            if (isLaboratory(mark)) lab.editScience(mark, markPath(id))
          }}>
            <FlaskConical />{tr(' 통합과학 실험실 열기')}
          </DropdownMenuItem>
        )}
        {id && ids.length === 1 && !site.locked && (isRoadLab(node(doc, id)) || node(doc, id).type === 'suspensionLab') && (
          <DropdownMenuItem onSelect={() => {
            const mark = node(doc, id)
            if (isRoadLab(mark)) lab.edit(roadSettings(mark), markPath(id), mark)
            else lab.edit(mark as SuspensionLabMark, markPath(id))
          }}>
            <CarFront />{tr(' 노면 응답 실험실 열기')}
          </DropdownMenuItem>
        )}
        {id && ids.length === 1 && !site.locked && asPlate(node(doc,id)) && (
          <DropdownMenuItem onSelect={() => illustrations.edit(node(doc, id), markPath(id))}>
            <ImageUp />{tr(' 삽화·주석 편집')}
          </DropdownMenuItem>
        )}
        {id && ids.length === 1 && !site.locked && ['koreaMap', 'worldMap'].includes(node(doc, id).type) && (
          <DropdownMenuItem onSelect={() => maps.edit(node(doc, id) as MapMark, markPath(id), update)}>
            <MapPinned />
            {tr('지도 편집')}
          </DropdownMenuItem>
        )}
        {id && !site.locked && (ids.length > 1 || !asPlate(node(doc, id))) && (
          <DropdownMenuItem onSelect={() => illustrations.start({ useSelection: true })}>
            <ImageUp />
            {tr('선택 영역으로 삽화 만들기')}
          </DropdownMenuItem>
        )}
        {id && !site.locked && (
          <DropdownMenuItem onSelect={() => assist(false)}>
            <Sparkles />
            {tr('AI에 선택 영역 참조')}
          </DropdownMenuItem>
        )}
        {!site.locked && (
          <DropdownMenuItem onSelect={() => assist(!!id)}>
            <Sparkles />
            {id ? tr('AI로 선택한 레이어 수정') : tr('AI로 도판 만들기')}
          </DropdownMenuItem>
        )}
        {site.locked && (
          <DropdownMenuItem onSelect={() => t.toggleLock(site.locked!)}>
            <LockOpen />
            {tr('잠금 해제')}
          </DropdownMenuItem>
        )}
        {!id && !site.locked && !!doc.marks?.length && printPage(doc) && (
          <DropdownMenuItem onSelect={() => fitPage(12)}>
            <Scan />
            {tr('아트보드를 내용에 맞추기')}
          </DropdownMenuItem>
        )}
        {site.editText && (
          <DropdownMenuItem onSelect={site.editText}>
            <TextCursorInput />
            {tr('텍스트 편집')}<DropdownMenuShortcut>{tr('더블클릭')}</DropdownMenuShortcut>
          </DropdownMenuItem>
        )}
        <PathMenu tools={t} />
        {t.pinIds&&!site.locked&&<PinMenu tools={t}/>}
        {t.zone&&!site.locked&&<ZoneMenu tools={t}/>}
        {t.road&&!site.locked&&<RouteMenu tools={t}/>}
        {t.journey&&!site.locked&&<RouteStripMenu tools={t}/>}
        {t.profile&&!site.locked&&<ProfileMenu tools={t}/>}
        {t.quake&&!site.locked&&<SeismicMenu tools={t}/>}
        {t.field&&!site.locked&&<IsolineMenu tools={t}/>}
        {id&&ids.length===1&&!site.locked&&node(doc,id).type==='sectionSolid'&&<SectionMenu m={node(doc,id) as Solid} change={next=>update([[markPath(id),next]])}/>}
        {t.grid&&!site.locked&&<GridMenu tools={t} update={update}/>}
        {t.kit&&id&&(!inside||t.cells.length>0)&&<KitMenu m={t.kit} ids={t.cells} change={next=>update([[markPath(id),next]])}/>}
        {inside && (
          <>
            {item('parent', ChevronLeft, tr('도판 전체 선택'), 'Esc')}
            {parts.at(-1)?.kind && item('sameKind', ListPlus, tr('같은 종류의 요소 선택'))}
            {t.scale && (
              <>
                <DropdownMenuItem onSelect={() => t.scaleAction('toggle')}>
                  <CircleDot />
                  {t.scale.allOpen ? tr('채운 점으로 변경') : tr('빈 점으로 변경')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => t.scaleAction('flip')}>
                  <Type />{tr('점 이름 반대편으로')}
                </DropdownMenuItem>
                {t.parts.length > 2 && (
                  <DropdownMenuItem onSelect={() => t.scaleAction('split')}>
                    <AlignHorizontalSpaceBetween />{tr('점 사이 간격 균등하게')}
                  </DropdownMenuItem>
                )}
              </>
            )}
            {t.plotLinks && <PlotLinkMenu links={t.plotLinks} nested />}
            {t.plotPoints && (
              <>
                {t.enlargePoints && (
                  <DropdownMenuItem onSelect={t.enlargePoints}>
                    <Maximize2 />
                    {tr('선택한 점 확대도 만들기')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Type />{tr('점 이름')}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="selection-menu">
                    {Object.entries(pointNames).map(([key, label]) => (
                      <DropdownMenuItem key={key} onSelect={() => t.formatPoints({ names: key as PointNames })}>
                        {tr(label)}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                {t.plotPoints.canHide && (
                  <DropdownMenuItem onSelect={() => t.formatPoints({ dots: t.plotPoints?.dots !== true })}>
                    <CircleDot />
                    {t.plotPoints.dots === true ? tr('점 숨기기') : tr('점 표시')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => t.formatPoints({ xGuide: t.plotPoints?.xGuide !== true })}>
                  <MoveDown />
                  {t.plotPoints.xGuide === true ? tr('X축 투영선 제거') : tr('X축 투영선 추가')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => t.formatPoints({ yGuide: t.plotPoints?.yGuide !== true })}>
                  <MoveLeft />
                  {t.plotPoints.yGuide === true ? tr('Y축 투영선 제거') : tr('Y축 투영선 추가')}
                </DropdownMenuItem>
              </>
            )}
            {t.singleBed && <>
              {item('splitBed', Scissors, tr('이 층을 둘로 나누기'))}
              {item('copyBed', CopyPlus, tr('아래에 같은 층 복제'))}
            </>}
            {t.comboAction && item('comboAction', t.comboAction.icon === 'label' ? Type : AlignCenterHorizontal, t.comboAction.title)}
            {t.evenBeds && item('evenBeds', Equal, tr('선택한 층 두께 맞추기'))}
            {t.reverseBeds && item('reverseBeds', ArrowLeftRight, tr('사층리 방향 뒤집기'))}
            {t.choices.length > 0 && <>
              {item('branchTest', Diamond, tr('다음 판단 연결'), t.choices.map(v => v ? '예' : '아니요').join(' · '))}
              {item('branchResult', ScrollText, tr('결론 연결'), t.choices.map(v => v ? '예' : '아니요').join(' · '))}
            </>}
            {t.canConnectPairs && item('pairConnect', ArrowLeftRight, tr('상호 비판 연결'))}
            {t.atoms?.canGroup && item('group', Group, tr('입자 묶기'), mod + 'G')}
            {t.atoms?.canRelease && item('ungroup', Ungroup, tr('입자 묶음 해제'), mod + 'Shift G')}
            {t.canConnect && item('connect', ArrowRight, t.atoms ? tr('점선 결합') : tr('선택한 두 도형 연결'), mod + 'Enter')}
            {t.canReverse && item('reverse', ArrowLeftRight, tr('연결 방향 반전'))}
            {t.canCopyParts && item('partDuplicate', CopyPlus, t.atoms ? (t.atoms.grouped ? tr('입자 묶음 복제') : tr('입자 복제')) : t.pinIds ? tr('선택한 지점 복제') : t.zone ? tr('선택한 영역 복제') : t.copyQuake ? tr('관측소 복제') : t.field ? tr('등치선 그대로 복제') : t.kit ? tr('선택한 항목 복제') : t.flowNodes ? tr('도형 복제') : tr('주석 복제'), mod + 'D')}
            {item('partDelete', Trash2, tr('선택 요소 삭제'), '⌫')}
            <DropdownMenuSeparator />
          </>
        )}
        {t.multi && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={!t.canAlign}>
              <AlignStartVertical />
              {tr('정렬 및 간격')}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="selection-menu">
              {alignments.map(([key, title, Icon], i) => (
                <DropdownMenuItem disabled={i > 5 && t.count < 3} key={key} onSelect={() => t.align(key)}>
                  <Icon />
                  {title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {(!inside || t.flowNodes) && id && (
          <>
            {item('copy', Copy, tr('복사'), mod + 'C')}
            {item('cut', Scissors, tr('잘라내기'), mod + 'X')}
          </>
        )}
        {id &&
          t.canFrame &&
          item('resizeLayer', Maximize2, t.framing ? tr('크기 조절 완료') : tr('레이어 크기 조절'), 'S')}
        {id && item('store', Component, inside ? tr('레이어 전체를 내 요소에 저장') : tr('내 요소에 저장'), mod + '⌥K')}
        {(!inside || t.canPaste) && item('paste', ClipboardPaste, tr('붙여넣기'), mod + 'V', !t.canPaste)}
        {id && !inside && (
          <>
            {item('duplicate', CopyPlus, tr('복제'), mod + 'D')}
            {t.canArrange && item('arrange', LayoutGrid, tr('비교·선택지 배치'))}
            <DropdownMenuSeparator />
            {t.canWrapPaper && item('paper', NotebookPen, tr('자료지로 감싸기'))}
            {t.canFitDialogue
              ? item('fitDialogue', MessagesSquare, tr('그림에 대화문 다시 맞춤'))
              : t.canWrapDialogue && item('dialogue', MessagesSquare, tr('대화문으로 감싸기'))}
            {t.canGroup && item('group', Group, tr('그룹으로 묶기'), mod + 'G')}
            {t.canRelease && item('ungroup', Ungroup, tr('그룹 해제'), mod + '⇧G')}
            {item('front', BringToFront, tr('맨 앞으로'), '⇧]')}
            {item('up', ArrowUp, tr('앞으로'), ']')}
            {item('down', ArrowDown, tr('뒤로'), '[')}
            {item('back', SendToBack, tr('맨 뒤로'), '⇧[')}
            {item('lock', Lock, tr('레이어 잠금'), mod + '⇧L')}
            {item('hide', t.allHidden ? Eye : EyeOff, t.allHidden ? tr('표시') : tr('숨기기'), mod + '⇧H')}
            {item('delete', Trash2, tr('삭제'), '⌫')}
            <DropdownMenuSeparator />
          </>
        )}
        {site.under.length > 1 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <MousePointer2 />
              {tr('겹친 레이어 선택')}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="selection-menu">
              {site.under.map((k) => (
                <DropdownMenuItem key={k} onSelect={() => t.choose([k])}>
                  {ids.includes(k) ? <Check /> : <Layers3 />}
                  {name(doc, k)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {id && !inside && parent(id) && item('parent', ChevronLeft, tr('상위 그룹 선택'), 'Esc')}
        {!!t.locks.size &&
          (!site.locked || t.locks.size > 1) &&
          item('unlockAll', LockOpen, tr('모든 잠금 해제'), mod + '⌥⇧L')}
        {!!hidden.size && item('showAll', Eye, tr('모두 표시'))}
        {item('selectAll', Layers3, tr('전체 선택'), mod + 'A')}
        {!!id && item('clear', X, tr('선택 해제'), mod + '⇧A')}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function MultiInspector({
  tools: t,
  doc: source,
  previews,
  update,
  json,
}: {
  tools: SelectionTools
  doc: Document
  previews: Previews
  update: Update
  json: () => void
}) {
  const doc = usePreview(previews, source)?.doc ?? source
  const { ids, parts, inside, spacing } = t
  const gridCells = t.grid && parts.length > 0 && parts.every((p) => p.focus.startsWith('gCell:'))
  const gapLabel = spacing?.vertical ? tr('세로 간격') : tr('가로 간격')
  const gapSummary = !spacing
    ? undefined
    : spacing.uniform
      ? gapLabel + ' ' + Number(spacing.gap.toFixed(2))
      : tr('서로 다른 간격')
  return (
    <PropertyPanel className="multi-inspector">
      <div className="tabs">
        <Layers3 />
        <b>
          {tr('{0}개 {1} 선택', t.count, inside ? tr('요소') : tr('레이어'))}
        </b>
        <PropertyTools />
        <button data-ui-hint="" aria-label={tr('JSON 편집')} onClick={json}>
          <CodeXml />
        </button>
      </div>
      <div className="scroll">
        {t.sizing && <SelectionSize plan={t.sizing} update={update} />}
        {t.kit && t.cells.length > 1 && t.cells.length === parts.length && (
          <KitItemControls mark={t.kit} base={markPath(ids[0])} items={t.cells} update={update} />
        )}
        {t.pinIds && <PinBatch tools={t} update={update} />}
        {t.zone && <ZoneBatch tools={t} update={update} />}
        {gridCells ? (
          <GridBatch tools={t} update={update} />
        ) : (
          <Section name={tr('정렬 및 간격')} summary={gapSummary}>
            <div className="multi-align" role="group" aria-label={tr('선택 항목 정렬')}>
              {alignments.slice(0, t.count < 3 ? 6 : 8).map(([key, title, Icon]) => (
                <button
                  disabled={!t.canAlign}
                  key={key}
                  data-property-name={t.canAlign ? title : undefined}
                  data-property-kind="action"
                  data-ui-hint=""
                  aria-label={title}
                  onClick={() => t.align(key)}
                >
                  <Icon />
                </button>
              ))}
            </div>
            {spacing &&
              (spacing.uniform ? (
                <Numeric name={gapLabel} value={spacing.gap} change={t.setGap} bounds={[0, 2000, 0.5]} />
              ) : (
                <div className="science-row">
                  <button onClick={() => t.align(spacing.vertical ? 'distributeY' : 'distributeX')}>
                    <Equal />
                    {tr('간격 균등하게 맞추기')}
                  </button>
                </div>
              ))}
            {!t.canMove && <p className="science-help">{tr('위치가 데이터에 연결된 레이어가 있습니다.')}</p>}
          </Section>
        )}
        {!inside && <LayerBlend doc={doc} ids={ids} update={update} />}
        {!inside && <SharedStyles doc={doc} ids={ids} update={update} />}
        <BatchActions tools={t} />
        <SelectionList tools={t} doc={doc} />
      </div>
    </PropertyPanel>
  )
}
