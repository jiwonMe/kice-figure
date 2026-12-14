import { radialControl, circleFill, readLights } from '../../src/math/lighting'
import { labelPt, lineWidth, pointSize } from '../../src/math/dials'
import type { Handle } from '../../src/math/manipulate'
import type { Source } from '../../src/math/source'
import type { Vec } from '../../src/math/types'

const format = (value: number) => String(+value.toFixed(3))
const degrees = (radians: number) => format((radians * 180) / Math.PI) + '°'

/** The pointer can be on an offset handle. Always report the printable
 * position of the controlled feature, not the screen position of its grip. */
export function seedReadout(p: Vec) {
  return '음영 X ' + format(p.x) + ' · Y ' + format(p.y)
}
export function gripReadout(s: Source, { id, part }: Handle) {
  const row = s.byId.get(id)
  if (!row) return ''
  const f = row.fields
  switch (part) {
    case 'direction':
      return degrees(Math.atan2(+f.uy, +f.ux))
    case 'depth':
      return '깊이 Y ' + format(+f.y)
    case 'labelSize':
      return format(labelPt(s, row)) + ' pt'
    case 'pointSize':
      return '점 크기 ' + format(pointSize(s, row))
    case 'lineWidth':
      return '선 굵기 ' + format(lineWidth(s, row))
    case 'radius':
      return 'r ' + format(radialControl(s, row)?.value ?? +f.radius)
    case 'angle':
      return '각 표시 ' + format(+f.radius)
    case 'azimuth':
      return format(+f.azimuth) + '° · ' + format(+f.elevation) + '°'
    case 'lightFocus':
    case 'lightRadius': {
      const fill = circleFill(s, id)
      const light = fill && readLights(s).get(fill.id)
      if (!light) return ''
      return part === 'lightFocus'
        ? '명암 위치 ' + format(light.x * 100) + '% · ' + format(light.y * 100) + '%'
        : '명암 반경 ' + format(light.radius * 100) + '%'
    }
    case 'point':
      if (row.kind === 'Point3D') return 'X ' + format(+f.x) + ' · Z ' + format(+f.z)
      if (f.offset != null && Number.isFinite(+f.offset)) return '거리 ' + format(+f.offset)
      switch (row.kind) {
        case 'PointOnPath':
          return 't = ' + format(+f.t)
        case 'ArcEnd':
          return degrees(+f.angle)
        case 'Division':
          return format(+f.m) + ' ∶ ' + format(+f.n)
        case 'RotatePoint':
          return format(+f.angle) + '°'
        case 'DilatePoint':
          return '× ' + format(+f.factor)
      }
  }
  return ''
}
