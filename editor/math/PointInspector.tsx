import { useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Link2, LocateFixed, LockKeyhole, Settings2 } from 'lucide-react'
import { kindTitle } from '../../src/math/edit'
import { coordinates } from '../../src/math/coordinates'
import type { ControlValue } from '../../src/math/motion/control-values'
import { keyOf, type Motion, type Drive } from '../../src/math/motion/inputs'
import type { Source, Declaration } from '../../src/math/source'
import type { MathDiagramMark } from '../../src/math/types'
import { Direction } from './DriveOptions'
import { PointScrub } from './PointScrub'
import type { Output } from './math-runtime'
import { usePointView } from './PointView'
import type { InputMode } from './PointCoordinates'
import './point-inspector.css'

export function PointSlot({ ids }: { ids: string[] }) {
  const { bindInspector } = usePointView()
  return ids.length === 1 ? <div data-point-slot={ids[0]} ref={bindInspector} /> : null
}
export function useActiveVariables(ids: string[]) {
  const { active } = usePointView()
  return ids.length === 1 && ids[0] === active?.id ? active?.variables : undefined
}

type Props = {
  motion: Motion
  row: Declaration
  source: Source
  mark: MathDiagramMark
  output: Output
  proposal?: Output
  current?: Drive
  value: string
  direct: boolean
  canPosition: boolean
  values: ControlValue[]
  canSetDrag: boolean
  changeHolds?: () => void
  menu: () => void
  position: (mode: InputMode, index?: number) => void
  preview: (draft?: Output) => void
  apply: (dsl: string) => void
  highlight: (id?: string) => void
}

const display = (n: number) => String(+n.toFixed(4))

/** Keep a single owner for the selected point. The inspector uses the
 * canvas's current drive, validated preview and history transaction. */
export function PointInspector({
  motion: m,
  row,
  source,
  output,
  proposal,
  mark,
  current,
  value,
  direct,
  canPosition,
  values,
  canSetDrag,
  changeHolds,
  menu,
  position,
  preview,
  apply,
  highlight,
}: Props) {
  const { id } = m
  const { inspector, exposeInputs } = usePointView()
  const vars =
    current?.inputs
      .filter((q) => q.owner === '@')
      .map((q) => q.field)
      .join(',') ?? ''
  useLayoutEffect(() => {
    exposeInputs({ id, variables: vars ? vars.split(',') : [] })
    return () => exposeInputs()
  }, [id, vars, exposeInputs])
  if (
    !inspector ||
    inspector.dataset.pointSlot !== id ||
    (m.local === 'free' && !current?.saved && !current?.held)
  )
    return null
  const scene = proposal ?? output
  const { points, frame } = scene.inspection
  const xy = frame && points[id] && coordinates(frame, scene.scene).world(points[id])
  const derived = !m.local || current?.support || current?.custom
  const fields = derived && (!direct || values.some((q) => q.input.owner !== '@')) ? values : []
  const canSwitch = !!current || m.constants?.length
  if (!canSwitch && m.branches) return null
  const coordinatesText = xy ? '(' + display(xy.x) + ', ' + display(xy.y) + ')' : undefined
  const label = id + ' · ' + kindTitle(row)
  const caption =
    !derived ||
    !current ||
    current.held ||
    current.inactive ||
    current.custom ||
    vars ||
    current.inputs[0]?.relation
      ? value
      : value +
        (new Set(current.inputs.map((q) => q.owner)).size > 1 || current.inputs[0]?.peer ? ' 함께 이동' : ' 이동')
  const help = id + ' 이동 기준 선택 · ' + caption
  return createPortal(
    <div
      className="mc-drive-panel"
      role="group"
      aria-label={id + '의 이동과 연결값'}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.stopPropagation()
        e.preventDefault()
        menu()
      }}
    >
      <div className="mc-drive-caption">
        <strong data-ui-hint={label}>{direct ? label : '작도 좌표'}</strong>
        {coordinatesText &&
          (canPosition ? (
            <button
              type="button"
              data-ui-hint="" aria-description={id + '의 좌표로 이동 · ' + coordinatesText}
              data-property-name={id + '의 좌표 입력'}
              data-property-value={coordinatesText}
              aria-label={id + '의 좌표 입력'}
              onClick={() => position('coordinates')}
            >
              <LocateFixed aria-hidden />
              {coordinatesText}
            </button>
          ) : (
            <span>{coordinatesText}</span>
          ))}
      </div>
      <div className="mc-drive-head">
        <button
          type="button"
          className="mc-drive-choice"
          data-property-name={id + ' 이동 기준'}
          data-property-value={caption}
          data-property-kind="choice"
          aria-label={help}
          data-ui-hint="" aria-description={help + ' · 도판에서 선택'}
          onClick={menu}
        >
          {current?.inactive || !canSwitch ? (
            <LockKeyhole aria-hidden />
          ) : current?.axis !== undefined ? (
            <Direction drive={current} />
          ) : (
            <Link2 aria-hidden />
          )}
          <span>{caption}</span>
          <ChevronDown aria-hidden />
        </button>
        {canSetDrag && (
          <button
            type="button"
            className="mc-drive-setup"
            data-property-name={id + '의 드래그 설정'}
            aria-label={id + '의 드래그 설정 열기'}
            data-ui-hint="" aria-description="드래그할 때 바꿀 값 선택"
            onClick={() => position('drag')}
          >
            <Settings2 aria-hidden />
          </button>
        )}
      </div>
      {current?.held && changeHolds && (
        <button
          type="button"
          className="mc-held-summary"
          onClick={changeHolds}
          data-ui-hint="" aria-description={current.held.join(', ') + ' 위치 유지 · 고정할 점 변경'}
        >
          <LockKeyhole />
          {current.inactive
            ? '이 조합에서는 이동 불가'
            : current.axis
              ? '한 방향으로 이동'
              : current.axis === null
                ? '두 방향으로 이동'
                : '이동 방향 확인 중'}
          <Settings2 />
        </button>
      )}
      {fields.length > 0 && (
        <PointScrub
          key={fields.map((q) => keyOf(q.input)).join(',')}
          inspector={{ highlight }}
          id={id}
          fields={fields}
          source={source}
          mark={mark}
          preview={preview}
          proposal={proposal}
          apply={apply}
          edit={(i) => position('values', i)}
        />
      )}
    </div>,
    inspector,
  )
}
