import { useMemo } from 'react'
import { Check, ChevronDown, Link2, LockKeyhole, PanelRight, TextCursorInput, Variable } from 'lucide-react'
import type { Constant } from '../../src/math/motion/constants'
import type { Motion } from '../../src/math/motion/inputs'
import type { MathInspection, Vec } from '../../src/math/types'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuContent,
  DropdownMenuSeparator,
} from '../components/ui/dropdown-menu'
import { choice } from './PointTrace'
import './point-motion.css'

// Sample the actual curves once per selection. Keep the floating control
// clear of the drawing even when there is no label near an inclined edge.
function pathSamples(ins: MathInspection, z: number) {
  const points = []
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  for (const d of Object.values(ins.paths)) {
    if (!d || points.length > 960) continue
    path.setAttribute('d', d)
    const length = path.getTotalLength()
    const count = Math.min(60, Math.ceil((length * z) / 12))
    for (let i = 0; i < count; i++) {
      const p = path.getPointAtLength(((i + 0.5) * length) / count)
      points.push({ x: p.x * z - 6, y: p.y * z - 6, w: 12, h: 12 })
    }
  }
  return points
}

// Score the surrounding spaces in screen pixels, independent of print scale.
function location(p: Vec, ins: MathInspection, z: number, width: number, height: number, span: number) {
  const x = p.x * z,
    y = p.y * z,
    h = 26
  const busy = [
    ...Object.values(ins.points).map((q) => ({ x: q.x * z - 13, y: q.y * z - 13, w: 26, h: 26 })),
    ...Object.values(ins.labels).map((q) => ({
      x: q.x * z - 7,
      y: q.y * z - 7,
      w: q.width * z + 14,
      h: q.height * z + 14,
    })),
    ...pathSamples(ins, z),
  ]
  const candidates = [
    [0, 41],
    [0, -41],
    [1, 34],
    [-1, 34],
    [1, -34],
    [-1, -34],
    [1, 0],
    [-1, 0],
    [0, 66],
    [0, -66],
    [1, 66],
    [-1, 66],
    [1, -66],
    [-1, -66],
  ]
  return candidates
    .map(([dx, dy], index) => {
      const left = x + dx * (span / 2 + (dy ? 15 : 44)) - span / 2,
        top = y + dy - h / 2
      const border = Math.max(0, 5 - left, left + span + 5 - width, 5 - top, top + h + 5 - height)
      const score = busy.reduce(
        (n, q) =>
          n +
          Math.max(0, Math.min(left + span, q.x + q.w) - Math.max(left, q.x)) *
            Math.max(0, Math.min(top + h, q.y + q.h) - Math.max(top, q.y)),
        0,
      )
      return { left, top, cost: score + border * 25 + index * 3 }
    })
    .sort((a, b) => a.cost - b.cost)[0]
}
type Props = {
  m: Motion
  drive?: string
  ins: MathInspection
  z: number
  width: number
  height: number
  open: boolean
  expand: (on: boolean) => void
  choose: (name: string) => void
  connect: (item: Constant) => void
  edit: () => void
  rename: () => void
  direct: boolean
}
export function MotionPicker({
  m,
  drive,
  ins,
  z,
  width,
  height,
  open,
  expand,
  choose,
  connect,
  edit,
  rename,
  direct,
}: Props) {
  const current = choice(m, drive)
  const p = ins.points[m.id]
  const constants = m.constants ?? []
  const value = current?.caption ?? current?.name ?? (constants.length ? '상수 연결' : '위치 고정')
  const compact =
    current && value.length > 11 && current.inputs.length > 1
      ? new Set(current.inputs.map((q) => (q.owner === '@' ? q.field : q.owner))).size + '개 값'
      : value
  const span = current ? Math.min(195, Math.max(96, 84 + compact.length * 10)) : 106
  const placement = useMemo(
    () => (p && !m.local ? location(p, ins, z, width, height, span) : undefined),
    [p, ins, z, width, height, span, m.local],
  )
  if (!p || !placement) return null
  const { left, top } = placement
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={expand}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="mc-motion"
          data-slot="point-motion"
          style={{ left, top, width: span }}
          aria-label={m.id + ' 이동 기준 · ' + value}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => {
            e.preventDefault()
            e.stopPropagation()
            expand(true)
          }}
          title={
            current
              ? m.id + ' 이동 · ' + value + ' 연동'
              : constants.length
                ? '함수식의 숫자를 골라 끌어서 조절합니다'
                : '작도 관계로 위치가 정해진 점입니다'
          }
        >
          {current ? (
            <Link2 aria-hidden />
          ) : constants.length ? (
            <Variable aria-hidden />
          ) : (
            <LockKeyhole aria-hidden />
          )}
          <span>{compact}</span>
          {current && '연동'}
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
        <DropdownMenuLabel>{m.id} 이동 기준</DropdownMenuLabel>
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
        {m.drives.map((g) => (
          <DropdownMenuItem key={g.name} onSelect={() => choose(g.name)}>
            <Check aria-hidden style={{ visibility: g.name === current?.name ? 'visible' : 'hidden' }} />
            <span>
              {g.caption ?? g.name}
              {m.drives.length > 1
                ? g.inputs.some(
                    (q) => q.owner !== g.inputs[0].owner || (q.owner === '@' && q.field !== g.inputs[0].field),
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
  )
}
