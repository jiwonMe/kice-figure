import { t as tr } from '../../src/i18n/index'
import { useState, useEffect, useRef, type PointerEvent, type MouseEvent } from 'react'
import { Copy, Lock, LockOpen, Ruler, Trash2, MoveHorizontal, MoveVertical, Settings2, EyeOff } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuLabel,
} from '../components/ui/dropdown-menu'
import {
  editRuler,
  rulerTicks,
  rulerPosition,
  type GuideAxis,
  type RulerGuide,
  type RulerState,
} from '../../src/drawing/ruler-guides'
import type { LayerBounds, LayerBox } from '../../src/workspace/layer-geometry'
import { numericExpression } from '../../src/workspace/numeric-expression'
import './rulers.css'

const rim = 20
const titles = { x: tr('세로 안내선'), y: tr('가로 안내선') }
const pos = (line: RulerGuide) => line.axis.toUpperCase() + ' ' + line.at
type Site = { x: number; y: number; i: number }
type Drag = {
  axis: GuideAxis
  i: number
  source: number
  start: number
  at: number
  pointer: number
  copy: boolean
  remove: boolean
  moved: boolean
}
type Props = {
  state: RulerState
  change: (q: RulerState) => void
  z: number
  art: LayerBox
  bounds: LayerBounds
  w: number
  h: number
  origin: { x: number; y: number }
  active: boolean
}
function RulerStrip({
  axis,
  origin,
  span,
  z,
  lines,
}: {
  axis: GuideAxis
  origin: number
  span: number
  z: number
  lines: RulerGuide[]
}) {
  const x = axis === 'x'
  const ticks = rulerTicks(origin, span, z).map((t) => (x ? t : { ...t, screen: -t.screen }))
  return (
    <svg width={x ? span : rim} height={x ? rim : span} aria-hidden>
      <g transform={x ? undefined : 'rotate(-90)'}>
        <path
          d={ticks.map((t) => 'M' + t.screen + ' ' + (t.major ? 13 : t.half ? 12 : 16) + 'V20').join('')}
          stroke="currentColor"
          strokeWidth={1}
        />
        {ticks
          .filter((t) => t.major)
          .map((t) => (
            <text key={t.at} x={t.screen + 2} y={10.75} fill={t.at === 0 ? '#fff' : '#b9b9b9'}>
              {t.at}
            </text>
          ))}
        {lines
          .filter((g) => g.axis === axis)
          .map((line, i) => {
            const p = (origin + line.at * z) * (x ? 1 : -1)
            return (
              <path key={i} transform={'translate(' + p + ' 0)'} d="M-4 20l4-5 4 5z" fill="var(--manual-guide)" />
            )
          })}
      </g>
    </svg>
  )
}

