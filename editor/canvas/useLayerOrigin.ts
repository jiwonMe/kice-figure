import { useLayoutEffect, useState } from 'react'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'

type Origin = Point & { source: SVGSVGElement; id: string }
export function useLayerOrigin(m: Point | undefined, id: string, svg: SVGSVGElement, z: number) {
  const [origin, locate] = useState<Origin>()
  useLayoutEffect(() => {
    if (!m) return
    const g = svg.querySelector<SVGGElement>('[data-layer="' + id + '"]')
    const matrix = g?.getScreenCTM(),
      rect = svg.getBoundingClientRect()
    if (g?.getClientRects().length && matrix)
      locate({ source: svg, id, x: m.x + (matrix.e - rect.left) / z, y: m.y + (matrix.f - rect.top) / z })
    else locate(undefined)
  }, [svg, m, id, z])
  return m && origin?.source === svg && origin?.id === id ? origin : undefined
}
