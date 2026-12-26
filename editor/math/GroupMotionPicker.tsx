import { t } from '../../src/i18n/index'
import { HoldAction, type HoldTools } from './holds/HoldAction'
import { maxHeld, withoutHold } from '../../src/math/motion/hold'
import { LockKeyhole, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ChevronDown, Link2, RotateCcw, ListPlus } from 'lucide-react'
import { linkableAxes } from '../../src/math/coordinate-links'
import { ReleaseLinks } from './CoordinateLinker'
import { kindTitle } from '../../src/math/edit'
import { choice, type Motions } from '../../src/math/motion/inputs'
import type { Source } from '../../src/math/source'
import type { DriveChoices } from './MathProvider'
import type { Output } from './math-runtime'
import { useMotionPosition } from './motion-position'
import { RelationAction, RelationIcon, useRelations } from './relations/RelationAction'
import { PointConstruction, type ConstructionProps } from './PointConstruction'
import { dimension, DriveOptions, type InspectDrive } from './DriveOptions'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'

type Props = ConstructionProps & {
  selected: string[]
  hold: HoldTools
  choices: DriveChoices
  motions: Motions
  source: Source
  output: Output
  z: number
  open: boolean
  expand: (v: boolean) => void
  more: () => void
  inspect: InspectDrive
  focus: (id?: string) => void
}

