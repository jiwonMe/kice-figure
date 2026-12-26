import { t as tr } from '../../src/i18n/index'
import { useMemo, useState } from 'react'
import { PointPanelHeader } from './PointPanelHeader'
import { Popover } from 'radix-ui'
import { RelationIcon } from './relations/RelationIcon'
import { CoordinateLinker } from './CoordinateLinker'
import { ArrowRightLeft, Check, ChevronDown, DraftingCompass, Link2, X } from 'lucide-react'
import { type Tool, tools } from '../../src/math/construction'
import type { Edit } from '../../src/math/edit'
import type { Source } from '../../src/math/source'
import { buildWithPoints, pointTools, rolesOf } from '../../src/math/selection'
import type { MathDiagramMark } from '../../src/math/types'
import { Glyph } from './MathTools'
import type { Output } from './math-runtime'
import { useMathProposal } from './useMathProposal'
import './point-construction.css'

export type ConstructionProps = {
  apply: (edit: Edit) => void
  preview: (value?: Output) => void
  mark: MathDiagramMark
  labels?: boolean
}
type Props = ConstructionProps & {
  selected: string[]
  source: Source
  output: Output
  side: 'top' | 'bottom' | 'left' | 'right'
  offset: number
  align: 'start' | 'end' | 'center'
  compact: boolean
  startLink?: () => void
  startRules?: () => void
  linking: boolean
  open: boolean
  expand: (value: boolean) => void
}

