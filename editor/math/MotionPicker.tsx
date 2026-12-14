import { Check, ChevronDown, Link2, PanelRight, TextCursorInput } from 'lucide-react'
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
  edit,
  rename,
  direct,
}: Props) {
  const current = choice(m, drive)
  const p = ins.points[m.id]
  if (!p || m.local || !current) return null
  const value = current.caption ?? current.name
  const span = Math.min(168, Math.max(95, 86 + value.length * 7))
  const { left, top } = location(p, ins, z, width, height, span)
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
          title={m.id + '를 끌면 ' + value + ' 값이 바뀝니다'}
        >
          <Link2 aria-hidden />
          <span>{value}</span> 연동 <ChevronDown aria-hidden />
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
        {m.drives.map((g) => (
          <DropdownMenuItem key={g.name} onSelect={() => choose(g.name)}>
            <Check aria-hidden style={{ visibility: g.name === current.name ? 'visible' : 'hidden' }} />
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
