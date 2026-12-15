import { PointLinkButton, PointLinkItems, type PointLinks } from './PointLinks'
import { HoldAction, type HoldTools } from './holds/HoldAction'
import { LockKeyholeOpen } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Check,
  GitFork,
  ChevronDown,
  Link2,
  Layers2,
  ListPlus,
  EyeOff,
  LockKeyhole,
  PanelRight,
  TextCursorInput,
  Variable,
  Move,
  RotateCw,
  LocateFixed,
  SlidersHorizontal,
  ListChecks,
} from 'lucide-react'
import type { Constant } from '../../src/math/motion/constants'
import { kindTitle } from '../../src/math/edit'
import { pointStack } from '../../src/math/motion/stack'
import { choice, keyOf, type Motion } from '../../src/math/motion/inputs'
import { coordinateLinks } from '../../src/math/coordinate-links'
import { ReleaseLinks } from './CoordinateLinker'
import { DragSettings } from './DragSettings'
import { dragInputs, hasDragSetting } from '../../src/math/motion/drag-settings'
import { DriveOptions, Direction, dimension, type InspectDrive } from './DriveOptions'
import { readSource, type Declaration, type Source } from '../../src/math/source'
import type { MathDiagramMark } from '../../src/math/types'
import { BranchPicker } from './branches/BranchPicker'
import { useMotionPosition } from './motion-position'
import { controlValues } from '../../src/math/motion/control-values'
import { RelationAction, RelationIcon, useRelations } from './relations/RelationAction'
import { PointInspector } from './PointInspector'
import { PointScrub, scrubWidth } from './PointScrub'
import { PointCoordinates, type InputMode } from './PointCoordinates'
import type { Output } from './math-runtime'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuContent,
  DropdownMenuSeparator,
} from '../components/ui/dropdown-menu'
import './point-motion.css'

