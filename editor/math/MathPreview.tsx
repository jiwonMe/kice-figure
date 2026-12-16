import { useLayoutEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import type { MathScene } from '../../src/math/types'
import { MathInk } from './MathInk'

// Mirror just Vega's positioning and clipping groups, at the original
// z-order. The printable layer retains its DOM, bounds and decoded assets.
export function MathPreview({ target, scene }: { target: SVGGElement; scene: MathScene }) {
  const { layer, ink } = useMemo(() => {
    const layer = target.cloneNode(false) as SVGGElement
    layer.removeAttribute('data-layer')
    layer.setAttribute('data-math-preview', '')
    layer.setAttribute('pointer-events', 'none')
    let ink = layer
    const item = target.querySelector(':scope > g')
    for (const group of [item, item?.querySelector(':scope > g')]) {
      if (group) ink = ink.appendChild(group.cloneNode(false) as SVGGElement)
    }
    return { layer, ink }
  }, [target])
  useLayoutEffect(() => {
    const previous = target.style.visibility
    target.after(layer)
    target.style.visibility = 'hidden'
    return () => {
      layer.remove()
      target.style.visibility = previous
    }
  }, [target, layer])
  return createPortal(<MathInk scene={scene} />, ink)
}
