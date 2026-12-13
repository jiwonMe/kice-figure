import type { Drop } from './useDropPreview'
import type { RulerGuide } from '../../src/drawing/ruler-guides'
import { snapLayerMotion, type LayerBounds } from '../../src/workspace/layer-geometry'
import { selectionTargets, type Marquee } from './SelectionOverlay'
import type { DragReadout } from './gizmo-alignment'
import type { SelectionTools } from './useSelection'

type Keys = Pick<MouseEvent, 'shiftKey' | 'ctrlKey' | 'metaKey'>

/** Draw only a temporary SVG copy in the original coordinate system. The document
 * changes once on drop. Escape, lost capture and tab changes remove the preview. */
export function copyDrag(
  svg: SVGSVGElement,
  bounds: LayerBounds,
  ids: string[],
  z: number,
  tools: SelectionTools,
  show: (draft?: Marquee) => void,
  guides: (readout?: DragReadout) => void,
  rulers: RulerGuide[],
  drop: Drop,
) {
  const { frame, peers } = selectionTargets(bounds, ids)
  peers.push(frame)
  const motion = (dx: number, dy: number, e: Keys) =>
    snapLayerMotion(frame, peers, dx, dy, z, e.shiftKey, e.ctrlKey || e.metaKey, rulers)
  const originals = Array.from(svg.querySelectorAll<SVGGElement>('[data-layer]')).filter((el) =>
    ids.includes(el.dataset.layer!),
  )
  const ghosts: SVGGElement[] = []
  const cancel = () => {
    for (const el of ghosts) el.remove()
    ghosts.length = 0
    show()
    guides()
  }
  return {
    cancel,
    move(dx: number, dy: number, e: Keys) {
      if (Math.hypot(dx, dy) * z < 3) return cancel()
      const q = motion(dx, dy, e)
      if (!ghosts.length) {
        for (const el of originals) {
          const clone = el.cloneNode(true) as SVGGElement
          // Reuse the source's clip paths and gradients. Never register the
          // temporary nodes for hit testing, text editing or object bounds.
          for (const child of [clone, ...clone.querySelectorAll('[id],[data-label-index],[data-layer]')]) {
            child.removeAttribute('id')
            child.removeAttribute('data-label-index')
            child.removeAttribute('data-layer')
          }
          clone.setAttribute('data-copy-preview', '')
          clone.setAttribute('aria-hidden', 'true')
          el.after(clone)
          ghosts.push(clone)
        }
      }
      for (const el of ghosts) el.style.translate = q.dx + 'px ' + q.dy + 'px'
      const rect = { ...frame, x: frame.x + q.dx, y: frame.y + q.dy }
      show({ rect, ids: [], copy: q })
      guides({ x: 0, y: 0, lines: q.lines })
    },
    finish(dx: number, dy: number, e: Keys) {
      if (Math.hypot(dx, dy) * z < 3) {
        cancel()
        return tools.choose(ids)
      }
      const q = motion(dx, dy, e)
      if (!q.dx && !q.dy) return cancel()
      drop(() => tools.duplicate(ids, { x: q.dx, y: q.dy }), cancel)
    },
  }
}
