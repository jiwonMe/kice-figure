import { useId, useMemo, useState, type PointerEvent } from 'react'
import { Check, ClipboardPaste, Copy, CornerUpLeft, Eye, EyeOff, Scan, Spline } from 'lucide-react'
import { ContextMenu } from 'radix-ui'
import type { WorldMapMark } from '../../../src/maps/world-map'
import { getOverride } from '../../../src/maps/boundaries/edit'
import { inScope, type ProjectedEdge } from '../../../src/maps/boundaries/network'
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
  const frames = b.layer === 'borders' ? b.frames : []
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
  function press(e: PointerEvent<SVGPathElement>, edge: ProjectedEdge, i: number) {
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
              <g fill="none" pointerEvents="none">
                {edges.map((q) => {
                  const row = getOverride(m, q.id)
                  const invisible =
                    !m.borders || row?.hidden || (!row && m.borderOverridesOnly) || !inScope(m, q.ids)
                  const hot = b.hot === q.id,
                    active = selected.has(q.id)
                  return (
                    <g key={q.id}>
                      {invisible && (
                        <path
                          d={q.d}
                          stroke="#5e879f"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                          strokeOpacity=".55"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                      {(hot || active) && (
                        <path
                          d={q.d}
                          stroke={active ? '#0d99ff' : '#168aec'}
                          strokeWidth={active ? 6 : 4}
                          strokeOpacity={active ? 0.28 : 0.35}
                          strokeLinecap="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                    </g>
                  )
                })}
              </g>
              {edges.map((q) => (
                <path
                  key={q.id}
                  d={q.d}
                  className="mb-hit"
                  data-border={q.id}
                  data-active={selected.has(q.id) || undefined}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={9}
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="stroke"
                  onPointerEnter={() => b.hover(q.id)}
                  onPointerDown={(e) => press(e, q, i)}
                  onContextMenu={(e) => {
                    if (e.ctrlKey && e.button === 0) {
                      e.preventDefault()
                      e.stopPropagation()
                      return
                    }
                    if (!selected.has(q.id)) b.choose(q.id, e.shiftKey || e.ctrlKey || e.metaKey)
                  }}
                >
                  <title>{b.title(q.id)}</title>
                </path>
              ))}
            </g>
          </g>
        )
      })}
      {anchor && <LineGizmo s={s} at={anchor} u={u} />}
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
            <ContextMenu.Item onSelect={() => b.patch({ hidden: !b.active?.hidden })}>
              {b.active?.hidden ? <Eye /> : <EyeOff />}
              {b.active?.hidden ? '선택 국경선 표시' : '선택 국경선 숨기기'}
              <kbd>Delete</kbd>
            </ContextMenu.Item>
            <ContextMenu.Item onSelect={b.fit}>
              <Scan />
              선택 국경선에 맞춤
            </ContextMenu.Item>
            <ContextMenu.Separator />
          </>
        )}
        <ContextMenu.Item onSelect={b.copy}>
          <Copy />선 모양 복사<kbd>⇧⌘C</kbd>
        </ContextMenu.Item>
        <ContextMenu.Item disabled={!b.clipboard} onSelect={b.paste}>
          <ClipboardPaste />선 모양 붙여넣기<kbd>⇧⌘V</kbd>
        </ContextMenu.Item>
        <ContextMenu.Item onSelect={b.reset}>
          <CornerUpLeft />
          {has ? '기본 국경선으로 되돌리기' : '선 모양 초기화'}
        </ContextMenu.Item>
        <ContextMenu.Separator />
        {has && (
          <ContextMenu.Item onSelect={() => b.select('borders')}>
            <Spline />
            기본선 편집
          </ContextMenu.Item>
        )}
        <ContextMenu.Item onSelect={() => s.setTool('select')}>
          <Check />
          경계선 편집 완료
        </ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  )
}
