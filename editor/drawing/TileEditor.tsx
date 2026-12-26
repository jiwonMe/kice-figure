import { t as tr } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  Undo2,
  Redo2,
  Trash2,
  MousePointer2,
  CopyPlus,
  RotateCw,
  Grid2X2,
  Check,
  FlipHorizontal2,
  FlipVertical2,
} from 'lucide-react'
import { ContextMenu } from 'radix-ui'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { Numeric } from '../properties/PropertyControls'
import {
  stampPath,
  stampKinds,
  wrapTile,
  minTileStep,
  symbolLimit,
  tileSeeds,
  type PatternStamp,
  type StampKind,
} from '../../src/drawing/pattern-tile'
import { inkPitch, inkLength, type InkPattern } from '../../src/drawing/pattern-motifs'
import './tile-editor.css'

type Props = { value: InkPattern; radius: number; save: (next: InkPattern) => void }
const names: Record<StampKind, string> = {
  dot: tr('점'),
  ring: tr('고리'),
  cross: tr('십자'),
  vee: tr('V자'),
  bar: tr('선분'),
  diamond: tr('마름모'),
  triangle: tr('삼각형'),
  square: tr('정사각형'),
}
const all = (s: PatternStamp[]) => s.map((_, i) => i)
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const normal = (a: number) => Math.round(((a + 540) % 360) - 180)
const rad = Math.PI / 180
type State = { symbols: PatternStamp[]; ids: number[]; pitch: number; spacing: number }
type Point = { x: number; y: number }
type Drag = {
  mode: 'move' | 'angle' | 'size' | 'area'
  initial: State
  start: Point
  latched: boolean
  origin: State
  handle?: Point
}
export function TileEditor(props: Props) {
  const [open, show] = useState(false)
  return (
    <>
      <div className="science-row">
        <button onClick={() => show(true)} aria-label={tr('반복 무늬 편집')}>
          <Grid2X2 />
          {tr('반복 무늬 편집 · {0}개', (props.value.symbols ?? tileSeeds).length)}
        </button>
      </div>
      {open && <TileDialog {...props} close={() => show(false)} />}
    </>
  )
}
function TileDialog({ value, radius, save, close }: Props & { close: () => void }) {
  const init: State = {
    symbols: value.symbols ?? tileSeeds,
    ids: [],
    pitch: inkPitch(value),
    spacing: value.spacing,
  }
  const [state, set] = useState(init)
  const { symbols, ids, pitch, spacing } = state
  const [tool, choose] = useState<StampKind>()
  const [box, frame] = useState<{ x: number; y: number; width: number; height: number }>()
  const [cursor, hover] = useState<Point>()
  const [snap, grid] = useState(false)
  const drag = useRef<Drag | null>(null)
  const surface = useRef<SVGSVGElement>(null)
  const focus = (e: Event) => {
    e.preventDefault()
    surface.current?.focus({ preventScroll: true })
  }
  const history = useRef<{ back: State[]; forward: State[]; merge?: string }>({ back: [], forward: [] }).current
  const current = { ...value, symbols, pitch, spacing }
  const minimum = minTileStep(current, radius)
  const scale = Math.min(224 / pitch, 203 / spacing)
  const w = pitch * scale,
    h = spacing * scale,
    l = (422 - w) / 2,
    t = (312 - h) / 2
  const id = useId().replace(/:/g, '')
  const size = (value.size ?? 1) * scale,
    length = inkLength(current) * scale
  const first = ids.length ? symbols[ids[0]] : undefined
  const canCopy = !!first && ids.length + symbols.length <= symbolLimit
  const safe = pitch >= minimum && spacing >= minimum
  const point = (q: PatternStamp) => ({ x: l + q.u * w, y: t + q.v * h })
  function change(next: State, key?: string, previous = state) {
    if (!key || key !== history.merge) {
      history.back.push(previous)
      if (history.back.length > 70) history.back.shift()
    }
    history.merge = key
    history.forward = []
    set(next)
  }
  function step(undo: boolean) {
    const src = undo ? history.back : history.forward
    const next = src.pop()
    if (!next) return
    ;(undo ? history.forward : history.back).push(state)
    history.merge = undefined
    set(next)
  }
  const select = (ids: number[]) => set({ ...state, ids })
  const mapped = (source: State, f: (q: PatternStamp) => PatternStamp) => ({
    ...source,
    symbols: source.symbols.map((q, i) => (source.ids.includes(i) ? f(q) : q)),
  })
  const edit = (f: (q: PatternStamp) => PatternStamp, key?: string) => change(mapped(state, f), key)
  function copied(offset: number) {
    const copy = ids.map((i) => ({
      ...symbols[i],
      u: wrapTile(symbols[i].u + offset),
      v: wrapTile(symbols[i].v + offset),
    }))
    return { ...state, symbols: [...symbols, ...copy], ids: ids.map((_, i) => i + symbols.length) }
  }
  function drop() {
    if (first) change({ ...state, symbols: symbols.filter((_, i) => !ids.includes(i)), ids: [] })
  }
  function duplicate() {
    if (canCopy) change(copied(0.08))
  }
  const mirror = (vertical: boolean) =>
    edit((q) => ({
      ...q,
      ...(vertical ? { v: wrapTile(1 - q.v) } : { u: wrapTile(1 - q.u) }),
      angle: normal((vertical ? 180 : 0) - (q.angle ?? 0)),
    }))
  const rotate = () => edit((q) => ({ ...q, angle: normal((q.angle ?? 0) - 90) }))

  function key(e: KeyboardEvent) {
    if (e.target instanceof Element && e.target.closest('input,select,[role=combobox]')) return
    const meta = e.ctrlKey || e.metaKey
    const s = e.shiftKey ? 0.1 : 0.01
    const k = e.key
    e.stopPropagation()
    if (meta && e.code === 'KeyZ') step(!e.shiftKey)
    else if (meta && e.code === 'KeyA') {
      choose(undefined)
      select(all(symbols))
    } else if (meta && e.code === 'KeyD') duplicate()
    else if (!meta && e.code === 'KeyV') choose(undefined)
    else if (k === 'Delete' || k === 'Backspace') drop()
    else if (first && k.startsWith('Arrow')) {
      const u = k === 'ArrowLeft' ? -s : k === 'ArrowRight' ? s : 0,
        v = k === 'ArrowUp' ? -s : k === 'ArrowDown' ? s : 0
      edit((q) => ({ ...q, u: wrapTile(q.u + u), v: wrapTile(q.v + v) }))
    } else if (meta && k === 'Enter') commit()
    else return
    e.preventDefault()
  }
  function commit() {
    if (!safe || !symbols.length) return
    save(current)
    close()
  }
  const pos = (e: PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
  }
  const attr = (e: PointerEvent<SVGSVGElement>) =>
    (e.target as SVGElement).closest<SVGElement>('[data-index]')?.dataset.index
  const quant = (n: number, precise: boolean) => wrapTile(snap !== precise ? Math.round(n * 8) / 8 : n)
  function down(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary) return
    const start = pos(e),
      a = attr(e),
      meta = e.ctrlKey || e.metaKey,
      mod = meta || e.shiftKey
    const action = (e.target as SVGElement).dataset.grip
    const i = a === undefined ? -1 : Number(a)
    if (e.button === 2) {
      choose(undefined)
      if (i >= 0 && !ids.includes(i)) select([i])
      return
    }
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.focus()
    const begin = (mode: Drag['mode'], origin: State, handle?: Point) => {
      drag.current = { mode, initial: state, start, origin, latched: false, handle }
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (action && first) {
      begin(action === 'size' ? 'size' : 'angle', state, point(first))
      return
    }
    if (tool && !meta) {
      if (symbols.length >= symbolLimit) return
      const u = quant((start.x - l) / w, false),
        v = quant((start.y - t) / h, false)
      const next = { ...state, symbols: [...symbols, { kind: tool, u, v }], ids: [symbols.length] }
      change(next)
      if (!e.shiftKey) choose(undefined)
      return
    }
    if (i >= 0) {
      if (mod && ids.includes(i)) {
        select(ids.filter((k) => k !== i))
        return
      }
      const next = mod ? [...ids, i] : ids.includes(i) ? ids : [i]
      let origin = { ...state, ids: next }
      if (e.altKey && symbols.length + next.length <= symbolLimit) {
        origin = {
          ...state,
          symbols: [...symbols, ...next.map((k) => ({ ...symbols[k] }))],
          ids: next.map((_, k) => symbols.length + k),
        }
      }
      set({ ...state, ids: next })
      begin('move', origin)
    } else {
      const origin = mod ? state : { ...state, ids: [] }
      set(origin)
      begin('area', origin)
    }
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const p = pos(e)
    if (tool) hover(p)
    const g = drag.current
    if (!g) return
    let dx = p.x - g.start.x,
      dy = p.y - g.start.y
    if (!g.latched && Math.hypot(dx, dy) < 1.5) return
    const mod = e.ctrlKey || e.metaKey
    if (g.mode === 'area') {
      const x = Math.min(g.start.x, p.x),
        y = Math.min(g.start.y, p.y),
        width = Math.abs(dx),
        height = Math.abs(dy)
      const inside = all(symbols).filter((k) => {
        const q = point(symbols[k])
        return q.x >= x && q.y >= y && q.x <= x + width && q.y <= y + height
      })
      frame({ x, y, width, height })
      select([...new Set([...g.origin.ids, ...inside])])
      return
    }
    let next = g.origin
    const mark = next.symbols[next.ids[0]]
    if (g.mode === 'move') {
      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0
        else dx = 0
      }
      const a = quant(mark.u + dx / w, mod) - mark.u,
        b = quant(mark.v + dy / h, mod) - mark.v
      next = mapped(next, (q) => ({ ...q, u: wrapTile(q.u + a), v: wrapTile(q.v + b) }))
    } else if (g.handle) {
      const x = p.x - g.handle.x,
        y = p.y - g.handle.y
      if (g.mode === 'size') {
        const base = mark.kind === 'dot' ? size : length / 2
        const ratio = clamp((Math.hypot(x, y) - 8) / base, 0.1, 8)
        next = mapped(next, (q) => ({
          ...q,
          scale: e.shiftKey ? Math.max(0.25, Math.round(4 * ratio) / 4) : +ratio.toFixed(2),
        }))
      } else {
        const a = Math.atan2(-y, x) / rad - 90
        next = mapped(next, (q) => ({ ...q, angle: normal(e.shiftKey ? Math.round(a / 15) * 15 : a) }))
      }
    }
    if (!g.latched) {
      change(next, undefined, g.initial)
      g.latched = true
    } else set(next)
  }
  function end(cancel = false) {
    const g = drag.current
    drag.current = null
    frame(undefined)
    if (cancel && g) {
      if (g.latched) history.back.pop()
      set(g.initial)
    }
  }
  function icon(kind: StampKind) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <path
          d={stampPath(kind, 12, 12, 2.9, 13)}
          fill={kind === 'dot' ? 'currentColor' : 'none'}
          stroke={kind === 'dot' ? 'none' : 'currentColor'}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  const selected = (i: number) => ids.includes(i)
  const gridLines = Array.from(
    { length: 7 },
    (_, i) =>
      'M' + (l + (w * (i + 1)) / 8) + ' ' + t + 'v' + h + 'M' + l + ' ' + (t + (h * (i + 1)) / 8) + 'h' + w,
  ).join('')
  const a = first ? point(first) : undefined
  const r = first ? Math.max(5, (first.kind === 'dot' ? size : length / 2) * (first.scale ?? 1)) : 0
  const ghosts = symbols.map((q, i) => {
    const { x, y } = point(q)
    const factor = q.scale ?? 1
    const d = stampPath(q.kind, x, y, size * factor, length * factor, q.angle)
    return (
      <path
        d={d}
        key={i}
        fill={q.kind === 'dot' ? 'currentColor' : 'none'}
        stroke={q.kind === 'dot' ? 'none' : 'currentColor'}
        strokeWidth={size}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    )
  })

  const canvas = (
    <svg
      ref={surface}
      className="tile-canvas"
      viewBox="0 0 422 312"
      role="application"
      aria-label={tr('한 칸 무늬 편집')}
      tabIndex={0}
      style={{ cursor: tool ? 'crosshair' : 'default' }}
      onContextMenu={(e) => {
        if (e.ctrlKey && e.button === 0) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      onPointerMove={move}
      onPointerDown={down}
      onPointerUp={() => end()}
      onPointerCancel={() => end(true)}
      onPointerLeave={() => hover(undefined)}
      onLostPointerCapture={() => end(true)}
    >
      <defs>
        <g id={id + '-group'}>{ghosts}</g>
        <pattern
          id={id + '-sample'}
          x={l}
          y={t}
          width={w}
          height={h}
          patternUnits="userSpaceOnUse"
          viewBox={'0 0 ' + w + ' ' + h}
        >
          {[-1, 0, 1].flatMap((i) =>
            [-1, 0, 1].map((j) => (
              <use key={[i, j].join()} href={'#' + id + '-group'} x={i * w - l} y={j * h - t} />
            )),
          )}
        </pattern>
      </defs>
      <rect width="422" height="312" fill="#eceeef" />
      <rect width="422" height="312" fill={'url(#' + id + '-sample)'} opacity=".28" />
      <rect x={l} y={t} width={w} height={h} fill="white" />
      <path d={gridLines} stroke={snap ? '#cde6fa' : '#eceef1'} strokeWidth=".85" />
      <rect
        className="tile-master"
        x={l}
        y={t}
        width={w}
        height={h}
        fill={'url(#' + id + '-sample)'}
        stroke="#0a95fc"
        strokeWidth="1.5"
      />
      {symbols.map((q, i) => {
        const { x, y } = point(q)
        const radius = Math.max(9, (q.kind === 'dot' ? size : length / 2) * (q.scale ?? 1) + 4)
        return (
          <circle
            key={i}
            data-index={i}
            aria-label={tr('기호 {0} {1}', (i + 1), names[q.kind])}
            cx={x}
            cy={y}
            r={radius}
            fill={selected(i) ? '#189bff12' : 'transparent'}
            stroke={selected(i) ? '#0a96ff' : 'none'}
            strokeWidth={1.4}
            style={{ cursor: tool ? 'crosshair' : 'move' }}
          />
        )
      })}
      {a && first && !tool && ids.length === 1 && (
        <g
          transform={'translate(' + a.x + ' ' + a.y + ') rotate(' + -(first.angle ?? 0) + ')'}
          stroke="#0b96ff"
          strokeWidth="1.6"
        >
          {first.kind !== 'dot' && first.kind !== 'ring' && (
            <>
              <path d={'M0 ' + (-r - 4) + 'v-22'} strokeDasharray="3 2" />
              <g
                data-grip="angle"
                transform={'translate(0 ' + (-r - 27) + ')'}
                aria-label={tr('선택 기호 회전')}
                style={{ cursor: 'grab' }}
              >
                <circle data-grip="angle" r={9} fill="white" />
                <path pointerEvents="none" d="M-4 1a4 4 0 1 0 1-4m0-2v3h3" strokeLinecap="round" fill="none" />
              </g>
            </>
          )}
          <path
            d={'M' + (r + 8) + ' 0l6 -6 6 6 -6 6Z'}
            transform="translate(-6)"
            data-grip="size"
            fill="white"
            aria-label={tr('선택 기호 크기')}
            style={{ cursor: 'ew-resize' }}
          />
        </g>
      )}
      {box && <rect {...box} strokeWidth="1" stroke="#0a96ff" fill="#189bff25" pointerEvents="none" />}
      {tool && cursor && (
        <path
          d={stampPath(
            tool,
            l + quant((cursor.x - l) / w, false) * w,
            t + quant((cursor.y - t) / h, false) * h,
            size,
            length,
          )}
          stroke={tool === 'dot' ? 'none' : '#0a96ff'}
          fill={tool === 'dot' ? '#0a96ff' : 'none'}
          strokeWidth={size}
          pointerEvents="none"
        />
      )}
    </svg>
  )
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <DialogContent
        className="tile-dialog"
        onOpenAutoFocus={focus}
        onKeyDown={key}
        onEscapeKeyDown={(e) => {
          if (drag.current) {
            e.preventDefault()
            end(true)
          } else if (tool) {
            e.preventDefault()
            choose(undefined)
          } else if (ids.length) {
            e.preventDefault()
            select([])
          }
        }}
      >
        <DialogTitle>
          <Grid2X2 />
          {tr('반복 무늬 ')}
          <small>
            {symbols.length} / {symbolLimit}
          </small>
        </DialogTitle>
        <div className="tile-main">
          <div className="tile-panel">
            <div className="tile-tools">
              <button
                data-ui-hint="" aria-description={tr('선택 · V')}
                aria-label={tr('기호 선택 도구')}
                aria-pressed={!tool}
                onClick={() => choose(undefined)}
              >
                <MousePointer2 />
              </button>
              {stampKinds.map((k) => (
                <button
                  key={k}
                  data-ui-hint="" aria-description={tr('{0} 놓기 · Shift 연속 추가', names[k])}
                  aria-label={tr('{0} 놓기', names[k])}
                  disabled={symbols.length >= symbolLimit}
                  aria-pressed={tool === k}
                  onClick={() => {
                    choose(tool === k ? undefined : k)
                    hover(undefined)
                  }}
                >
                  {icon(k)}
                </button>
              ))}
              <span />
              <button
                aria-label={tr('격자에 맞추기')}
                data-ui-hint="" aria-description={tr('격자에 맞추기 · Ctrl로 전환')}
                aria-pressed={snap}
                onClick={() => grid(!snap)}
              >
                <Grid2X2 />
              </button>
            </div>
            <ContextMenu.Root>
              <ContextMenu.Trigger asChild>
                <div className="tile-stage">{canvas}</div>
              </ContextMenu.Trigger>
              <ContextMenu.Portal>
                <ContextMenu.Content className="tile-menu" onCloseAutoFocus={focus}>
                  <ContextMenu.Item onSelect={() => select(all(symbols))}>
                    {tr('모두 선택 ')}<small>⌘ / Ctrl A</small>
                  </ContextMenu.Item>
                  <ContextMenu.Item disabled={!canCopy} onSelect={duplicate}>
                    {tr('기호 복제 ')}<small>⌘ / Ctrl D</small>
                  </ContextMenu.Item>
                  <ContextMenu.Item disabled={!first} onSelect={rotate}>
                    {tr('시계 방향 90° 회전')}
                  </ContextMenu.Item>
                  <ContextMenu.Item disabled={!first} onSelect={() => mirror(false)}>
                    {tr('좌우 반전')}
                  </ContextMenu.Item>
                  <ContextMenu.Item disabled={!first} onSelect={() => mirror(true)}>
                    {tr('상하 반전')}
                  </ContextMenu.Item>
                  <ContextMenu.Separator />
                  <ContextMenu.Item disabled={!first} onSelect={drop}>
                    {tr('기호 삭제 ')}<small>Delete</small>
                  </ContextMenu.Item>
                </ContextMenu.Content>
              </ContextMenu.Portal>
            </ContextMenu.Root>
            <DialogDescription>
              {tool
                ? tr('{0}을 놓을 위치를 클릭하세요. Shift를 누르면 이어서 놓습니다.', names[tool])
                : tr('흰 영역을 편집하면 주변에도 반복됩니다. Shift나 Ctrl로 여러 기호를 선택하고 Alt로 끌어 복제하세요.')}
            </DialogDescription>
          </div>
          <aside>
            <h4>{tr('반복 간격')}</h4>
            <div className="tile-pair">
              <Numeric
                name={tr('가로')}
                value={pitch}
                bounds={[minimum, Math.max(300, minimum), 0.1]}
                change={(pitch, key) => change({ ...state, pitch }, key)}
              />
              <Numeric
                name={tr('세로')}
                value={spacing}
                bounds={[minimum, Math.max(300, minimum), 0.1]}
                change={(spacing, key) => change({ ...state, spacing }, key)}
              />
            </div>
            {!safe && (
              <button
                className="tile-fit"
                onClick={() =>
                  change({ ...state, spacing: Math.max(spacing, minimum), pitch: Math.max(pitch, minimum) })
                }
              >
                {tr('촘촘한 무늬 간격 늘리기')}
              </button>
            )}
            <div className="tile-section">
              <h4>
                {first ? (ids.length === 1 ? names[first.kind] : tr('기호 {0}개', ids.length)) : tr('기호 선택')}
                <button onClick={() => select(all(symbols))}>{tr('모두 선택')}</button>
              </h4>
              {first ? (
                <div className="tile-edit">
                  <label>
                    {tr('모양')}
                    <SearchSelect
                      aria-label={tr('기호 모양')}
                      value={ids.every((i) => symbols[i].kind === first.kind) ? first.kind : ''}
                      onValueChange={(next) => edit((q) => ({ ...q, kind: next as StampKind }))}
                    >
                      <option disabled value="">
                        {tr('혼합')}
                      </option>
                      {stampKinds.map((k) => (
                        <option value={k} key={k}>
                          {names[k]}
                        </option>
                      ))}
                    </SearchSelect>
                  </label>
                  {ids.length === 1 && (
                    <div className="tile-pair">
                      <Numeric
                        name="X %"
                        value={+(first.u * 100).toFixed(2)}
                        bounds={[0, 100, 0.1]}
                        change={(x, k) => edit((q) => ({ ...q, u: wrapTile(x / 100) }), k)}
                      />
                      <Numeric
                        name="Y %"
                        value={+(first.v * 100).toFixed(2)}
                        bounds={[0, 100, 0.1]}
                        change={(y, k) => edit((q) => ({ ...q, v: wrapTile(y / 100) }), k)}
                      />
                    </div>
                  )}
                  <Numeric
                    name={tr('기호 배율')}
                    value={first.scale ?? 1}
                    bounds={[0.1, 8, 0.05]}
                    change={(scale, k) => edit((q) => ({ ...q, scale }), k)}
                  />
                  <Numeric
                    name={tr('기호 회전')}
                    value={first.angle ?? 0}
                    bounds={[-360, 360, 1]}
                    change={(angle, k) => edit((q) => ({ ...q, angle }), k)}
                  />
                  <div className="tile-tools">
                    <button onClick={duplicate} disabled={!canCopy} aria-label={tr('기호 복제')} data-ui-hint="" aria-description={tr('복제')}>
                      <CopyPlus />
                    </button>
                    <button onClick={rotate} aria-label={tr('기호 90도 회전')} data-ui-hint="" aria-description={tr('90° 회전')}>
                      <RotateCw />
                    </button>
                    <button onClick={() => mirror(false)} aria-label={tr('기호 좌우 반전')} data-ui-hint="" aria-description={tr('좌우 반전')}>
                      <FlipHorizontal2 />
                    </button>
                    <button onClick={() => mirror(true)} aria-label={tr('기호 상하 반전')} data-ui-hint="" aria-description={tr('상하 반전')}>
                      <FlipVertical2 />
                    </button>
                    <span />
                    <button onClick={drop} aria-label={tr('기호 삭제')} data-ui-hint="" aria-description={tr('삭제')}>
                      <Trash2 />
                    </button>
                  </div>
                  {ids.length > 1 && <p>{tr('첫 기호의 수치입니다. 입력한 값은 함께 적용됩니다.')}</p>}
                </div>
              ) : (
                <p>{tr('기호를 선택하거나 흰 영역을 드래그하세요. 가장자리를 넘으면 반대쪽으로 이어집니다.')}</p>
              )}
            </div>
            <div className="tile-tools tile-history">
              <button
                disabled={!history.back.length}
                aria-label={tr('무늬 실행 취소')}
                onClick={() => step(true)}
                data-ui-hint="" aria-description={tr('실행 취소')}
              >
                <Undo2 />
              </button>
              <button
                disabled={!history.forward.length}
                aria-label={tr('무늬 다시 실행')}
                onClick={() => step(false)}
                data-ui-hint="" aria-description={tr('다시 실행')}
              >
                <Redo2 />
              </button>
              <span />
              <button onClick={() => change({ ...state, symbols: [], ids: [] })} disabled={!symbols.length}>
                {tr('모두 지우기')}
              </button>
            </div>
          </aside>
        </div>
        <footer>
          <button onClick={close}>{tr('취소')}</button>
          <button className="apply" onClick={commit} disabled={!safe || !symbols.length}>
            <Check />
            {tr('무늬 적용')}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
