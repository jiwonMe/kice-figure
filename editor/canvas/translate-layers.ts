import type { PointerEvent } from 'react'
import { snapLayerMotion, type LayerBox, type LayerMove } from '../../src/workspace/layer-geometry'
import type { RulerGuide } from '../../src/drawing/ruler-guides'
import { frameGesture, type CommitChanges, type Drop } from './useDropPreview'
import type { GuideLine } from './gizmo-alignment'

type Keys = Pick<PointerEvent, 'shiftKey' | 'ctrlKey' | 'metaKey'>

// Vega wraps siblings in an anonymous <g>. If every child is part of the
// gesture, move that group once. A clip, transform, axis or unselected mark
// means we must keep the individual targets and their own coordinate space.
export function transformTargets(svg: SVGSVGElement, selected: Pick<ReadonlySet<string>, 'has'>) {
  const targets: { id: string; el: SVGGElement }[] = []
  for (const el of svg.querySelectorAll<SVGGElement>('[data-layer]')) {
    const id = el.dataset.layer!
    if (selected.has(id)) targets.push({ id, el })
  }
  if (targets.length < 2) return targets
  const parent = targets[0].el.parentNode
  // Clearing a CSS translation can leave an empty style attribute.
  if (parent instanceof SVGGElement && parent.childElementCount === targets.length &&
      parent.getAttributeNames().every(name => name === 'style' && !parent.style.length) &&
      targets.every(({ el }) => el.parentNode === parent)) {
    return [{ id: targets[0].id, el: parent }]
  }
  return targets
}

// The layer and its handles already contain the final vectors and original
// bitmap. Keep them mounted, including while the validated drop is rendering.
export function translateLayers(
  svg: SVGSVGElement,
  board: HTMLDivElement,
  handles: SVGGElement,
  ids: string[],
  z: number,
  { frame, peers }: { frame: LayerBox; peers: LayerBox[] },
  rulers: RulerGuide[],
  guides: (lines: GuideLine[]) => void,
  drag: LayerMove,
  commit: CommitChanges,
  drop: Drop,
) {
  const layers = transformTargets(svg, new Set(ids))
  const overlays: (HTMLElement | SVGElement)[] = [handles]
  // Establish a neutral translation on press so the first movement does
  // not change the transform tree. Forcing a separate raster surface with
  // will-change: transform resamples the bitmap at fractional page offsets.
  const image = layers.length === 1 && layers[0].el.querySelector('image')
  if (image) {
    layers[0].el.style.translate = '0px'
    handles.style.translate = '0px'
  }
  let started = false
  const clear = () => {
    if (!started && !image) return
    for (const { el } of layers) el.style.removeProperty('translate')
    for (const el of overlays) el.style.removeProperty('translate')
    if (started) guides([])
  }
  function paint(dx: number, dy: number, e: Keys) {
    if (!started) {
      // A pointerdown may select a different layer before the first sample.
      if (ids.length === 1)
        overlays.push(...board.querySelectorAll<HTMLElement>(':scope > .mc-board-overlay, :scope > .table-host'))
      started = true
    }
    const q = snapLayerMotion(frame, peers, dx, dy, z, e.shiftKey, e.ctrlKey || e.metaKey, rulers)
    const offset = q.dx + 'px ' + q.dy + 'px'
    const screen = q.dx * z + 'px ' + q.dy * z + 'px'
    for (const { el } of layers) el.style.translate = offset
    for (const el of overlays) el.style.translate = screen
    return q
  }
  const threshold = ids.length === 1 ? 1 : 2
  return frameGesture<Keys>({
    cancel: clear,
    move(dx: number, dy: number, e: Keys) {
      if (Math.hypot(dx, dy) * z <= threshold) {
        if (started) clear()
        return
      }
      guides(paint(dx, dy, e).lines)
    },
    finish(dx: number, dy: number, e: Keys) {
      if (Math.hypot(dx, dy) * z <= threshold) return clear()
      const q = paint(dx, dy, e)
      if (!q.dx && !q.dy) return clear()
      drop(() => commit(drag(q.dx, q.dy)), clear)
    },
  })
}