export function PointConstruction(props: Props) {
  const { open, expand, side, compact, selected } = props
  const name = tr('점 {0}개로 작도', selected.length)
  const caption = tr('점 {0}개 좌표 연결', selected.length)
  return (
    <Popover.Root open={open} onOpenChange={expand}>
      <Popover.Trigger asChild>
        <button
          type="button"
          data-slot="point-construct"
          className={compact ? 'mc-position-button' : 'mc-motion'}
          aria-label={name}
          data-ui-hint=""
        >
          <DraftingCompass aria-hidden />
          {!compact && (
            <>
              <span>{name}</span>
              <ChevronDown aria-hidden />
            </>
          )}
        </button>
      </Popover.Trigger>
      {props.startLink && (
        <button
          type="button"
          data-ui-hint=""
          aria-label={caption}
          className="mc-position-button mc-link-points"
          aria-haspopup="dialog"
          aria-expanded={open && props.linking}
          data-slot="point-link"
          onClick={props.startLink}
        >
          <Link2 aria-hidden />
        </button>
      )}
      <Popover.Portal>
        <Popover.Content
          className="mc-position-panel mc-construct-panel"
          aria-label={props.linking ? caption : name}
          side={side}
          sideOffset={props.offset}
          collisionPadding={10}
          align={props.align}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            expand(false)
          }}
        >
          {props.linking ? (
            <CoordinateLinker key={selected.join('/')} {...props} close={() => expand(false)} />
          ) : (
            <ConstructionForm key={selected.join('/')} {...props} />
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function ConstructionForm({
  selected,
  source,
  mark,
  output,
  labels,
  apply,
  preview,
  expand,
  startLink,
  startRules,
}: Props) {
  const [ids, reorder] = useState(selected)
  const options = pointTools(ids.length)
  const [tool, choose] = useState<Tool>(options[0])
  const [m, setM] = useState('2'),
    [n, setN] = useState('1')
  const [angle, rotate] = useState('60')
  const [label, names] = useState(labels ?? true)
  const [dots, toggle] = useState<boolean>()
  const marker = dots ?? tool !== 'foot'
  const ratio = tool === 'division' || tool === 'externalDivision'
  const addPoint = ratio || ['midpoint', 'centroid', 'foot', 'orthocenter', 'reflect', 'rotate'].includes(tool)
  const { edit, problem } = useMemo(() => {
    try {
      return { edit: buildWithPoints(mark.dsl, source, output, ids, tool, { m, n, angle, label, marker }) }
    } catch (e) {
      return { problem: (e as Error).message }
    }
  }, [mark.dsl, source, output, ids, tool, m, n, angle, label, marker])
  const {
    same,
    next,
    pending,
    error: failed,
    clipped,
  } = useMathProposal(
    mark,
    edit,
    preview,
    tr('이 점들로 작도할 수 없습니다. 순서나 값을 확인하세요.'),
    addPoint && label,
  )
  const error = problem || failed
  const close = () => expand(false)
  return (
    <form
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault()
        if (!next) return
        close()
        apply(next)
      }}
    >
      <PointPanelHeader>
        <strong>{tr('선택한 점으로 작도')}</strong>
        {startRules && (
          <button
            type="button"
            className="mc-rel-switch"
            aria-label={tr('작도 조건')}
            data-ui-hint=""
            onClick={startRules}
          >
            <RelationIcon />
          </button>
        )}
        {startLink && (
          <button type="button" className="mc-link-switch" onClick={startLink}>
            <Link2 aria-hidden />
            {tr('좌표 연결')}
          </button>
        )}
        <button type="button" data-ui-hint="" aria-description={tr('닫기 (Esc)')} aria-label={tr('작도 취소')} onClick={close}>
          <X />
        </button>
      </PointPanelHeader>
      <div className="mc-point-order">
        <div aria-label={tr('점 순서')}>
          {ids.map((id, i) => (
            <button
              type="button"
              key={id}
              data-ui-hint=""
              aria-label={tr('{0}부터 시작', id)}
              onClick={() => reorder([...ids.slice(i), ...ids.slice(0, i)])}
            >
              <small>{i + 1}</small>
              {id}
            </button>
          ))}
        </div>
        <button
          type="button"
          data-ui-hint=""
          aria-label={tr('순서 뒤집기')}
          onClick={() => reorder([...ids].reverse())}
        >
          <ArrowRightLeft />
        </button>
      </div>
      <div role="group" aria-label={tr('작도 선택')} className="mc-construct-tools">
        {options.map((t) => (
          <button type="button" key={t} aria-pressed={tool === t} onClick={() => choose(t)}>
            <Glyph tool={t} />
            {tools[t]}
          </button>
        ))}
      </div>
      <div className="mc-construct-roles">{rolesOf(tool, ids)}</div>
      {ratio && (
        <div className="mc-position-pair">
          <label>
            m
            <input
              aria-label={tr('비율 m')}
              value={m}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setM(e.currentTarget.value)}
              maxLength={128}
            />
          </label>
          <span>∶</span>
          <label>
            n
            <input
              aria-label={tr('비율 n')}
              value={n}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setN(e.currentTarget.value)}
              maxLength={128}
            />
          </label>
        </div>
      )}
      {tool === 'rotate' && (
        <label className="mc-rotation-entry">
          {tr('회전각')}
          <input
            aria-label={tr('회전각')}
            value={angle}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => rotate(e.currentTarget.value)}
            maxLength={128}
          />
          °
        </label>
      )}
      <div className="mc-position-info" role="status" data-alert={!!error || undefined}>
        {error ??
          (pending
            ? tr('작도 확인 중…')
            : same
              ? tr('이미 있는 작도 · {0}', edit?.ids.join(' · '))
              : tr('미리보기 · {0}', tools[tool]))}
      </div>
      <footer>
        {addPoint && !same && (
          <div className="mc-construction-display">
            <button
              className="mc-name-option"
              type="button"
              aria-label={tr('점 표시')}
              aria-pressed={marker}
              onClick={() => toggle(!marker)}
            >
              <span>{marker && <Check />}</span>{tr('점')}
            </button>
            <button
              className="mc-name-option"
              type="button"
              aria-label={tr('점 이름')}
              aria-pressed={label}
              onClick={() => names(!label)}
            >
              <span>{label && <Check />}</span>{tr('이름')}
            </button>
          </div>
        )}
        <button type="button" onClick={close}>
          {tr('취소')}
        </button>
        <button type="submit" className="mc-position-apply" disabled={!next}>
          {same ? tr('기존 요소 선택') : clipped ? tr('여백 확인') : tr('만들기')}
        </button>
      </footer>
    </form>
  )
}
