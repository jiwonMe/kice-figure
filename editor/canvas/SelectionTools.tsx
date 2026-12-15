import { useIllustrations, asPlate } from '../illustration/IllustrationProvider'
import { CarFront, FlaskConical, ImageUp } from 'lucide-react'
import { isLaboratory, isRoadLab, roadSettings } from '../../src/integrated/linked'
import { useLab } from '../physics/suspension/LabProvider'
import type { SuspensionLabMark } from '../../src/physics/suspension/types'
import { PlotLinkMenu } from '../charts/PlotLinks'
import { SelectionSize } from './LayerResize'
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
import { PathMenu } from '../drawing/PathTools'
import { printPage } from '../../src/workspace/artboard'
import type { FitPage } from './Artboard'
import { pointNames, type PointNames } from '../../src/charts/plot-points'
import { Numeric, PropertyPanel, PropertyTools } from '../properties/PropertyControls'
import { PaintField } from '../properties/PaintField'
import { useState } from 'react'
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
import { partSelection } from './selection'
import type { Alignment } from '../../src/workspace/layer-geometry'
import { sharedStyle } from '../../src/workspace/layer-selection'
import './selection.css'

const mod = /Mac|iPad|iPhone/.test(navigator.platform) ? '⌘' : 'Ctrl+'
export const alignments: [Alignment, string, LucideIcon][] = [
  ['left', '왼쪽 정렬', AlignStartVertical],
  ['centerX', '가로 가운데 정렬', AlignCenterVertical],
  ['right', '오른쪽 정렬', AlignEndVertical],
  ['top', '위쪽 정렬', AlignStartHorizontal],
  ['centerY', '세로 가운데 정렬', AlignCenterHorizontal],
  ['bottom', '아래쪽 정렬', AlignEndHorizontal],
  ['distributeX', '가로 간격 균등하게', AlignHorizontalSpaceBetween],
  ['distributeY', '세로 간격 균등하게', AlignVerticalSpaceBetween],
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
        aria-label="선택 메뉴"
        onContextMenu={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <DropdownMenuLabel>
          {site.locked
            ? name(doc, site.locked)
            : inside
              ? parts.length > 1
                ? parts.length + '개 요소'
                : (parts[0].label ?? parts[0].focus)
              : ids.length > 1
                ? ids.length + '개 레이어'
                : id
                  ? name(doc, id)
                  : '아트보드'}
        </DropdownMenuLabel>
        {id && ids.length === 1 && !site.locked && isLaboratory(node(doc, id)) && (
          <DropdownMenuItem onSelect={() => {
            const mark = node(doc, id)
            if (isLaboratory(mark)) lab.editScience(mark, markPath(id))
          }}>
            <FlaskConical /> 통합과학 실험실 열기
          </DropdownMenuItem>
        )}
        {id && ids.length === 1 && !site.locked && (isRoadLab(node(doc, id)) || node(doc, id).type === 'suspensionLab') && (
          <DropdownMenuItem onSelect={() => {
            const mark = node(doc, id)
            if (isRoadLab(mark)) lab.edit(roadSettings(mark), markPath(id), mark)
            else lab.edit(mark as SuspensionLabMark, markPath(id))
          }}>
            <CarFront /> 노면 응답 실험실 열기
          </DropdownMenuItem>
        )}
        {id && ids.length === 1 && !site.locked && asPlate(node(doc,id)) && (
          <DropdownMenuItem onSelect={() => illustrations.edit(node(doc, id), markPath(id))}>
            <ImageUp /> 삽화·주석 편집
          </DropdownMenuItem>
        )}
        {id && ids.length === 1 && !site.locked && ['koreaMap', 'worldMap'].includes(node(doc, id).type) && (
          <DropdownMenuItem onSelect={() => maps.edit(node(doc, id) as MapMark, markPath(id), update)}>
            <MapPinned />
            지도 편집
          </DropdownMenuItem>
        )}
        {id && !site.locked && (ids.length > 1 || !asPlate(node(doc, id))) && (
          <DropdownMenuItem onSelect={() => illustrations.start({ useSelection: true })}>
            <ImageUp />
            선택 영역으로 삽화 만들기
          </DropdownMenuItem>
        )}
        {id && !site.locked && (
          <DropdownMenuItem onSelect={() => assist(false)}>
            <Sparkles />
            AI에 선택 영역 참조
          </DropdownMenuItem>
        )}
        {!site.locked && (
          <DropdownMenuItem onSelect={() => assist(!!id)}>
            <Sparkles />
            {id ? 'AI로 선택한 레이어 수정' : 'AI로 도판 만들기'}
          </DropdownMenuItem>
        )}
        {site.locked && (
          <DropdownMenuItem onSelect={() => t.toggleLock(site.locked!)}>
            <LockOpen />
            잠금 해제
          </DropdownMenuItem>
        )}
        {!id && !site.locked && !!doc.marks?.length && printPage(doc) && (
          <DropdownMenuItem onSelect={() => fitPage(12)}>
            <Scan />
            아트보드를 내용에 맞추기
          </DropdownMenuItem>
        )}
        {site.editText && (
          <DropdownMenuItem onSelect={site.editText}>
            <TextCursorInput />
            텍스트 편집<DropdownMenuShortcut>더블클릭</DropdownMenuShortcut>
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
            {item('parent', ChevronLeft, '도판 전체 선택', 'Esc')}
            {parts.at(-1)?.kind && item('sameKind', ListPlus, '같은 종류의 요소 선택')}
            {t.scale && (
              <>
                <DropdownMenuItem onSelect={() => t.scaleAction('toggle')}>
                  <CircleDot />
                  {t.scale.allOpen ? '채운 점으로 변경' : '빈 점으로 변경'}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => t.scaleAction('flip')}>
                  <Type />점 이름 반대편으로
                </DropdownMenuItem>
                {t.parts.length > 2 && (
                  <DropdownMenuItem onSelect={() => t.scaleAction('split')}>
                    <AlignHorizontalSpaceBetween />점 사이 간격 균등하게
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
                    선택한 점 확대도 만들기
                  </DropdownMenuItem>
                )}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Type />점 이름
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="selection-menu">
                    {Object.entries(pointNames).map(([key, label]) => (
                      <DropdownMenuItem key={key} onSelect={() => t.formatPoints({ names: key as PointNames })}>
                        {label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                {t.plotPoints.canHide && (
                  <DropdownMenuItem onSelect={() => t.formatPoints({ dots: t.plotPoints?.dots !== true })}>
                    <CircleDot />
                    {t.plotPoints.dots === true ? '점 숨기기' : '점 표시'}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => t.formatPoints({ xGuide: t.plotPoints?.xGuide !== true })}>
                  <MoveDown />
                  {t.plotPoints.xGuide === true ? 'X축 투영선 제거' : 'X축 투영선 추가'}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => t.formatPoints({ yGuide: t.plotPoints?.yGuide !== true })}>
                  <MoveLeft />
                  {t.plotPoints.yGuide === true ? 'Y축 투영선 제거' : 'Y축 투영선 추가'}
                </DropdownMenuItem>
              </>
            )}
            {t.singleBed && <>
              {item('splitBed', Scissors, '이 층을 둘로 나누기')}
              {item('copyBed', CopyPlus, '아래에 같은 층 복제')}
            </>}
            {t.comboAction && item('comboAction', t.comboAction.icon === 'label' ? Type : AlignCenterHorizontal, t.comboAction.title)}
            {t.evenBeds && item('evenBeds', Equal, '선택한 층 두께 맞추기')}
            {t.reverseBeds && item('reverseBeds', ArrowLeftRight, '사층리 방향 뒤집기')}
            {t.choices.length > 0 && <>
              {item('branchTest', Diamond, '다음 판단 연결', t.choices.map(v => v ? '예' : '아니요').join(' · '))}
              {item('branchResult', ScrollText, '결론 연결', t.choices.map(v => v ? '예' : '아니요').join(' · '))}
            </>}
            {t.canConnectPairs && item('pairConnect', ArrowLeftRight, '상호 비판 연결')}
            {t.atoms?.canGroup && item('group', Group, '입자 묶기', mod + 'G')}
            {t.atoms?.canRelease && item('ungroup', Ungroup, '입자 묶음 해제', mod + 'Shift G')}
            {t.canConnect && item('connect', ArrowRight, t.atoms ? '점선 결합' : '선택한 두 도형 연결', mod + 'Enter')}
            {t.canReverse && item('reverse', ArrowLeftRight, '연결 방향 반전')}
            {t.canCopyParts && item('partDuplicate', CopyPlus, t.atoms ? (t.atoms.grouped ? '입자 묶음 복제' : '입자 복제') : t.pinIds ? '선택한 지점 복제' : t.zone ? '선택한 영역 복제' : t.copyQuake ? '관측소 복제' : t.field ? '등치선 그대로 복제' : t.kit ? '선택한 항목 복제' : t.flowNodes ? '도형 복제' : '주석 복제', mod + 'D')}
            {item('partDelete', Trash2, '선택 요소 삭제', '⌫')}
            <DropdownMenuSeparator />
          </>
        )}
        {t.multi && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={!t.canAlign}>
              <AlignStartVertical />
              정렬 및 간격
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
            {item('copy', Copy, '복사', mod + 'C')}
            {item('cut', Scissors, '잘라내기', mod + 'X')}
          </>
        )}
        {id &&
          t.canFrame &&
          item('resizeLayer', Maximize2, t.framing ? '크기 조절 완료' : '레이어 크기 조절', 'S')}
        {id && item('store', Component, inside ? '레이어 전체를 내 요소에 저장' : '내 요소에 저장', mod + '⌥K')}
        {(!inside || t.canPaste) && item('paste', ClipboardPaste, '붙여넣기', mod + 'V', !t.canPaste)}
        {id && !inside && (
          <>
            {item('duplicate', CopyPlus, '복제', mod + 'D')}
            {t.canArrange && item('arrange', LayoutGrid, '비교·선택지 배치')}
            <DropdownMenuSeparator />
            {t.canWrapPaper && item('paper', NotebookPen, '자료지로 감싸기')}
            {t.canFitDialogue
              ? item('fitDialogue', MessagesSquare, '그림에 대화문 다시 맞춤')
              : t.canWrapDialogue && item('dialogue', MessagesSquare, '대화문으로 감싸기')}
            {t.canGroup && item('group', Group, '그룹으로 묶기', mod + 'G')}
            {t.canRelease && item('ungroup', Ungroup, '그룹 해제', mod + '⇧G')}
            {item('front', BringToFront, '맨 앞으로', '⇧]')}
            {item('up', ArrowUp, '앞으로', ']')}
            {item('down', ArrowDown, '뒤로', '[')}
            {item('back', SendToBack, '맨 뒤로', '⇧[')}
            {item('lock', Lock, '레이어 잠금', mod + '⇧L')}
            {item('hide', t.allHidden ? Eye : EyeOff, t.allHidden ? '표시' : '숨기기', mod + '⇧H')}
            {item('delete', Trash2, '삭제', '⌫')}
            <DropdownMenuSeparator />
          </>
        )}
        {site.under.length > 1 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <MousePointer2 />
              겹친 레이어 선택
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
        {id && !inside && parent(id) && item('parent', ChevronLeft, '상위 그룹 선택', 'Esc')}
        {!!t.locks.size &&
          (!site.locked || t.locks.size > 1) &&
          item('unlockAll', LockOpen, '모든 잠금 해제', mod + '⌥⇧L')}
        {!!hidden.size && item('showAll', Eye, '모두 표시')}
        {item('selectAll', Layers3, '전체 선택', mod + 'A')}
        {!!id && item('clear', X, '선택 해제', mod + '⇧A')}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SharedField({
  title,
  field,
  write,
}: {
  title: string
  field: NonNullable<ReturnType<typeof sharedStyle>>
  write: Update
}) {
  const [draft, set] = useState<string>()
  const numeric = typeof field.value === 'number'
  if (!numeric)
    return (
      <PaintField
        name={title}
        value={String(field.value)}
        mixed={field.mixed}
        change={(v, merge) => write(field.write(v), merge)}
      />
    )
  function finish() {
    const v = draft?.trim()
    set(undefined)
    if (!v || (numeric && (!Number.isFinite(+v) || +v <= 0))) return
    if (field.mixed || String(field.value) !== v) write(field.write(numeric ? +v : v))
  }
  return (
    <label className="common-field" data-property-name={title} data-inspector-field="">
      <span>{title}</span>
      <input
        aria-label={title}
        inputMode={numeric ? 'decimal' : 'text'}
        value={draft ?? (field.mixed ? '' : String(field.value))}
        placeholder="혼합"
        onChange={(e) => set(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            set(undefined)
            e.stopPropagation()
          }
        }}
      />
    </label>
  )
}

export function MultiInspector({
  tools: t,
  doc,
  update,
  json,
}: {
  tools: SelectionTools
  doc: Document
  update: Update
  json: () => void
}) {
  const { ids, parts, inside } = t
  const selected = inside
    ? parts.map((q, j) => ({ key: q.focus, text: t.handles[j]?.label ?? q.label ?? q.focus }))
    : ids.map((id) => ({ key: id, text: name(doc, id) }))
  const choose = (k: string, keep: boolean) => {
    if (inside)
      t.select(
        partSelection(
          ids[0],
          parts.filter((q) => (q.focus === k) === keep),
        ),
      )
    else t.choose(ids.filter((id) => (id === k) === keep))
  }
  return (
    <PropertyPanel className="multi-inspector">
      <div className="tabs">
        <Layers3 />
        <b>
          {t.count}개 {inside ? '요소' : '레이어'} 선택
        </b>
        <PropertyTools />
        <button data-ui-hint="" aria-label="JSON 편집" onClick={json}>
          <CodeXml />
        </button>
      </div>
      <div className="scroll">
        {t.sizing && <SelectionSize plan={t.sizing} update={update} />}
        {t.pinIds && <PinBatch tools={t} update={update}/>}
        {t.zone && <ZoneBatch tools={t} update={update}/>}
        {t.grid&&parts.length>0&&parts.every(p=>p.focus.startsWith('gCell:')) ? <GridBatch tools={t} update={update}/> : <section data-property-section="정렬 및 간격">
          <h3>정렬 및 간격</h3>
          <div className="multi-align">
            {alignments.map(([key, title, Icon], i) => (
              <button
                disabled={!t.canAlign || (i > 5 && t.count < 3)}
                key={key}
                data-ui-hint=""
                aria-label={title}
                onClick={() => t.align(key)}
              >
                <Icon />
              </button>
            ))}
          </div>
          {t.spacing && (
            <div className="gap-input">
              {t.spacing.uniform ? (
                <Numeric
                  name={t.spacing.vertical ? '세로 간격' : '가로 간격'}
                  value={t.spacing.gap}
                  change={t.setGap}
                  bounds={[0, 2000, 0.5]}
                />
              ) : (
                <button onClick={() => t.align(t.spacing!.vertical ? 'distributeY' : 'distributeX')}>
                  간격 균등하게 맞추기
                </button>
              )}
            </div>
          )}
          <p>{t.canMove ? '방향키로 이동 · Shift로 10씩 이동' : '위치가 데이터에 연결된 레이어가 있습니다.'}</p>
        </section>}
        {!inside && (
          <section className="shared-style" data-property-section="공통 스타일">
            {(
              [
                ['fontSize', '글자 크기'],
                ['strokeWidth', '선 굵기'],
                ['fill', '채움 색'],
                ['stroke', '선 색'],
              ] as const
            ).map(([field, title]) => {
              const style = sharedStyle(doc, ids, field)
              return (
                style && <SharedField title={title} field={style} key={ids.join('/') + field} write={update} />
              )
            })}
          </section>
        )}
        <section className="multi-actions" data-property-section="선택 항목 작업">
          {t.canWrapDialogue && (
            <button onClick={() => t.run('dialogue')}>
              <MessagesSquare />
              대화문으로 감싸기
            </button>
          )}
          {t.canWrapPaper && (
            <button onClick={() => t.run('paper')}>
              <NotebookPen />
              자료지로 감싸기
            </button>
          )}
          {t.canArrange && (
            <button onClick={() => t.run('arrange')}>
              <LayoutGrid />
              비교·선택지 배치
            </button>
          )}
          {t.canGroup && (
            <button onClick={() => t.run('group')}>
              <Group />
              {t.atoms ? '입자 묶기' : '그룹으로 묶기'}
            </button>
          )}
          {t.canRelease && (
            <button onClick={() => t.run('ungroup')}>
              <Ungroup />
              {t.atoms ? '입자 묶음 해제' : '그룹 해제'}
            </button>
          )}
          {t.canConnect && (
            <button data-ui-hint="" aria-description="선택한 순서로 연결" onClick={() => t.run('connect')}>
              <ArrowRight />
              {t.atoms ? '점선 결합' : '연결'}
            </button>
          )}
          {(!inside || t.canCopyParts) && (
            <button onClick={() => t.run(inside ? 'partDuplicate' : 'duplicate')}>
              <CopyPlus />
              복제
            </button>
          )}
          {!inside && (
            <button onClick={() => t.run('hide')}>
              {t.allHidden ? <Eye /> : <EyeOff />}
              {t.allHidden ? '표시' : '숨기기'}
            </button>
          )}
          <button onClick={() => t.run(inside ? 'partDelete' : 'delete')}>
            <Trash2 />
            삭제
          </button>
        </section>
        <section data-property-section="선택 목록">
          <h3>
            선택 목록<button onClick={() => t.run('clear')}>선택 해제</button>
          </h3>
          {selected.map(({ key, text }) => (
            <div className="selection-item" key={key}>
              <button onClick={() => choose(key, true)} data-ui-hint="" aria-description={text}>
                {text}
              </button>
              <button aria-label={text + ' 선택에서 제외'} onClick={() => choose(key, false)}>
                <X />
              </button>
            </div>
          ))}
          <p>
            Shift 클릭으로 선택 추가·해제
            <br />
            레이어 목록에서 Shift로 범위 선택
            <br />
            {t.inside ? mod + '드래그로 같은 종류의 요소 선택' : mod + '클릭으로 그룹 내부 선택'}
          </p>
        </section>
      </div>
    </PropertyPanel>
  )
}