type Props = {
  m: Motion
  pathLinks?: PointLinks
  hold: HoldTools
  row: Declaration
  drive?: string
  source: Source
  mark: MathDiagramMark
  output: Output
  proposal?: Output
  preview: (draft?: Output) => void
  apply: (dsl: string) => void
  z: number
  open: boolean
  expand: (on: boolean) => void
  more: () => void
  pick: (id: string, multi?: boolean) => void
  choose: (name: string) => void
  inspect: InspectDrive
  highlight: (id?: string) => void
  reset: (ids?: string[]) => void
  held: boolean
  connect: (item: Constant) => void
  edit: () => void
  rename: () => void
  direct: boolean
}
export function MotionPicker({
  m,
  pathLinks,
  hold,
  row,
  drive,
  source,
  mark,
  output,
  proposal,
  preview,
  apply,
  z,
  open,
  expand,
  choose,
  inspect,
  highlight,
  reset,
  pick,
  more,
  held,
  connect,
  edit,
  rename,
  direct,
}: Props) {
  const rules = useRelations(source, [m.id])
  const [branching, showBranches] = useState(false)
  const branches = m.branches
  const branchWidth = branches ? 54 : 0
  const linkWidth = pathLinks ? 28 : 0
  const [linking, showLinks] = useState(false)
  const linkingNow = !!pathLinks && linking && !open
  function applyLink(dsl: string) {
    reset([m.id])
    apply(dsl)
  }
  const [mode, setMode] = useState<InputMode>()
  const [fieldIndex, setIndex] = useState(0)
  const position = (next?: InputMode, index = 0) => {
    setIndex(index)
    setMode(next)
  }
  const ins = output.inspection
  const current = choice(m, drive)
  const canPosition = !!(current && ins.frame && row.kind !== 'Point3D')
  const canAdjust = !!(current && ins.frame && m.local !== 'free' && !current.held)
  const [holding, setHold] = useState(false)
  const canHold =
    canPosition && Object.keys(ins.points).some((k) => k !== m.id && source.byId.get(k)?.kind !== 'Point3D')
  const holdWidth = canHold ? 28 : 0
  const editable = canPosition || canAdjust
  const canSetDrag = editable && !current?.held && (dragInputs(m).size > 1 || hasDragSetting(source, m.id))
  const directValue = current && dimension(m, row)
  const local = current && !current.support && directValue
  const p = ins.points[m.id]
  const stack = useMemo(() => (p ? pointStack(ins.points, p, z) : []), [ins, p, z])
  const stacked = stack.length > 1
  const constants = m.constants ?? []
  const instant = m.prospective && constants[0]
  const value = instant
    ? instant.curve + ' · ' + instant.text + ' 조절'
    : current?.inactive
      ? '고정 · 기준 변경'
      : local
        ? local.join(' ')
        : (current?.caption ??
          current?.name ??
          (constants.length ? '상수 연결' : branches ? branches.label + ' 선택' : '위치 고정'))
  const links = useMemo(
    () =>
      coordinateLinks(source)
        .filter((l) => l.offsets.has(m.id) && current?.inputs.some((p) => p.owner === '@' && p.field === l.name))
        .map((link) => {
          const others = [...link.offsets.keys()].filter((k) => k !== m.id)
          const peers = others.length <= 2 ? others.join('·') : others.length + '개 점'
          return peers + ' ' + link.axis.toUpperCase()
        })
        .join(' · '),
    [source, m.id, current],
  )
  const compact = current?.held
    ? value
    : links && !current?.inactive
      ? links
      : current && !local && value.length > 11 && current.inputs.length > 1
        ? new Set(current.inputs.map((q) => (q.owner === '@' ? q.field : q.owner))).size + '개 값'
        : value
  // Keep the trigger anchored to the original point while typing. The
  // displayed angle, ratio or t must follow the proposed construction.
  const readout = useMemo(() => {
    if (!proposal || !local) return
    const q = readSource(proposal.dsl).byId.get(m.id)
    return q && dimension(m, q)?.join(' ')
  }, [proposal, !!local, m])
  const values = useMemo(
    () => (canAdjust && current && !current.inactive ? controlValues(source, m.id, current) : []),
    [source, canAdjust, current, m.id],
  )
  const fields =
    values.length <= 2 || (values.length === 3 && m.local === 'space' && !current?.support) ? values : []
  const grouped = values.length > 0 && !fields.length
  const width = grouped ? 44 : scrubWidth(fields.length)
  const caption = width && local ? local[0] : (readout ?? compact)
  const nameWidth = Math.min(
    258 - width - rules.width - branchWidth - holdWidth - linkWidth,
    (current || instant ? Math.min(195, Math.max(96, (width && local ? 53 : 84) + caption.length * 10)) : 106) +
      (stacked ? 25 : 0),
  )
  const span = linkWidth + holdWidth + nameWidth + width + rules.width + branchWidth + (editable ? 28 : 0)
  const { bar, placement } = useMotionPosition(
    p,
    source,
    output,
    z,
    span,
    rules.opened ? 'relation' : linkingNow ? 'links' : branching ? 'branches' : 'values',
    rules.opened ? 0 : rules.width + (branching ? 0 : branchWidth + holdWidth + (linkingNow && editable ? 28 : 0)),
    branches?.options,
    pathLinks?.options.length,
  )
  if (!p || !placement) return null
  const { left, top } = placement
  return (
    <div
      ref={bar}
      className="mc-motion-bar"
      style={{ left, top, width: span }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <PointInspector
        motion={m}
        row={row}
        mark={mark}
        output={output}
        source={source}
        direct={direct}
        current={current}
        canPosition={canPosition}
        values={values}
        canSetDrag={canSetDrag}
        changeHolds={canHold ? () => setHold(true) : undefined}
        value={readout ?? value}
        menu={() => expand(true)}
        position={position}
        preview={preview}
        proposal={proposal}
        apply={apply}
        highlight={highlight}
      />
      <DropdownMenu modal={false} open={open} onOpenChange={expand}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="mc-motion"
            data-slot="point-motion"
            style={{ width: nameWidth }}
            aria-label={
              m.id + ' 이동 기준 · ' + (readout ?? value) + (stacked ? ' · 겹친 점 ' + stack.length + '개' : '')
            }
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => {
              e.preventDefault()
              e.stopPropagation()
              expand(true)
            }}
            data-ui-hint="" aria-description={
              stacked
                ? '겹친 점 선택 · Alt 클릭으로 전환'
                : local
                  ? '이동 기준 선택 · ' + value
                  : current
                    ? m.id + ' 이동 · ' + value + (current.held ? '' : ' 연동')
                    : instant
                      ? '점을 끌면 ' + instant.curve + '의 ' + instant.text + '을 함께 바꿉니다'
                      : constants.length
                        ? '함수식의 숫자를 골라 끌어서 조절합니다'
                        : branches
                          ? '후보를 골라 ' + branches.label + '의 위치를 바꿉니다'
                          : '작도 관계로 위치가 정해진 점입니다'
            }
          >
            {stacked ? (
              <span className="mc-stack-badge" aria-hidden>
                <Layers2 />
                {stack.length}
              </span>
            ) : local ? (
              m.local === 'turn' ? (
                <RotateCw aria-hidden />
              ) : (
                <Move aria-hidden />
              )
            ) : current ? (
              current.inactive ? (
                <LockKeyhole aria-hidden />
              ) : current.axis !== undefined ? (
                <Direction drive={current} />
              ) : (
                <Link2 aria-hidden />
              )
            ) : constants.length ? (
              <Variable aria-hidden />
            ) : branches ? (
              <GitFork aria-hidden />
            ) : (
              <LockKeyhole aria-hidden />
            )}
            <span>
              {stacked && m.local !== 'free' && m.id + ' · '}
              {caption}
            </span>
            {!local && current && !current.inactive && !current.held && '연동'}
            <ChevronDown aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={top + 13 < p.y * z ? 'top' : 'bottom'}
          sideOffset={5}
          collisionPadding={10}
          className="selection-menu mc-motion-menu"
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          {stacked && (
            <>
              <DropdownMenuLabel>
                겹친 점 {stack.length}개 <small className="mc-variable">Alt 클릭</small>
              </DropdownMenuLabel>
              {stack.map((id) => {
                const row = source.byId.get(id)
                if (!row) return null
                const note = source.notes.get(id)?.fields
                const hidden = note?.visible === 'false' || note?.isGuide === 'true'
                return (
                  <DropdownMenuItem
                    key={id}
                    aria-label={id + ' · ' + kindTitle(row) + ' 선택'}
                    className="mc-stack-row"
                    onClick={(e) => pick(id, e.shiftKey || e.ctrlKey || e.metaKey)}
                  >
                    <Check style={{ visibility: id === m.id ? 'visible' : 'hidden' }} />
                    <span>{id}</span>
                    {hidden && <EyeOff aria-label="인쇄에서 숨김" />}
                    <small className="mc-variable">{kindTitle(row)}</small>
                  </DropdownMenuItem>
                )
              })}
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuLabel>
            {m.id} {m.local === 'free' ? '자유점' : '이동 기준'}
          </DropdownMenuLabel>
          {current?.inactive && (
            <div className="mc-constant-hint">
              지금은 저장한 값으로 이 점을 움직일 수 없어요. 다른 이동 기준을 선택하세요.
            </div>
          )}
          {!current && (
            <div className="mc-constant-hint">
              {held
                ? '놓은 위치로 옮길 때 바꿀 상수를 선택하세요. Esc로 취소합니다.'
                : instant
                  ? '점을 끌면 이 값이 함께 바뀝니다. 먼저 연결해 수치를 입력할 수도 있어요.'
                  : constants.length
                    ? '상수를 선택하면 점을 끌어 그 값을 조절할 수 있어요.'
                    : branches
                      ? '도판 위의 번호를 눌러 다른 위치를 고를 수 있어요.'
                      : '연결된 식과 작도 조건에 따라 위치가 정해져요.'}
            </div>
          )}
          <DriveOptions inspect={inspect} m={m} row={row} drive={drive} ins={ins} choose={choose} />
          {current && constants.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>함수 상수 연결</DropdownMenuLabel>
            </>
          )}
          {constants.map((item) => (
            <DropdownMenuItem
              key={item.variable}
              className="mc-constant"
              aria-label={[item.curve, ...(item.sections ?? [])].join(' · ') + '의 ' + item.text + ' 연결'}
              onSelect={() => connect(item)}
            >
              <Variable aria-hidden />
              <span>{[item.curve, ...(item.sections ?? [])].join(' · ')}</span>
              <code>
                {item.start > 12 && '…'}
                {item.expr.slice(Math.max(0, item.start - 12), item.start)}
                <b>{item.text}</b>
                {item.expr.slice(item.start + item.text.length, item.start + item.text.length + 12)}
                {item.expr.length > item.start + item.text.length + 12 && '…'}
              </code>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {pathLinks && <PointLinkItems links={pathLinks} apply={applyLink} />}
          {branches && (
            <DropdownMenuItem onSelect={() => showBranches(true)}>
              <GitFork />
              {branches.label} 위치 선택
              <small className="mc-variable">{branches.options.length}곳</small>
            </DropdownMenuItem>
          )}
          {canPosition && (
            <DropdownMenuItem onSelect={() => position('coordinates')}>
              <LocateFixed />
              좌표로 이동
            </DropdownMenuItem>
          )}
          {canAdjust && (
            <DropdownMenuItem onSelect={() => position('values')}>
              <SlidersHorizontal />
              연결값 조절
            </DropdownMenuItem>
          )}
          {canHold && (
            <DropdownMenuItem onSelect={() => setHold(true)}>
              <LockKeyholeOpen />
              {current?.held ? '고정할 점 변경' : '다른 점 고정'}
            </DropdownMenuItem>
          )}
          {canSetDrag && (
            <DropdownMenuItem onSelect={() => position('drag')}>
              <ListChecks />
              드래그 설정
            </DropdownMenuItem>
          )}
          <ReleaseLinks
            selected={[m.id]}
            source={source}
            apply={(dsl, ids) => {
              reset(ids)
              apply(dsl)
            }}
          />
          {rules.visible && (
            <DropdownMenuItem onSelect={() => rules.set(true)}>
              <RelationIcon />
              작도 조건
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={more}>
            <ListPlus />
            여러 점 선택
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={rename}>
            <TextCursorInput />
            라벨 편집
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={edit}>
            <PanelRight />
            {direct ? '작도 편집' : '연결된 요소 보기'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {grouped && (
        <button
          type="button"
          className="mc-drive-count"
          aria-label={m.id + '의 연결값 ' + values.length + '개 조절'}
          data-ui-hint="" aria-description={'연결값 조절 · ' + values.map((q) => q.name).join(', ')}
          aria-expanded={mode === 'values' && !open}
          onClick={() => position(mode === 'values' ? undefined : 'values')}
        >
          <SlidersHorizontal aria-hidden />
          {values.length}
        </button>
      )}
      {fields.length > 0 && (
        <PointScrub
          key={fields.map((q) => keyOf(q.input)).join(',')}
          id={m.id}
          fields={fields}
          mark={mark}
          source={source}
          proposal={proposal}
          preview={preview}
          apply={apply}
          edit={(index) => position('values', index)}
        />
      )}
      {pathLinks && (
        <PointLinkButton links={pathLinks} apply={applyLink} place={placement} open={linkingNow} set={showLinks} />
      )}
      {canHold && (
        <HoldAction
          {...hold}
          active={!!current?.held}
          selected={[m.id]}
          output={output}
          source={source}
          mark={mark}
          side={placement.side}
          align={placement.align}
          offset={placement.offset}
          open={holding}
          set={setHold}
        />
      )}
      {editable && current && (
        <PointCoordinates
          fieldIndex={fieldIndex}
          id={m.id}
          row={row}
          mark={mark}
          output={output}
          drive={current}
          source={source}
          settings={
            <DragSettings
              source={source}
              motion={m}
              current={current}
              highlight={highlight}
              close={() => position(undefined)}
              apply={(dsl) => {
                reset()
                if (dsl !== source.lines.join('\n')) apply(dsl)
              }}
            />
          }
          canPosition={canPosition}
          canAdjust={canAdjust}
          mode={open ? undefined : mode}
          set={position}
          side={placement.side}
          align={placement.align}
          offset={placement.offset}
          preview={preview}
          apply={apply}
        />
      )}
      {branches && (
        <BranchPicker
          id={m.id}
          choices={branches}
          source={source}
          mark={mark}
          output={output}
          bar={bar}
          place={placement}
          z={z}
          opened={branching && !open}
          set={showBranches}
          preview={preview}
          apply={apply}
        />
      )}
      <RelationAction
        offset={placement.offset}
        output={output}
        state={rules}
        ids={[m.id]}
        source={source}
        mark={mark}
        side={placement.side}
        align={placement.align}
        preview={preview}
        apply={(dsl, ids) => {
          reset(ids)
          apply(dsl)
        }}
      />
    </div>
  )
}
