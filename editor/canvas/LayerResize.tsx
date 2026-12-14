import type { CommitChanges, Drop } from './useDropPreview'
import { useState } from 'react'
import { Link2, Unlink2, Maximize } from 'lucide-react'
import type { LayerBox } from '../../src/workspace/layer-geometry'
import { dragResize, resizeOffset, sizeAt, fitInside, type LayerResize } from '../../src/workspace/layer-resize'
import type { Update } from '../model'
import { Numeric } from '../properties/PropertyControls'
import { Badge, formatSize, FrameCorner, SelectionFrame, sizeLabel } from './GripPrimitives'
import type { Handle } from './gizmo'
import './layer-resize.css'

type Keys = Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>
const grips = [
  [-1, -1, '왼쪽 위'],
  [1, -1, '오른쪽 위'],
  [-1, 1, '왼쪽 아래'],
  [1, 1, '오른쪽 아래'],
  [-1, 0, '왼쪽'],
  [1, 0, '오른쪽'],
  [0, -1, '위쪽'],
  [0, 1, '아래쪽'],
] as const
const name = (plan: LayerResize) => (plan.single ? '레이어' : plan.items.length === 1 ? '그룹' : '선택 영역')

export function ResizeFrame({
  plan,
  box,
  z,
  limit,
  update,
  direct,
}: {
  plan: LayerResize
  direct?: { handles: Handle[]; pad: number }
  box?: LayerBox
  z: number
  limit: number
  update: Update
}) {
  const b = box ?? plan.frame
  const sub = plan.uniform ? '비율 고정' : 'Shift 비율 고정'
  const size = sizeLabel(b.w, b.h, !!box)
  const text = box
    ? size +
      '   ' +
      formatSize((100 * b.w) / plan.frame.w) +
      '%' +
      (!plan.uniform && Math.abs(b.w / plan.frame.w - b.h / plan.frame.h) > 0.001
        ? ' × ' + formatSize((100 * b.h) / plan.frame.h) + '%'
        : '')
    : (plan.items.length > 1 ? plan.items.length + '개   ' : '') + size
  const pad = direct?.pad ?? 0
  const tiny = Math.min(b.w, b.h) * z + 2 * pad < 20
  return (
    <g className={direct ? 'direct-frame' : 'resize-frame'} data-preview={box ? true : undefined}>
      <rect
        x={b.x * z - pad}
        y={b.y * z - pad}
        width={b.w * z + 2 * pad}
        height={b.h * z + 2 * pad}
        className="frame-stroke"
      />
      {!box &&
        grips.map(([sx, sy, title], i) => {
          const side = !sx || !sy
          if (side && (direct || plan.uniform || tiny || (!sx ? b.w : b.h) * z < 36)) return null
          const x = (b.x + ((sx + 1) * b.w) / 2) * z + sx * (pad + (tiny ? 7 : 0)),
            y = (b.y + ((sy + 1) * b.h) / 2) * z + sy * (pad + (tiny ? 7 : 0))
          // A domain handle at the corner keeps priority (e.g. a vertex).
          // The isolated scale mode still offers all four corners.
          if (
            direct?.handles.some(
              (q) => (!q.showFor || q.showFor.includes('')) && Math.hypot(q.x * z - x, q.y * z - y) < 12,
            )
          )
            return null
          const label = name(plan) + ' ' + title + ' 크기'
          const cursor = sx === 0 ? 'ns' : sy === 0 ? 'ew' : sx === sy ? 'nwse' : 'nesw'
          const a = !sx ? Math.max(7, (b.w * z) / 2 - 10) : side ? 5 : 8
          const c = !sy ? Math.max(7, (b.h * z) / 2 - 10) : side ? 5 : 8
          return (
            <g
              role="button"
              key={i}
              aria-label={label}
              tabIndex={0}
              data-resize-selection={i}
              className={side ? 'resize-grip frame-side' : 'resize-grip'}
              aria-description={sub + ' · Alt 중심 기준 · Ctrl/⌘ 미세 조정'}
              transform={'translate(' + x + ' ' + y + ')'}
              style={{ cursor: cursor + '-resize' }}
              onKeyDown={(e) => {
                if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
                e.preventDefault()
                e.stopPropagation()
                const step = e.shiftKey ? 10 : e.ctrlKey || e.metaKey ? 0.1 : 1
                const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
                const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
                update(plan.apply(dragResize(plan, sx, sy, dx, dy, false, e.altKey, true)))
              }}
            >
              <title>{label + ' · ' + sub + ' · Alt 중심 기준 · Ctrl/⌘ 미세 조정'}</title>
              <rect className="resize-target" x={-a} y={-c} width={2 * a} height={2 * c} rx={side ? 2 : 6} />
              {side ? (
                <g transform={'rotate(' + (sx ? 0 : 90) + ')'}>
                  <rect className="frame-handle" x={-2.25} y={-7} rx={2.25} width={4.5} height={14} />
                </g>
              ) : (
                <FrameCorner />
              )}
            </g>
          )
        })}
      {direct && !box ? (
        <SelectionFrame box={b} detail={false} badgeOnly handles={direct.handles} z={z} limit={limit} />
      ) : (
        <Badge x={(b.x + b.w / 2) * z} y={(b.y + b.h) * z + 19 + pad} limit={limit} text={text} />
      )}
    </g>
  )
}

