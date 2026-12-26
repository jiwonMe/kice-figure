import { t } from '../../src/i18n/index'
import { frameGesture, type CommitChanges, type Drop } from './useDropPreview'
import { transformTargets } from './translate-layers'
import { useState } from 'react'
import { Popover } from 'radix-ui'
import { Link2, Unlink2, Maximize } from 'lucide-react'
import type { LayerBox } from '../../src/workspace/layer-geometry'
import { dragResize, resizeOffset, sizeAt, fitInside, type LayerResize } from '../../src/workspace/layer-resize'
import type { Update } from '../model'
import { Numeric, Section } from '../properties/PropertyControls'
import { useInspector } from '../properties/PropertyNavigation'
import { CoordinatePad } from '../properties/CoordinatePad'
import { Badge, formatSize, FrameCorner, SelectionFrame, sizeLabel } from './GripPrimitives'
import type { Handle } from './gizmo'
import './layer-resize.css'

type Keys = Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>
const grips = [
  [-1, -1, t('왼쪽 위')],
  [1, -1, t('오른쪽 위')],
  [-1, 1, t('왼쪽 아래')],
  [1, 1, t('오른쪽 아래')],
  [-1, 0, t('왼쪽')],
  [1, 0, t('오른쪽')],
  [0, -1, t('위쪽')],
  [0, 1, t('아래쪽')],
] as const
const name = (plan: LayerResize) => (plan.single ? t('레이어') : plan.items.length === 1 ? t('그룹') : t('선택 영역'))

type SizePlan = LayerResize & { page?: { width: number; height: number }; link?: (next: boolean) => void }

