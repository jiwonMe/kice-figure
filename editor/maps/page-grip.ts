import type { MapGripShape } from './map-handles'

export const mapGrip = (
  part: MapGripShape['part'],
  tip: string,
  value: string,
  extra: Partial<MapGripShape> = {},
): MapGripShape => ({
  kind: 'mapGrip',
  part,
  tip,
  value,
  width: 0,
  height: 0,
  angle: 0,
  dx: 0,
  dy: 0,
  ...extra,
})
