import type { MapZone } from '../../../src/maps/world-types'

export const zoneName = (z: MapZone, i: number) => z.name || '자유 영역 ' + (i + 1)

export function WashDial({ arm, angle }: { arm: number; angle: number }) {
  return (
    <g transform={'rotate(' + -angle + ')'}>
      <path d={'M0,0H' + -arm} className="road-stem" />
      <circle className="road-terminal" cx={-arm} r={2.5} pointerEvents="none" />
      <circle className="handle-target" r={13} fill="transparent" />
      <circle r={9} className="road-cap" />
      <path className="road-chevron" d="M-5,-2.5H5 M-5,0H5 M-5,2.5H5" />
    </g>
  )
}