// The same controls and scale origin as the inspector, with the actual
// measurement as the trigger. Keep free typing independent of board shortcuts.
export function FrameSize({
  plan,
  update,
  z,
  limit,
  handles,
}: {
  plan: SizePlan
  update: Update
  z: number
  limit: number
  handles?: Handle[]
}) {
  const [open, set] = useState(false)
  const b = plan.frame
  const label = (plan.items.length > 1 ? t('{0}개   ', plan.items.length) : '') + sizeLabel(b.w, b.h, open)
  return (
    <Popover.Root open={open} onOpenChange={set}>
      <Popover.Trigger asChild>
        <g
          className="size-button"
          role="button"
          tabIndex={0}
          data-slot="frame-measurement"
          aria-label={t('{0} 위치와 크기 편집', name(plan))}
          aria-description={t('클릭해 수치 입력')}
          data-value={sizeLabel(b.w, b.h, true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.stopPropagation()
              e.preventDefault()
              set((v) => !v)
            }
          }}
        >
          {handles ? (
            <SelectionFrame box={b} detail={false} badgeOnly exact={open} handles={handles} z={z} limit={limit} />
          ) : (
            <Badge x={(b.x + b.w / 2) * z} y={(b.y + b.h) * z + 19} limit={limit} text={label} />
          )}
        </g>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={t('위치와 크기 수치 편집')}
          className="frame-size-popover"
          sideOffset={7}
          collisionPadding={12}
          data-slot="scale-numbers"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onEscapeKeyDown={(e) => {
            if (e.target instanceof HTMLInputElement) e.preventDefault()
          }}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            const dialog = e.target as HTMLElement
            dialog.querySelector<HTMLInputElement>(`input[aria-label="${t('너비')}"]`)?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <SelectionSize plan={plan} update={update} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function ResizeFrame({
  plan,
  box,
  z,
  limit,
  update,
  direct,
}: {
  plan: SizePlan
  direct?: { handles: Handle[]; pad: number }
  box?: LayerBox
  z: number
  limit: number
  update: Update
}) {
  const b = box ?? plan.frame
  const sub = plan.uniform ? t('비율 고정') : t('Shift 비율 고정')
  const text = box
    ? sizeLabel(b.w, b.h, true) +
      '  ·  ' +
      formatSize((100 * b.w) / plan.frame.w) +
      '%' +
      (!plan.uniform && Math.abs(b.w / plan.frame.w - b.h / plan.frame.h) > 0.001
        ? ' × ' + formatSize((100 * b.h) / plan.frame.h) + '%'
        : '')
    : ''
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
      <g display={box ? 'none' : undefined}>
        {grips.map(([sx, sy, title], i) => {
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
          const label = t('{0} {1} 크기', name(plan), title)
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
              data-value={sizeLabel(b.w, b.h, true)}
              className={side ? 'resize-grip frame-side' : 'resize-grip'}
              aria-description={t('{0} · Alt 중심 기준 · Ctrl/⌘ 미세 조정', sub)}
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
        <FrameSize plan={plan} update={update} z={z} limit={limit} handles={direct?.handles} />
      </g>
      <Badge x={(b.x + b.w / 2) * z} y={(b.y + b.h) * z + 19 + pad} limit={limit} text={text} />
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
  const origins = new Map(plan.items.map(({ id, origin }) => [id, origin]))
  const members = transformTargets(svg, origins).map(({ el, id }) => ({
    el, origin: origins.get(id)!, initial: el.getAttribute('transform'),
  }))
  const at = (dx: number, dy: number, e: Keys) =>
    dragResize(plan, sx, sy, dx, dy, e.shiftKey, e.altKey, e.ctrlKey || e.metaKey)
  const cancel = () => {
    for (const { el, initial } of members) {
      if (initial == null) el.removeAttribute('transform')
      else el.setAttribute('transform', initial)
    }
    show()
  }
  function paint(q: LayerBox) {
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
  }
  return frameGesture<Keys>({
    cancel,
    move(dx: number, dy: number, e: Keys) {
      if (Math.hypot(dx, dy) * z < 1) return cancel()
      paint(at(dx, dy, e))
    },
    finish(dx: number, dy: number, e: Keys) {
      if (Math.hypot(dx, dy) * z < 1) return cancel()
      const q = at(dx, dy, e)
      paint(q)
      drop(() => update(plan.apply(q)), cancel)
    },
  })
}

export function SelectionSize({ plan, update }: { plan: SizePlan; update: Update }) {
  const [anchor, setAnchor] = useState(0)
  const names = [
    t('왼쪽 위'),
    t('위 가운데'),
    t('오른쪽 위'),
    t('왼쪽 가운데'),
    t('가운데'),
    t('오른쪽 가운데'),
    t('왼쪽 아래'),
    t('아래 가운데'),
    t('오른쪽 아래'),
  ]
  const fixed = plan.uniform,
    box = plan.frame
  const xMax = plan.page ? plan.page.width - box.w : 0
  const yMax = plan.page ? plan.page.height - box.h : 0
  const adjust = (key: keyof LayerBox) => (value: number, token?: string) => {
    const to = { ...box, [key]: value }
    if (fixed && key === 'h') to.w = (box.w * value) / box.h
    if (fixed && key === 'w') to.h = (box.h * value) / box.w
    update(plan.apply(key === 'w' || key === 'h' ? sizeAt(box, to.w, to.h, anchor) : to), token)
  }
  const position = (
    <>
      <Numeric name={t('위치 X')} value={box.x} change={adjust('x')} bounds={[-100000, 100000, 0.5]} />
      <Numeric name={t('위치 Y')} value={box.y} change={adjust('y')} bounds={[-100000, 100000, 0.5]} />
    </>
  )
  const panel = useInspector()
  const title = t('{0} 위치와 크기', name(plan))
  const ratio = (
    <button
      aria-label={t('가로세로 비율 고정')}
      data-property-kind="flag"
      data-property-name={plan.link ? t('가로세로 비율 고정') : undefined}
      aria-pressed={fixed}
      disabled={!plan.link}
      data-ui-hint=""
      aria-description={!plan.link ? t('문자와 도형의 비율을 유지합니다') : t('가로세로 비율 고정')}
      onClick={() => plan.link?.(!fixed)}
    >
      {fixed ? <Link2 /> : <Unlink2 />}
    </button>
  )
  const body = (
    <div role="group" aria-label={title} className="selection-size">
      {!panel && (
        <header>
          <h3>{title}</h3>
          {ratio}
        </header>
      )}
      {xMax > 1 && yMax > 1 ? (
        <CoordinatePad
          name={t('아트보드 안에서 위치 조절')}
          point={box}
          x={[xMax / 2, 0, xMax, 0.5]}
          y={[yMax / 2, 0, yMax, 0.5]}
          change={(p, key) => update(plan.apply({ ...box, ...p }), key)}
        >
          {position}
        </CoordinatePad>
      ) : (
        <div>{position}</div>
      )}
      <div className="size-vector">
        <Numeric name={t('너비')} value={box.w} change={adjust('w')} bounds={[1, 100000, 0.5]} />
        {panel && ratio}
        <Numeric name={t('높이')} value={box.h} change={adjust('h')} bounds={[1, 100000, 0.5]} />
      </div>
      <div className="scale-presets">
        <div
          className="scale-origin"
          role="group"
          aria-label={t('수치 변경 기준점')}
          data-property-kind="choice"
          data-property-name={t('크기 기준점')}
        >
          {names.map((label, i) => (
            <button
              key={i}
              data-ui-hint=""
              aria-label={t('크기 기준 · {0}', label)}
              aria-pressed={i === anchor}
              tabIndex={i === anchor ? 0 : -1}
              onKeyDown={(e) => {
                const jump = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key]
                if (!jump) return
                e.preventDefault()
                e.stopPropagation()
                const next = i + jump
                if (next < 0 || next >= 9 || (Math.abs(jump) === 1 && Math.floor(next / 3) !== Math.floor(i / 3)))
                  return
                setAnchor(next)
                e.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
              }}
              onClick={() => setAnchor(i)}
            >
              <i />
            </button>
          ))}
        </div>
        {[0.5, 1.5, 2].map((n) => (
          <button
            key={n}
            data-ui-hint=""
            aria-description={t('{0} 기준으로 {1}% 크기', names[anchor], n * 100)}
            onClick={() => update(plan.apply(sizeAt(box, box.w * n, box.h * n, anchor)))}
          >
            {n * 100}%
          </button>
        ))}
        {plan.page && (
          <button
            aria-label={t('아트보드 안에 맞추기')}
            data-property-name={t('아트보드 안에 맞추기')}
            data-property-kind="action"
            data-ui-hint=""
            aria-description={t('여백을 두고 아트보드 가운데에 맞추기')}
            onClick={() => update(plan.apply(fitInside(box, plan.page!)))}
          >
            <Maximize />
          </button>
        )}
      </div>
    </div>
  )
  return panel ? (
    <Section name={title} summary={sizeLabel(box.w, box.h, true)}>
      {body}
    </Section>
  ) : (
    body
  )
}
