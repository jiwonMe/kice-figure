import { memo, useId, useLayoutEffect, useRef } from 'react'
import { koreaMap } from '../../src/maps/korea-map'
import { worldMap } from '../../src/maps/world-map'
import { coarse, paint, type MapMark } from './map-preview'
import { cameraPosition, covers, cylindrical, frameMarks, sameTerrain, vectorSheet, type Anchor, type Sheet } from './vector-camera'

type Props = { m: MapMark; quick: boolean }

// Keep the paths in a single composited layer. Changing individual strokes
// would rasterize the entire coastline on every tick. Redraw at the exact
// projected scale once the wheel gesture settles.
type TerrainProps = Props & { z: number; origin: MapMark; paths: Anchor[] }
export const Terrain = memo(function Terrain({ m, quick, z, origin, paths }: TerrainProps) {
  const key = useId()
  const paper = useRef<SVGGElement>(null), frame = useRef<SVGGElement>(null)
  const ink = useRef<SVGGElement>(null), track = useRef<HTMLDivElement>(null)
  const sheet = useRef<Sheet | undefined>(undefined)
  useLayoutEffect(() => {
    let base = sheet.current
    let camera = base && cameraPosition(base.source, m)
    if (!base || !camera || !covers(base, m, camera) ||
        (!quick && (Math.abs(camera.scale - 1) > 1e-8 || !sameTerrain(base.original, m)))) {
      sheet.current = base = vectorSheet(m)
      camera = cameraPosition(base.source, m)!
      paint(paper.current!, base.paper)
      paint(ink.current!, base.ink)
      const [left, right] = track.current!.querySelectorAll('use')
      left.setAttribute('x', String(-base.source.width))
      right.setAttribute('x', String(base.source.width))
      left.style.display = right.style.display = base.wrap ? '' : 'none'
    }
    // The compositor can retain a standalone SVG when its HTML container
    // scales. Scaling a <g> inside the control SVG re-tessellates every tile.
    const offset = (n: number) => quick && camera.scale === 1
      ? Math.round(n * z * devicePixelRatio) / devicePixelRatio : n * z
    track.current!.style.transform = `translate(${offset(camera.x)}px, ${offset(camera.y)}px) scale(${camera.scale})`
    const fixed = frameMarks(m, origin, paths)
    frame.current!.ownerSVGElement!.style.overflow = fixed.clip ? 'hidden' : 'visible'
    paint(frame.current!, fixed.marks)
  }, [m, quick, z, origin, paths])
  const width = m.type === 'worldMap' && cylindrical(m) ? Math.min(m.width, m.scale * 360) : m.width
  // Zooming out and in can leave a fraction of a device pixel between
  // the two widths. Toggling a zero-width clip can repaint both wrapped
  // copies of the world on WebKit, even though the coast did not change.
  const inset = m.width - width > 1e-8 ? ((m.width - width) / m.width) * 50 : 0
  const viewBox = `0 0 ${m.width} ${m.height}`
  return (
    <div data-map-layer="true" className="ms-terrain" aria-hidden="true">
      <svg viewBox={viewBox}><g ref={paper} /></svg>
      <div style={{ clipPath: inset ? `inset(0 ${inset}%)` : undefined }}>
        <div ref={track} data-map-camera="">
          <svg viewBox={viewBox} overflow="visible">
            <g ref={ink} id={key} />
            <use href={'#' + key} />
            <use href={'#' + key} />
          </svg>
        </div>
      </div>
      <svg viewBox={viewBox}><g ref={frame} /></svg>
    </div>
  )
})

export const MapLayer = memo(function MapLayer({ m, quick }: Props) {
  const g = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    const layer = m.type === 'worldMap' ? worldMap(m, quick ? coarse : undefined) : koreaMap(m)
    paint(g.current!, layer.marks ?? [])
  }, [m, quick])
  return <g ref={g} pointerEvents="none" data-map-layer="true" />
})