export function GroupMotionPicker({
  selected,
  hold,
  choices,
  motions,
  source,
  output,
  z,
  open,
  expand,
  focus,
  inspect,
  more,
  ...construction
}: Props) {
  const { prefer, drivers, reset } = choices
  const ins = output.inspection
  // Keep the second level inside the same menu when two columns do
  // not fit beside the trigger. Include keyboard navigation on narrow screens.
  const [detail, drill] = useState<string>()
  const [drawing, create] = useState(false)
  const adjustable = selected.some((id) => withoutHold(motions.get(id)!).drives.length > 1 || drivers.has(id))
  const [holding, setHold] = useState(false)
  const canHold = selected.length <= maxHeld + 1 && selected.every((k) => motions.get(k)?.local !== 'space')
  const lockWidth = canHold ? 28 : 0
  const canLink = linkableAxes(source, selected).length > 0
  const [linking, connect] = useState(false)
  const rules = useRelations(source, selected)
  const editRules = () => {
    showPanel(false)
    expand(false)
    rules.set(true)
  }
  const span = lockWidth + rules.width + (adjustable ? 178 : 158) + (canLink ? 32 : 0)
  const showPanel = (value: boolean) => {
    if (!value) connect(false)
    if (adjustable) create(value)
    else expand(value)
  }
  function startLink() {
    connect(true)
    showPanel(true)
  }
  const anchor = useMemo(() => {
    const locations = selected.map((id) => ins.points[id])
    const xs = locations.map((p) => p.x),
      ys = locations.map((p) => p.y)
    return { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: Math.min(...ys) }
  }, [selected, ins])
  const { bar, placement: place } = useMotionPosition(
    anchor,
    source,
    output,
    z,
    span,
    rules.opened ? 'relations' : adjustable ? 'compact' : 'construct',
    rules.opened ? 0 : rules.width + (canLink ? 32 : 0) + lockWidth,
  )
  if (!place) return null
  const { left, top } = place
  const narrow = window.innerWidth < 590
  const chosen = detail && narrow && selected.includes(detail) ? motions.get(detail) : undefined
  const back = () => {
    drill(undefined)
    focus()
    inspect()
  }
  const name = t('점 {0}개 이동 기준', selected.length)
  return (
    <div
      ref={bar}
      className="mc-motion-bar"
      style={{ left, top, width: span }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {adjustable && (
        <DropdownMenu
          modal={false}
          open={open}
          onOpenChange={(value) => {
            expand(value)
            if (!value) back()
          }}
        >
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="mc-motion"
              style={{ flex: 1, minWidth: 0 }}
              aria-label={name}
              data-ui-hint="" aria-description={t('선택한 점별로 이동 기준 설정 (Shift F10)')}
              data-slot="point-drivers"
            >
              <Link2 aria-hidden />
              <span>{name}</span>
              <ChevronDown aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={top < anchor.y * z ? 'top' : 'bottom'}
            sideOffset={5}
            collisionPadding={9}
            className="selection-menu mc-motion-menu"
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (chosen && e.key === 'ArrowLeft') {
                e.preventDefault()
                back()
              }
            }}
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            {chosen ? (
              <>
                <DropdownMenuItem
                  aria-label={t('점 목록으로 돌아가기')}
                  onSelect={(e) => {
                    e.preventDefault()
                    back()
                  }}
                >
                  <ChevronLeft />
                  {chosen.id} · {kindTitle(source.byId.get(chosen.id)!)}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DriveOptions
                  m={withoutHold(chosen)}
                  row={source.byId.get(chosen.id)!}
                  ins={ins}
                  drive={drivers.get(chosen.id)}
                  inspect={inspect}
                  choose={(value) => prefer(chosen.id, value)}
                />
              </>
            ) : (
              <>
                <DropdownMenuLabel>{name}</DropdownMenuLabel>
                {selected.map((id) => {
                  const m = withoutHold(motions.get(id)!),
                    row = source.byId.get(id)!
                  const group = choice(m, drivers.get(id))
                  const local = group && !group.support && dimension(m, row)
                  const caption = local ? local[0] : (group?.caption ?? group?.name ?? t('고정'))
                  const label = (
                    <>
                      <span>{id}</span>
                      <small className="mc-variable">{caption}</small>
                    </>
                  )
                  if (m.drives.length < 2)
                    return (
                      <DropdownMenuItem key={id} disabled>
                        {label}
                      </DropdownMenuItem>
                    )
                  if (narrow)
                    return (
                      <DropdownMenuItem
                        key={id}
                        aria-label={t('{0} 이동 기준 · {1}', id, caption)}
                        onSelect={(e) => {
                          e.preventDefault()
                          focus(id)
                          drill(id)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowRight') {
                            e.preventDefault()
                            focus(id)
                            drill(id)
                          }
                        }}
                      >
                        {label}
                        <ChevronRight />
                      </DropdownMenuItem>
                    )
                  return (
                    <DropdownMenuSub
                      key={id}
                      onOpenChange={(on) => {
                        if (on) focus(id)
                      }}
                    >
                      <DropdownMenuSubTrigger aria-label={t('{0} 이동 기준 · {1}', id, caption)}>
                        {label}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuPortal>
                        <DropdownMenuSubContent className="selection-menu mc-motion-menu" collisionPadding={8}>
                          <DropdownMenuLabel>
                            {id} · {kindTitle(row)}
                          </DropdownMenuLabel>
                          <DriveOptions
                            inspect={inspect}
                            m={m}
                            row={row}
                            drive={group?.name}
                            ins={ins}
                            choose={(value) => prefer(id, value)}
                          />
                        </DropdownMenuSubContent>
                      </DropdownMenuPortal>
                    </DropdownMenuSub>
                  )
                })}
                <DropdownMenuSeparator />
                {canHold && (
                  <DropdownMenuItem onSelect={() => setHold(true)}>
                    <LockKeyhole />
                    {t('다른 점 고정')}
                  </DropdownMenuItem>
                )}
                {rules.visible && (
                  <DropdownMenuItem onSelect={editRules}>
                    <RelationIcon />
                    {t('작도 조건')}
                  </DropdownMenuItem>
                )}
                {canLink && (
                  <DropdownMenuItem onSelect={startLink}>
                    <Link2 aria-hidden />
                    {t('좌표 연결')}
                  </DropdownMenuItem>
                )}
                <ReleaseLinks
                  source={source}
                  selected={selected}
                  apply={(dsl, ids) => {
                    reset(ids)
                    construction.apply({ dsl, ids: selected })
                  }}
                />
                <DropdownMenuItem onSelect={more}>
                  <ListPlus />
                  {t('여러 점 선택')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!selected.some((id) => drivers.has(id))}
                  onSelect={() => reset(selected)}
                >
                  <RotateCcw aria-hidden />{t(' 기본 이동 기준으로')}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <PointConstruction
        {...construction}
        source={source}
        output={output}
        side={place.side}
        align={place.align}
        offset={place.offset}
        compact={adjustable}
        selected={selected}
        open={adjustable ? drawing : open}
        expand={showPanel}
        startLink={canLink ? startLink : undefined}
        startRules={rules.visible ? editRules : undefined}
        linking={canLink && linking}
        apply={(edit) => {
          if (linking) reset(selected)
          construction.apply(edit)
        }}
      />
      {!adjustable && (
        <button
          type="button"
          className="mc-position-button"
          onClick={more}
          data-ui-hint=""
          aria-label={t('여러 점 선택')}
        >
          <ListPlus />
        </button>
      )}
      {canHold && (
        <HoldAction
          {...hold}
          selected={selected}
          output={output}
          source={source}
          mark={construction.mark}
          side={place.side}
          align={place.align}
          offset={place.offset}
          open={holding}
          set={setHold}
        />
      )}
      <RelationAction
        offset={place.offset}
        output={output}
        state={rules}
        ids={selected}
        source={source}
        mark={construction.mark}
        side={place.side}
        align={place.align}
        preview={construction.preview}
        apply={(dsl, ids) => {
          reset(ids)
          construction.apply({ dsl, ids: selected })
        }}
      />
    </div>
  )
}
