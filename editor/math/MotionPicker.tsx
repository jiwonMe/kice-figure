import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  Link2,
  Layers2,
  EyeOff,
  LockKeyhole,
  PanelRight,
  TextCursorInput,
  Variable,
  Move,
  RotateCw,
  LocateFixed,
} from 'lucide-react'
import type { Constant } from '../../src/math/motion/constants'
import { kindTitle } from '../../src/math/edit'
import { pointStack } from '../../src/math/motion/stack'
import { choice, type Motion } from '../../src/math/motion/inputs'
import { external } from '../../src/math/motion/local'
import { readSource, type Declaration, type Source } from '../../src/math/source'
import type { MathDiagramMark } from '../../src/math/types'
import { motionPosition } from './motion-position'
import { PointCoordinates } from './PointCoordinates'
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

function dimension(m: Motion, q: Declaration) {
  const f = q.fields
  const number = (n: number) => String(+n.toFixed(3))
  switch (m.local) {
    case 'free':
      return ['자유점', q.id]
    case 'turn':
      return ['회전각', number(q.kind === 'ArcEnd' ? (+f.angle * 180) / Math.PI : +f.angle) + '°']
    case 'division':
      return [external(q) ? '외분비' : '내분비', number(+f.m) + ' ∶ ' + number(+f.n)]
    case 'path':
      return ['경로 위치', 't = ' + number(+f.t)]
    case 'dilate':
      return ['배율', number(+f.factor) + '×']
    case 'offset':
      return ['거리', number(+f.offset)]
    case 'space':
      return ['공간 좌표', 'X · Z']
  }
}

type Props = {
  m: Motion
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
  pick: (id: string, multi?: boolean) => void
  choose: (name: string) => void
  connect: (item: Constant) => void
  edit: () => void
  rename: () => void
  direct: boolean
}
export function MotionPicker({
  m,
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
  pick,
  connect,
  edit,
  rename,
  direct,
}: Props) {
  const [positioning, position] = useState(false)
  const ins = output.inspection
  const current = choice(m, drive)
  const canPosition = !!(current && ins.frame && row.kind !== 'Point3D')
  const placing = canPosition && positioning
  const directValue = current && dimension(m, row)
  const local = current && !current.support && directValue
  const p = ins.points[m.id]
  const stack = useMemo(() => (p ? pointStack(ins.points, p, z) : []), [ins, p, z])
  const stacked = stack.length > 1
  const constants = m.constants ?? []
  const value = local
    ? local.join(' ')
    : (current?.caption ?? current?.name ?? (constants.length ? '상수 연결' : '위치 고정'))
  const compact =
    current && !local && value.length > 11 && current.inputs.length > 1
      ? new Set(current.inputs.map((q) => (q.owner === '@' ? q.field : q.owner))).size + '개 값'
      : value
  // Keep the trigger anchored to the original point while typing. The
  // displayed angle, ratio or t must follow the proposed construction.
  const readout = useMemo(() => {
    if (!proposal || !local) return
    const q = readSource(proposal.dsl).byId.get(m.id)
    return q && dimension(m, q)?.join(' ')
  }, [proposal, !!local, m])
  const nameWidth = (current ? Math.min(195, Math.max(96, 84 + compact.length * 10)) : 106) + (stacked ? 25 : 0)
  const span = nameWidth + (canPosition ? 28 : 0)
  const placement = useMemo(
    () => (p ? motionPosition(p, source, output, z, span) : undefined),
    [p, source, output, z, span],
  )
  if (!p || !placement) return null
  const { left, top } = placement
  return (
    <div
      className="mc-motion-bar"
      style={{ left, top, width: span }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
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
            title={
              stacked
                ? '겹친 점 선택 · Alt 클릭으로 전환'
                : local
                  ? '이동 기준 선택 · ' + value
                  : current
                    ? m.id + ' 이동 · ' + value + ' 연동'
                    : constants.length
                      ? '함수식의 숫자를 골라 끌어서 조절합니다'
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
              <Link2 aria-hidden />
            ) : constants.length ? (
              <Variable aria-hidden />
            ) : (
              <LockKeyhole aria-hidden />
            )}
            <span>
              {stacked && m.local !== 'free' && m.id + ' · '}
              {readout ?? compact}
            </span>
            {!local && current && '연동'}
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
          {!current && (
            <div className="mc-constant-hint">
              {constants.length
                ? '상수를 선택하면 점을 끌어 그 값을 조절할 수 있어요.'
                : '연결된 식과 작도 조건에 따라 위치가 정해져요.'}
            </div>
          )}
          {constants.map((item) => (
            <DropdownMenuItem
              key={item.variable}
              className="mc-constant"
              aria-label={item.curve + '의 ' + item.text + ' 연결'}
              onSelect={() => connect(item)}
            >
              <Variable aria-hidden />
              <span>{item.curve}</span>
              <code>
                {item.start > 12 && '…'}
                {item.expr.slice(Math.max(0, item.start - 12), item.start)}
                <b>{item.text}</b>
                {item.expr.slice(item.start + item.text.length, item.start + item.text.length + 12)}
                {item.expr.length > item.start + item.text.length + 12 && '…'}
              </code>
            </DropdownMenuItem>
          ))}
          {directValue &&
            m.local !== 'free' &&
            m.drives
              .filter((g) => !g.support)
              .map((g) => (
                <DropdownMenuItem key={g.name} onSelect={() => choose(g.name)}>
                  <Check aria-hidden style={{ visibility: g.name === current?.name ? 'visible' : 'hidden' }} />
                  <span>{directValue[0]} 조절</span>
                  <small className="mc-variable" aria-hidden>
                    {directValue[1]}
                  </small>
                </DropdownMenuItem>
              ))}
          {directValue && m.drives.some((d) => d.support) && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{directValue.join(' ')} 유지</DropdownMenuLabel>
            </>
          )}
          {m.drives
            .filter((g) => !directValue || g.support)
            .map((g) => (
              <DropdownMenuItem key={g.name} onSelect={() => choose(g.name)}>
                <Check aria-hidden style={{ visibility: g.name === current?.name ? 'visible' : 'hidden' }} />
                <span>
                  {g.caption ?? g.name}
                  {g.inputs[0].peer
                    ? ' 평행이동'
                    : g.support
                      ? ins.points[g.inputs[0].owner]
                        ? ' 이동'
                        : ' 조절'
                      : m.drives.length > 1
                        ? g.inputs.some(
                            (q) =>
                              q.owner !== g.inputs[0].owner || (q.owner === '@' && q.field !== g.inputs[0].field),
                          )
                          ? ' 함께'
                          : '만'
                        : ''}
                </span>
                {g.inputs.length === 1 && g.inputs[0].owner === '@' && (
                  <small className="mc-variable" aria-hidden>
                    {+g.inputs[0].value.toPrecision(5)}
                  </small>
                )}
              </DropdownMenuItem>
            ))}
          <DropdownMenuSeparator />
          {canPosition && (
            <DropdownMenuItem onSelect={() => position(true)}>
              <LocateFixed />
              좌표로 이동
            </DropdownMenuItem>
          )}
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
      {canPosition && (
        <PointCoordinates
          id={m.id}
          row={row}
          mark={mark}
          output={output}
          drive={current}
          open={placing && !open}
          set={position}
          side={placement.side}
          align={placement.align}
          preview={preview}
          apply={apply}
        />
      )}
    </div>
  )
}
