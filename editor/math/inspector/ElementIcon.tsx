import {
  Circle,
  CircleDot,
  Diamond,
  Dot,
  FunctionSquare,
  Link2,
  MoveUpRight,
  PaintBucket,
  Pentagon,
  Ruler,
  Slash,
  Type,
  type LucideIcon,
} from 'lucide-react'
import { isFree, pathKinds, pointKinds, type Declaration } from '../../../src/math/source'
import { isRelation } from '../../../src/math/relations/spec'
const icons: Record<string, LucideIcon> = {
  Circle,
  Circumcircle: Circle,
  Incircle: Circle,
  Ellipse: Circle,
  Function: FunctionSquare,
  FunctionGraph: FunctionSquare,
  Text: Type,
  Vector: MoveUpRight,
  FillRegion: PaintBucket,
  Polygon: Pentagon,
  AngleAnnotation: Ruler,
}
export function ElementIcon({ row: q, linked }: { row: Declaration; linked?: boolean }) {
  const point = pointKinds.has(q.kind)
  const Icon = isRelation(q)
    ? Link2
    : point
      ? isFree(q) && !linked
        ? CircleDot
        : Diamond
      : (icons[q.kind] ?? (pathKinds.has(q.kind) ? Slash : Dot))
  return <Icon aria-hidden="true" data-kind={point ? (isFree(q) && !linked ? 'free' : 'bound') : undefined} />
}
