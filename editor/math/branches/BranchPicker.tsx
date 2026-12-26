import { t } from '../../../src/i18n/index'
import { usePointView } from '../PointView'
import { useLayoutEffect, useMemo, useState, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Popover } from 'radix-ui'
import { Check, X, GitFork, ArrowRightLeft } from 'lucide-react'
import { chooseBranch, type Branches } from '../../../src/math/branches/edit'
import { coordinates } from '../../../src/math/coordinates'
import type { Source } from '../../../src/math/source'
import type { MathDiagramMark } from '../../../src/math/types'
import { DiagramError, type Output } from '../math-runtime'
import { PointPanelHeader } from '../PointPanelHeader'
import { useMathProposal } from '../useMathProposal'
import { BranchMarkers } from './BranchMarkers'
import './branches.css'

type Props = {
  id: string
  source: Source
  mark: MathDiagramMark
  output: Output
  choices: Branches
  z: number
  bar: RefObject<HTMLDivElement | null>
  place: {
    left: number
    top: number
    align: 'start' | 'center' | 'end'
    side: 'top' | 'bottom' | 'left' | 'right'
    offset: number
  }
  opened: boolean
  set: (v: boolean) => void
  preview: (draft?: Output) => void
  apply: (dsl: string) => void
}

const round = (v: number) => Number(v.toFixed(4))
const problem = (e: unknown) => {
  const issue = e instanceof DiagramError && e.issues?.[0]
  if (!issue) return t('이 위치에서는 연결한 작도를 완성할 수 없습니다.')
  const subject = issue.objectId ? issue.objectId + ' · ' : ''
  if (issue.message.includes('닫힌 면')) return t('{0}음영의 경계가 열립니다. 다른 위치를 선택하세요.', subject)
  if (issue.message.includes('기하 관계')) return t('{0}연결된 점을 만들 수 없습니다. 다른 위치를 선택하세요.', subject)
  return subject + issue.message
}

export function BranchPicker(props: Props) {
  const { id, choices, opened, set, place: p } = props
  const { exposeBranch } = usePointView()
  useLayoutEffect(() => {
    exposeBranch({ id, choices, open: () => set(true) })
    return () => exposeBranch()
  }, [exposeBranch, id, choices, set])
  const label = t('{0} {1} 위치 선택', id, choices.label)
  const position = choices.options.findIndex((q) => q.index === choices.current)
  return (
    <Popover.Root open={opened} onOpenChange={set}>
      <Popover.Trigger asChild>
        <button
          className="mc-branch-button"
          type="button"
          data-slot="point-branches"
          aria-label={label}
          data-ui-hint="" aria-description={label + ' · ' + (position + 1) + ' / ' + choices.options.length}
        >
          <GitFork aria-hidden />
          {position + 1}/{choices.options.length}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="mc-position-panel mc-branch-panel"
          aria-label={label}
          side={p.side}
          align={p.align}
          sideOffset={p.offset}
          collisionPadding={10}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onInteractOutside={(e) => {
            if (e.target instanceof Element && e.target.closest('[data-branch-pick]')) e.preventDefault()
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            set(false)
          }}
        >
          <BranchOptions {...props} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function BranchOptions({ id, source, choices, output, z, bar, place, mark, set, preview, apply }: Props) {
  const { label, options, current } = choices
  const [index, pick] = useState(current)
  const [hover, aim] = useState<number>()
  const chosen = options.find((b) => b.index === index) ?? options[0]
  const base = options.findIndex((b) => b === chosen)
  const row = useRef<HTMLDivElement>(null)
  const selected = index !== current
  const edit = useMemo(
    () => (selected ? { dsl: chooseBranch(source, id, index, chosen.peer), ids: [id] } : undefined),
    [source, id, index, chosen.peer, selected],
  )
  const labelNote = source.notes.get(id)
  const adjust = !chosen.peer && labelNote?.fields.label && !labelNote.fields.labelOffset ? 'local' : false
  const { pending, next, error, clipped } = useMathProposal(mark, edit, preview, problem, adjust, true)
  const frame = output.inspection.frame!
  const project = coordinates(frame, output.scene).canvas
  const save = () => {
    if (!next) return
    set(false)
    apply(next.dsl)
  }
  function select(i: number, focus = false) {
    pick(options[i].index)
    aim(undefined)
    const el = row.current?.querySelectorAll('button')[i]
    if (focus) el?.focus({ preventScroll: true })
    el?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <>
      <PointPanelHeader>
        <strong>
          {t('{0} · {1} 위치', id, label)}
        </strong>
        <button type="button" data-ui-hint="" aria-description={t('닫기 (Esc)')} aria-label={t('위치 선택 닫기')} onClick={() => set(false)}>
          <X />
        </button>
      </PointPanelHeader>
      <div
        className="mc-branch-options"
        ref={row}
        role="group"
        aria-label={t('{0} 후보', label)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            select((base + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length, true)
          } else if (e.key === 'Enter' && e.target === row.current?.querySelectorAll('button')[base]) {
            e.preventDefault()
            save()
          }
        }}
      >
        {options.map((b, i) => {
          const pt = project(b)
          const outside = pt.x < 0 || pt.y < 0 || pt.x > output.scene.width || pt.y > output.scene.height
          return (
            <button
              type="button"
              key={b.index}
              aria-pressed={index === b.index}
              aria-label={label + ' ' + (i + 1) + (b.peer ? t(' · {0}와 맞바꾸기', b.peer) : '')}
              data-hover={hover === b.index || undefined}
              onPointerEnter={() => aim(b.index)}
              onPointerLeave={() => aim(undefined)}
              onClick={() => select(i)}
            >
              <b>{i + 1}</b>
              <span>
                ({round(b.x)}, {round(b.y)})
              </span>
              {b.index === current ? (
                <small>{t('현재')}</small>
              ) : b.peer ? (
                <small>
                  <ArrowRightLeft />
                  {b.peer}
                </small>
              ) : outside ? (
                <small>{t('범위 밖')}</small>
              ) : null}
            </button>
          )
        })}
      </div>
      <div role="status" className="mc-position-info" data-alert={!!error || undefined}>
        {!selected
          ? t('도판의 번호나 목록에서 고르세요.')
          : pending
            ? t('연결된 작도 확인 중…')
            : (error ??
              (chosen.peer
                ? t('{0}와 {1}의 위치를 맞바꿉니다.', id, chosen.peer)
                : t('연결된 작도를 함께 조절합니다.')))}
      </div>
      <footer>
        <button type="button" onClick={() => set(false)}>
          {t('취소')}
        </button>
        <button type="button" className="mc-position-apply" disabled={!next} onClick={save}>
          <Check />
          {clipped ? t('여백 확인') : chosen.peer ? t('맞바꾸기') : t('적용')}
        </button>
      </footer>
      {bar.current &&
        createPortal(
          <BranchMarkers
            output={output}
            choices={choices}
            z={z}
            offset={place}
            active={index}
            hover={hover}
            aim={aim}
            select={select}
          />,
          bar.current,
        )}
    </>
  )
}
