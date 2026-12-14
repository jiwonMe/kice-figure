import { useLayoutEffect, useState } from 'react'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'

type Origin = Point & { source: SVGSVGElement; id: string }
/** Derive this from the same transform as the rendered geometry. The
 * DOM rect rounds to physical pixels independently of the SVG viewBox. */
export function layerOrigin(svg: SVGSVGElement, layer: SVGGraphicsElement) {
  const matrix = layer.getScreenCTM()
  const offset = matrix && svg.getScreenCTM()?.inverse().multiply(matrix)
  if (offset && Number.isFinite(offset.e) && Number.isFinite(offset.f)) return { x: offset.e, y: offset.f }
}
export function useLayerOrigin(m: Point | undefined, id: string, svg: SVGSVGElement, z: number) {
  const [origin, locate] = useState<Origin>()
  useLayoutEffect(() => {
    if (!m) return
    const g = svg.querySelector<SVGGElement>('[data-layer="' + id + '"]')
    const offset = g && layerOrigin(svg, g)
    if (g?.getClientRects().length && offset) locate({ source: svg, id, x: m.x + offset.x, y: m.y + offset.y })
    else locate(undefined)
  }, [svg, m, id, z])
  return m && origin?.source === svg && origin?.id === id ? origin : undefined
}