// Apply a temporary matrix to each selected layer in its parent coordinate
// system. Only the pointer-up action writes the original mark parameters.
export function resizeGesture(
  plan: LayerResize,
  index: number,
  svg: SVGSVGElement,
  z: number,
  show: (b?: LayerBox) => void,
  update: CommitChanges,
  drop: Drop,
) {
  const [sx, sy] = grips[index]
  const members = plan.items.flatMap(({ id, origin }) =>
    Array.from(svg.querySelectorAll<SVGGElement>('[data-layer="' + id + '"]'), (el) => ({
      el,
      origin,
      initial: el.getAttribute('transform'),
    })),
  )
  const at = (dx: number, dy: number, e: Keys) =>
    dragResize(plan, sx, sy, dx, dy, e.shiftKey, e.altKey, e.ctrlKey || e.metaKey)
  const cancel = () => {
    for (const { el, initial } of members) {
      if (initial == null) el.removeAttribute('transform')
      else el.setAttribute('transform', initial)
    }
    show()
  }
  return {
    cancel,
    move(dx: number, dy: number, e: Keys) {
      if (Math.hypot(dx, dy) * z < 1) return cancel()
      const q = at(dx, dy, e)
      for (const { el, origin, initial } of members) {
        const { x, y } = resizeOffset(plan.frame, q, origin)
        el.setAttribute(
          'transform',
          'translate(' +
            x +
            ' ' +
            y +
            ') scale(' +
            q.w / plan.frame.w +
            ' ' +
            q.h / plan.frame.h +
            ') ' +
            (initial ?? ''),
        )
      }
      show(q)
    },
    finish(dx: number, dy: number, e: Keys) {
      if (Math.hypot(dx, dy) * z < 1) return cancel()
      drop(() => update(plan.apply(at(dx, dy, e))), cancel)
    },
  }
}

export function SelectionSize({
  plan,
  update,
}: {
  plan: LayerResize & { page?: { width: number; height: number }; link?: (next: boolean) => void }
  update: Update
}) {
  const [anchor, setAnchor] = useState(0)
  const names = [
    '왼쪽 위',
    '위 가운데',
    '오른쪽 위',
    '왼쪽 가운데',
    '가운데',
    '오른쪽 가운데',
    '왼쪽 아래',
    '아래 가운데',
    '오른쪽 아래',
  ]
  const fixed = plan.uniform,
    box = plan.frame
  const adjust = (key: keyof LayerBox) => (value: number, token?: string) => {
    const to = { ...box, [key]: value }
    if (fixed && key === 'h') to.w = (box.w * value) / box.h
    if (fixed && key === 'w') to.h = (box.h * value) / box.w
    update(plan.apply(key === 'w' || key === 'h' ? sizeAt(box, to.w, to.h, anchor) : to), token)
  }
  return (
    <section aria-label={name(plan) + ' 위치와 크기'} className="selection-size">
      <header>
        <h3>{name(plan)} 위치와 크기</h3>
        <button
          aria-label="가로세로 비율 고정"
          aria-pressed={fixed}
          disabled={!plan.link}
          title={!plan.link ? '문자와 도형의 비율을 유지합니다' : '가로세로 비율 고정'}
          onClick={() => plan.link?.(!fixed)}
        >
          {fixed ? <Link2 /> : <Unlink2 />}
        </button>
      </header>
      <div>
        <Numeric name="위치 X" value={box.x} change={adjust('x')} bounds={[-100000, 100000, 0.5]} />
        <Numeric name="위치 Y" value={box.y} change={adjust('y')} bounds={[-100000, 100000, 0.5]} />
        <Numeric name="너비" value={box.w} change={adjust('w')} bounds={[1, 100000, 0.5]} />
        <Numeric name="높이" value={box.h} change={adjust('h')} bounds={[1, 100000, 0.5]} />
      </div>
      <div className="scale-presets">
        <div className="scale-origin" role="group" aria-label="수치 변경 기준점">
          {names.map((label, i) => (
            <button
              key={i}
              title={'크기 기준 · ' + label}
              aria-label={'크기 기준 · ' + label}
              aria-pressed={i === anchor}
              onClick={() => setAnchor(i)}
            >
              <i />
            </button>
          ))}
        </div>
        {[0.5, 1.5, 2].map((n) => (
          <button
            key={n}
            title={names[anchor] + ' 기준으로 ' + n * 100 + '% 크기'}
            onClick={() => update(plan.apply(sizeAt(box, box.w * n, box.h * n, anchor)))}
          >
            {n * 100}%
          </button>
        ))}
        {plan.page && (
          <button
            aria-label="아트보드 안에 맞추기"
            title="여백을 두고 아트보드 가운데에 맞추기"
            onClick={() => update(plan.apply(fitInside(box, plan.page!)))}
          >
            <Maximize />
          </button>
        )}
      </div>
    </section>
  )
}