export function Rulers({ state, change, z, w, h, origin, art, bounds, active }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag>()
  const [site, menu] = useState<Site>()
  const [edit, editing] = useState<number>()
  const [value, text] = useState('')
  const { lines, locked } = state
  const save = (i: number, line?: RulerGuide) => change({ ...state, lines: editRuler(lines, i, line) })
  const screen = (axis: GuideAxis, v: number) => origin[axis] + z * v
  const axisPoint = (e: PointerEvent, axis: GuideAxis) => {
    const rect = root.current!.getBoundingClientRect()
    return axis === 'x' ? e.clientX - rect.left : e.clientY - rect.top
  }
  const begin = (e: PointerEvent, axis: GuideAxis, index = -1) => {
    if (!e.isPrimary || e.button !== 0 || locked) return
    e.preventDefault()
    e.stopPropagation()
    if (index >= 0) (e.currentTarget as HTMLElement).focus({ preventScroll: true })
    editing(undefined)
    const start = axisPoint(e, axis)
    const initial = index < 0 ? (start - origin[axis]) / z : lines[index].at
    // The ruler is never replaced by the temporary guide being dragged.
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({
      axis,
      i: index,
      source: initial,
      start,
      at: initial,
      pointer: e.pointerId,
      copy: e.altKey && index >= 0,
      moved: false,
      remove: false,
    })
  }
  const move = (e: PointerEvent, end = false) => {
    if (!drag || e.pointerId !== drag.pointer) return
    const { axis, start, source, i, copy } = drag
    const p = axisPoint(e, axis)
    const remove = p <= rim || p > (axis === 'x' ? w : h)
    const moved = drag.moved || Math.abs(p - start) > 2
    const at = rulerPosition(axis, source + (p - start) / z, z, art, bounds, e.shiftKey, e.ctrlKey || e.metaKey)
    if (!end) {
      setDrag({ ...drag, moved, at, remove })
      return
    }
    setDrag(undefined)
    if (!moved) return
    if (remove) {
      if (!copy && i >= 0) save(i)
      return
    }
    save(copy ? -1 : i, { axis, at })
  }
  useEffect(() => {
    if (!drag) return
    const cancel = () => setDrag(undefined)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        cancel()
      }
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', cancel)
    }
  }, [!!drag])
  const context = (e: MouseEvent, i = -1) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.ctrlKey && e.button === 0 && e.type === 'contextmenu') return
    menu({ x: e.clientX, y: e.clientY, i })
  }
  const field = (i: number) => {
    if (locked || !lines[i]) return
    text(String(lines[i].at))
    editing(i)
  }
  const startEdit = (axis: GuideAxis) => {
    const n = axis === 'x' ? art.w : art.h
    let at = n / 2
    while (lines.some((g) => g.axis === axis && g.at === at)) at += 10
    save(-1, { axis, at })
    text(String(at))
    editing(lines.length)
  }
  const command = (axis: GuideAxis, i: number) => {
    const g = lines[i]
    if (locked || !g) return
    save(-1, { axis, at: g.at + 20 })
  }
  const current = site && lines[site.i]
  const chosen = edit == null ? undefined : lines[edit]
  const r = chosen ? screen(chosen.axis, chosen.at) : 0
  const draft = numericExpression(value)
  const preview = drag?.moved && !drag.remove ? { axis: drag.axis, at: drag.at } : undefined
  const listed = preview
    ? drag!.copy || drag!.i < 0
      ? [...lines, preview]
      : lines.map((l, i) => (i === drag!.i ? preview : l))
    : lines
  return (
    <div
      ref={root}
      className="studio-rulers"
      data-locked={locked || undefined}
      onContextMenu={(e) => context(e)}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => {
        e.stopPropagation()
        move(e)
      }}
      onPointerUp={(e) => {
        e.stopPropagation()
        move(e, true)
      }}
      onPointerCancel={() => setDrag(undefined)}
      onLostPointerCapture={() => setDrag(undefined)}
    >
      {lines.map((line, i) => {
        const p = screen(line.axis, line.at)
        const label = titles[line.axis] + ' ' + pos(line)
        const disabled = locked || !active
        return (
          <button
            key={i}
            data-guide-axis={line.axis}
            data-guide-value={line.at}
            type="button"
            className="manual-guide"
            aria-label={label}
            tabIndex={disabled ? -1 : 0}
            data-ui-hint="" aria-description={tr('{0} · 더블클릭으로 위치 입력 · Alt 드래그로 복제 · 우클릭으로 관리', label)}
            data-pass={disabled || undefined}
            style={{
              [line.axis === 'x' ? 'left' : 'top']: p,
              visibility: drag?.moved && drag.i === i && !drag.copy ? 'hidden' : undefined,
            }}
            onPointerDown={(e) => begin(e, line.axis, i)}
            onContextMenu={(e) => context(e, i)}
            onDoubleClick={() => field(i)}
            onKeyDown={(e) => {
              if (disabled) return
              const d = e.shiftKey ? 10 : e.ctrlKey || e.metaKey ? 0.1 : 1
              const x = line.axis === 'x'
              if (e.key === 'Backspace' || e.key === 'Delete') save(i)
              else if (e.key === 'Enter') field(i)
              else if (e.key === 'Escape') e.currentTarget.blur()
              else if (e.key === (x ? 'ArrowLeft' : 'ArrowUp')) save(i, { ...line, at: line.at - d })
              else if (e.key === (x ? 'ArrowRight' : 'ArrowDown')) save(i, { ...line, at: line.at + d })
              else return
              e.preventDefault()
              e.stopPropagation()
            }}
          >
            <span>{pos(line)}</span>
          </button>
        )
      })}
      {(['x', 'y'] as const).map((axis) => {
        const x = axis === 'x'
        const title = x ? tr('위쪽 눈금자') : tr('왼쪽 눈금자')
        return (
          <button
            type="button"
            key={axis}
            className="ruler-strip"
            data-axis={axis}
            aria-label={title}
            data-ui-hint="" aria-description={
              locked
                ? tr('안내선 잠김 · 우클릭으로 해제')
                : tr('{0} 안내선 만들기 · Shift 10단위 · Ctrl/⌘ 자유 배치', (x ? tr('아래로 끌어 가로') : tr('오른쪽으로 끌어 세로')))
            }
            onPointerDown={(e) => begin(e, x ? 'y' : 'x')}
            onClick={(e) => {
              if (!locked && e.detail === 0) startEdit(x ? 'y' : 'x')
            }}
          >
            <RulerStrip axis={axis} origin={origin[axis]} span={x ? w : h} z={z} lines={listed} />
          </button>
        )
      })}
      <button
        type="button"
        className="ruler-corner"
        aria-label={tr('눈금자와 안내선 설정')}
        data-ui-hint=""
        onClick={(e) => context(e)}
      >
        {locked ? <Lock /> : <Ruler />}
      </button>
      {drag?.moved && (
        <div
          className="manual-guide ruler-preview"
          data-remove={drag.remove || undefined}
          data-guide-axis={drag.axis}
          style={{ [drag.axis === 'x' ? 'left' : 'top']: screen(drag.axis, drag.at) }}
        >
          <span>{drag.remove ? tr('놓아서 삭제') : (drag.copy ? tr('복제 · ') : '') + pos(drag)}</span>
        </div>
      )}
      {edit != null && chosen && (
        <form
          className="ruler-entry"
          style={{
            left: Math.max(24, Math.min(w - 118, chosen.axis === 'x' ? r + 8 : rim + 5)),
            top: Math.max(24, Math.min(h - 35, chosen.axis === 'x' ? rim + 5 : r + 8)),
          }}
          onSubmit={(e) => {
            e.preventDefault()
            if (draft === undefined) return
            save(edit, { axis: chosen.axis, at: draft })
            editing(undefined)
          }}
        >
          <b>{chosen.axis.toUpperCase()}</b>
          <input
            autoFocus
            inputMode="decimal"
            value={value}
            aria-invalid={draft === undefined}
            aria-label={tr('{0} 위치', titles[chosen.axis])}
            onChange={(e) => text(e.target.value)}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                e.preventDefault()
                editing(undefined)
              }
            }}
            onBlur={() => editing(undefined)}
          />
        </form>
      )}
      {site && (
        <DropdownMenu
          open
          modal={false}
          onOpenChange={(v) => {
            if (!v) menu(undefined)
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
            className="selection-menu"
            align="start"
            collisionPadding={10}
            aria-label={tr('안내선 메뉴')}
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            <DropdownMenuLabel>
              {current ? titles[current.axis] + ' · ' + pos(current) : tr('눈금자와 안내선')}
            </DropdownMenuLabel>
            {current && !locked && (
              <>
                <DropdownMenuItem onSelect={() => field(site.i)}>
                  <Settings2 />
                  {tr('위치 입력')}<DropdownMenuShortcut>↵</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => command(current.axis, site.i)}>
                  <Copy />
                  {tr('안내선 복제')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => save(site.i)}>
                  <Trash2 />
                  {tr('안내선 삭제')}<DropdownMenuShortcut>⌫</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            {!locked && (
              <>
                <DropdownMenuItem onSelect={() => startEdit('x')}>
                  <MoveHorizontal />
                  {tr('세로 안내선 추가')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => startEdit('y')}>
                  <MoveVertical />
                  {tr('가로 안내선 추가')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onSelect={() => change({ ...state, locked: !locked })}>
              {locked ? <LockOpen /> : <Lock />}
              {locked ? tr('안내선 잠금 해제') : tr('안내선 잠금')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => change({ ...state, visible: false })}>
              <EyeOff />
              {tr('눈금자와 안내선 숨기기')}<DropdownMenuShortcut>⇧U</DropdownMenuShortcut>
            </DropdownMenuItem>
            {!locked && !!lines.length && (
              <DropdownMenuItem onSelect={() => change({ ...state, lines: [] })}>
                <Trash2 />
                {tr('안내선 모두 삭제')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
