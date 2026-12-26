import { t } from '../../../src/i18n/index'
import { useId, useMemo, useState, type PointerEvent } from 'react'
import { Check, ClipboardPaste, Copy, CornerUpLeft, Eye, EyeOff, Scan, Spline } from 'lucide-react'
import { ContextMenu } from 'radix-ui'
import type { WorldMapMark } from '../../../src/maps/world-map'
import { EdgeTargets } from './EdgeTargets'
import { type ProjectedEdge } from '../../../src/maps/boundaries/network'
import { insideFrame } from '../../../src/maps/enlargement-frame'
import type { Studio } from '../useMapStudio'
import { LineGizmo } from './LineGizmo'

function midpoint(d: string) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  const p = path.getPointAtLength(path.getTotalLength() / 2)
  return { x: p.x, y: p.y }
}
type Focus = { x: number; y: number; id: string; d: string; i: number }
export function BoundarySurface({ s, m, u }: { s: Studio; m: WorldMapMark; u: number }) {
  const b = s.border
  const id = useId()
  const current = b.edges.at(-1)
  const [focus, at] = useState<Focus>()
  const frames = b.layer === b.listLayer ? b.frames : []
  const anchor = useMemo(() => {
    if (!current) return
    for (const [i, layer] of frames.entries()) {
      const edge = layer.edges.find((q) => q.id === current)
      if (!edge) continue
      if (focus?.id === current) {
        if (focus.i !== i && frames[focus.i]?.edges.some((q) => q.id === current)) continue
        if (focus.i === i && focus.d === edge.d) return { x: focus.x + layer.x, y: focus.y + layer.y }
      }
      const mid = midpoint(edge.d),
        p = { x: mid.x + layer.x, y: mid.y + layer.y }
      if (frames.some((l, j) => j > i && insideFrame({ ...l, cornerRadius: l.radius }, p))) continue
      return p
    }
  }, [current, frames, focus])
  const selected = new Set(b.edges)
  function press(e: PointerEvent<SVGGraphicsElement>, edge: ProjectedEdge, i: number) {
    if (!e.isPrimary) return
    e.stopPropagation()
    if (e.button !== 0 && e.button !== 2) return
    const el = e.currentTarget
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(el.getScreenCTM()!.inverse())
    at({ x: point.x, y: point.y, id: edge.id, d: edge.d, i })
    el.ownerSVGElement?.focus({ preventScroll: true })
    if (e.button === 0) {
      e.preventDefault()
      b.choose(edge.id, e.shiftKey || e.ctrlKey || e.metaKey || s.additive)
    } else if (!selected.has(edge.id)) b.choose(edge.id, e.shiftKey || e.ctrlKey || e.metaKey)
  }
  return (
    <g
      className="mb-surface"
      onPointerDown={(e) => {
        e.stopPropagation()
        if (e.button === 0) {
          b.select(b.layer)
          at(undefined)
        }
      }}
      onPointerLeave={() => b.hover('')}
      onPointerMove={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <rect width={m.width} height={m.height} fill="transparent" onPointerEnter={() => b.hover('')} />
      {frames.map(({ x, y, width, height, radius, edges }, i) => {
        const clip = id + '-b' + i
        return (
          <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
            <defs>
              <clipPath id={clip}>
                <rect width={width} height={height} rx={radius} />
              </clipPath>
            </defs>
            <g clipPath={'url(#' + clip + ')'}>
              {!!i && (
                <rect
                  width={width}
                  height={height}
                  rx={radius}
                  fill="transparent"
                  onPointerEnter={() => b.hover('')}
                />
              )}
              <EdgeTargets {...{ width, height, edges, u, s, press }} frame={i} />
            </g>
          </g>
        )
      })}
      <LineGizmo s={s} at={anchor} u={u} />
    </g>
  )
}
export function BoundaryContext({ s, restore }: { s: Studio; restore: () => void }) {
  const b = s.border
  const has = !!b.edges.length
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content
        className="ms-menu"
        collisionPadding={8}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          restore()
        }}
      >
        <ContextMenu.Label>{b.caption}</ContextMenu.Label>
        {has && (
          <>
            <ContextMenu.Item onSelect={() => b.patch({ hidden: !b.selectionHidden })}>
              {b.selectionHidden ? <Eye /> : <EyeOff />}
              {t('선택 {0} {1}', b.category, b.selectionHidden ? t('표시') : t('숨기기'))}
              <kbd>Delete</kbd>
            </ContextMenu.Item>
            <ContextMenu.Item onSelect={b.fit}>
              <Scan />
              {t('선택 {0}에 맞춤', b.category)}
            </ContextMenu.Item>
            <ContextMenu.Separator />
          </>
        )}
        <ContextMenu.Item onSelect={b.copy}>
          <Copy />{t('선 모양 복사')}<kbd>⇧⌘C</kbd>
        </ContextMenu.Item>
        <ContextMenu.Item disabled={!b.clipboard} onSelect={b.paste}>
          <ClipboardPaste />{t('선 모양 붙여넣기')}<kbd>⇧⌘V</kbd>
        </ContextMenu.Item>
        <ContextMenu.Item onSelect={b.reset}>
          <CornerUpLeft />
          {has ? (b.local ? t('기본 경계로 되돌리기') : t('기본 국경선으로 되돌리기')) : t('선 모양 초기화')}
        </ContextMenu.Item>
        <ContextMenu.Separator />
        {has && (
          <ContextMenu.Item onSelect={() => b.select(b.listLayer)}>
            <Spline />
            {t('기본선 편집')}
          </ContextMenu.Item>
        )}
        <ContextMenu.Item onSelect={() => s.setTool('select')}>
          <Check />
          {t('경계선 편집 완료')}
        </ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  )
}
