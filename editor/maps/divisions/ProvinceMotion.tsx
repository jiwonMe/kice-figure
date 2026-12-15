import { useId, useLayoutEffect, useRef } from 'react'
import { worldMap, type WorldMapMark } from '../../../src/maps/world-map'
import { visibleCountries } from '../../../src/maps/world-scope'
import { coarse, paint } from '../map-preview'

/** Dragging a continental map projects thousands of polygons. While the
 * pointer is moving, transform the previous vector layer and use the small
 * basemap for newly exposed space. Always redraw at print detail on release. */
function motion(from: WorldMapMark, to: WorldMapMark) {
  if (from.projection !== to.projection || to.projection === 'conic' || to.enlargements?.length) return
  const ratio = to.scale / from.scale
  const lon = ((from.centralMeridian - to.centralMeridian + 540) % 360) - 180
  const x = to.width / 2 + (to.offsetX ?? 0) + lon * to.scale - ratio * (from.width / 2 + (from.offsetX ?? 0))
  return 'translate(' + x + ' ' + (to.equator - ratio * from.equator) + ') scale(' + ratio + ')'
}
export function ProvinceMotion({ m, quick }: { m: WorldMapMark; quick: boolean }) {
  const prior = useRef<WorldMapMark | undefined>(undefined)
  const base = useRef<SVGGElement>(null)
  const full = useRef<SVGGElement>(null)
  const clip = useId()
  useLayoutEffect(() => {
    const group = full.current!,
      under = base.current!
    if (quick) {
      // No old text or fills from another document should survive a switch.
      const transform = prior.current && motion(prior.current, m)
      const shown = visibleCountries(m)
      const background: WorldMapMark = {
        ...m,
        divisions: undefined,
        include: m.include || m.divisions?.isolate ? shown : undefined,
        exclude: m.include || m.divisions?.isolate ? undefined : m.exclude?.filter((id) => !shown?.includes(id)),
        countries: undefined,
        classes: undefined,
        categories: undefined,
        pins: undefined,
        routes: undefined,
        grid: undefined,
        graticules: undefined,
        enlargements: undefined,
        scaleBar: undefined,
        pinScale: undefined,
        windStyle: undefined,
        pieStyle: undefined,
        zones: undefined,
        rivers: undefined,
        lakes: undefined,
        frame: false,
        equatorLabel: false,
      }
      paint(under, worldMap(background, coarse).marks ?? [])
      group.style.display = transform ? '' : 'none'
      group.setAttribute('transform', transform ?? '')
      return
    }
    prior.current = m
    under.replaceChildren()
    group.style.display = ''
    group.removeAttribute('transform')
    paint(group, worldMap(m).marks ?? [])
  }, [quick, m])
  return (
    <g pointerEvents="none" data-map-layer="true" clipPath={quick ? 'url(#' + clip + ')' : undefined}>
      <defs>
        <clipPath id={clip}>
          <rect width={m.width} height={m.height} />
        </clipPath>
      </defs>
      <g ref={base} />
      <g ref={full} />
    </g>
  )
}
