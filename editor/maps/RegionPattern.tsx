import { t } from '../../src/i18n/index'
import { PatternSwatches } from '../drawing/PatternFields'
import { TileEditor } from '../drawing/TileEditor'
import { inkAngle, inkPitch, hasColumns, type InkPattern } from '../../src/drawing/pattern-motifs'
import { patternControls } from './pattern-controls'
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
  const { r, min, pick, change } = patternControls(s.m, p, apply)
  return (
    <>
      <h3>
        {t('지역 무늬')}{distinct && <small>{t('여러 무늬')}</small>}
        {(distinct || p) && (
          <button className="ms-link" onClick={() => apply()}>
            {t('무늬 지우기')}
          </button>
        )}
      </h3>
      <PatternSwatches value={p?.kind} onPick={pick} />
      {p && (
        <>
          {p.kind === 'tile' && <TileEditor value={p} radius={r} save={(next) => apply(next)} />}
          <div className="ms-row">
            <Measure
              name={t('무늬 간격')}
              value={p.spacing}
              min={min(p.kind, p)}
              max={Math.max(120, min(p.kind, p))}
              onChange={(v, k) => change('spacing', v, k)}
            />
            <Measure
              name={t('무늬 각도')}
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
                name={t('가로 간격')}
                min={min(p.kind, p)}
                max={Math.max(150, min(p.kind, p))}
                value={inkPitch(p)}
                onChange={(v, k) => change('pitch', v, k)}
              />
            )}
            <Measure
              name={p.kind === 'dots' || p.kind === 'grain' ? t('점 반지름') : t('무늬 굵기')}
              value={p.size ?? 1}
              min={0.05}
              max={20}
              step={0.05}
              onChange={(v, k) => change('size', v, k)}
            />
            <Swatch
              label={t('무늬 색')}
              color={p.color ?? '#111111'}
              change={(color) => apply({ ...p, color }, 'pattern-color')}
            />
          </div>
        </>
      )}
    </>
  )
}
