import { t as tr } from '../../src/i18n/index'
import { isPiece, makePiece, placePiece, type Assembly } from '../../src/apparatus/piece-compose'
import { apparatusLayout } from '../../src/apparatus/apparatus-geometry'
import { glassLayout } from '../../src/apparatus/glass-geometry'
import { node, type Document } from '../model'
import { Badge } from '../canvas/GripPrimitives'
type Point = { x: number; y: number }
export type DropPlan = {
  hint: string
  origin: Point
  outline: string
  target?: Point
  base?: Point
  edit?: { mark: Assembly; key: string }
}
export function planPiece(
  doc: Document,
  svg: SVGSVGElement,
  id: string,
  key: string | undefined,
  at: Point,
  z: number,
  unit: number,
  free: boolean,
  separate: boolean,
): DropPlan | undefined {
  if (!key || !isPiece(key)) return
  const m = id ? node(doc, id) : undefined
  if (!separate && (m?.type === 'glassware' || m?.type === 'apparatusScene')) {
    const element = svg.querySelector<SVGGElement>('[data-layer="' + id + '"]')
    const t = element?.getScreenCTM(),
      b = svg.getBoundingClientRect()
    if (t && element?.getClientRects().length) {
      const origin = { x: m.x + (t.e - b.left) / z, y: m.y + (t.f - b.top) / z }
      const result = placePiece(m as Assembly, key, { x: at.x - origin.x, y: at.y - origin.y }, z, free)
      if (result) {
        const { next, key, hint, outline, base, target } = result
        return { hint, origin, outline, base, target, edit: { mark: next, key } }
      }
    }
  }
  const piece = makePiece(key, 0, 0, unit)
  const outline =
    piece.type === 'glassware' ? glassLayout(piece).vessels[0].outline : apparatusLayout(piece).units[0].outline
  return { hint: tr('새 레이어'), origin: at, outline }
}
export function PieceDrop({ plan, at, z, width }: { plan: DropPlan; at: Point; z: number; width: number }) {
  const { origin, outline, base, target, hint, edit } = plan
  return (
    <g className="assembly-preview">
      <g transform={'scale(' + z + ') translate(' + origin.x + ' ' + origin.y + ')'} stroke="currentColor">
        <path d={outline} strokeWidth={1.6 / z} fill="currentColor" fillOpacity=".14" />
        {target && base && (
          <>
            <line
              x1={target.x}
              x2={base.x}
              y1={target.y}
              y2={base.y}
              strokeWidth={1.4 / z}
              strokeDasharray={3 / z + ' ' + 2 / z}
            />
            <circle cx={target.x} cy={target.y} r={5 / z} strokeWidth={2 / z} fill="white" />
            <circle cx={base.x} cy={base.y} r={3 / z} fill="currentColor" />
          </>
        )}
      </g>
      <Badge
        x={at.x}
        y={Math.max(13, at.y - 39)}
        limit={width}
        kind="readout"
        text={hint + (edit ? tr(' · Alt 새 레이어') : '')}
      />
    </g>
  )
}
