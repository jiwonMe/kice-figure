import { PatternSwatches } from '../drawing/PatternFields'
import { TileEditor } from '../drawing/TileEditor'
import { inkAngle, inkPitch, hasColumns, type InkKind, type InkPattern } from '../../src/drawing/pattern-motifs'
import { minimumMapPitch } from '../../src/maps/map-patterns'
import { fontOf, mapRound } from '../../src/maps/map-edit'
import { Swatch, Measure } from './MapInputs'
import type { Studio } from './useMapStudio'

export function RegionPattern({ s }: { s: Studio }) {
  const first = s.rows.get(s.regions[0])?.pattern
  const distinct = s.regions.some((id) => JSON.stringify(s.rows.get(id)?.pattern) !== JSON.stringify(first))
  const p = distinct ? undefined : first
  return <MapPattern s={s} p={p} distinct={distinct} apply={(pattern, key) => s.style({ pattern }, key)} />
}
export function MapPattern({
  s,
  p,
  apply,
  distinct = false,
}: {
  s: Studio
  p?: InkPattern
  distinct?: boolean
  apply: (p?: InkPattern, key?: string) => void
}) {
  const r = Math.hypot(s.m.width, s.m.height) / 2
  const min = (kind: InkKind, style?: InkPattern) => minimumMapPitch(kind, r, style)
  function pick(kind?: InkKind) {
    if (!kind) return apply()
    if (kind === p?.kind) return
    const u = fontOf(s.m) / 18
    const dots = kind === 'dots' || kind === 'grain'
    const spacing = Math.max(min(kind), mapRound((kind === 'tile' ? 24 : dots ? 5 : 7) * u))
    apply({ kind, spacing, size: mapRound(Math.max(0.1, (dots ? 0.8 : 1) * u)), color: p?.color ?? '#111111' })
  }
  function change(field: keyof InkPattern, n: number, key?: string) {
    if (!p) return
    const next = { ...p, [field]: n }
    const limit = min(next.kind, next)
    next.spacing = Math.max(next.spacing, limit)
    if (next.pitch && hasColumns(next.kind)) next.pitch = Math.max(next.pitch, limit)
    apply(next, key)
  }
  return (
    <>
      <h3>
        지역 무늬{distinct && <small>여러 무늬</small>}
        {(distinct || p) && (
          <button className="ms-link" onClick={() => apply()}>
            무늬 지우기
          </button>
        )}
      </h3>
      <PatternSwatches value={p?.kind} onPick={pick} />
      {p && (
        <>
          {p.kind === 'tile' && <TileEditor value={p} radius={r} save={(next) => apply(next)} />}
          <div className="ms-row">
            <Measure
              name="무늬 간격"
              value={p.spacing}
              min={min(p.kind, p)}
              max={Math.max(120, min(p.kind, p))}
              onChange={(v, k) => change('spacing', v, k)}
            />
            <Measure
              name="무늬 각도"
              value={inkAngle(p)}
              min={-360}
              max={360}
              unit="°"
              onChange={(v, k) => change('angle', v, k)}
            />
          </div>
          <div className="ms-row">
            {hasColumns(p.kind) && (
              <Measure
                name="가로 간격"
                min={min(p.kind, p)}
                max={Math.max(150, min(p.kind, p))}
                value={inkPitch(p)}
                onChange={(v, k) => change('pitch', v, k)}
              />
            )}
            <Measure
              name={p.kind === 'dots' || p.kind === 'grain' ? '점 반지름' : '무늬 굵기'}
              value={p.size ?? 1}
              min={0.05}
              max={20}
              step={0.05}
              onChange={(v, k) => change('size', v, k)}
            />
            <Swatch
              label="무늬 색"
              color={p.color ?? '#111111'}
              change={(color) => apply({ ...p, color }, 'pattern-color')}
            />
          </div>
        </>
      )}
    </>
  )
}
