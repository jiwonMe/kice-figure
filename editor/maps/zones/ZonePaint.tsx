import { t } from '../../../src/i18n/index'
import { inkAngle } from '../../../src/drawing/pattern-motifs'
import { coordinateGrid } from '../../../src/maps/coordinate-grid'
import type { MapObject } from '../../../src/maps/map-places'
import { zoneIndices, patchZones, type ZoneSelection, type ZoneStyle } from '../../../src/maps/zones/edit'
import { zoneWidth, zoneFill } from '../../../src/maps/zones/path'
import { PatternSwatches } from '../../drawing/PatternFields'
import { TileEditor } from '../../drawing/TileEditor'
import { PaintField } from '../../properties/PaintField'
import { Numeric } from '../../properties/PropertyControls'
import { SelectControl } from '../../properties/DialFields'
import type { Path, Update } from '../../model'
import { patternControls } from '../pattern-controls'

export function ZonePaint({
  m,
  pick,
  update,
  base,
}: {
  m: MapObject
  pick: ZoneSelection
  update: Update
  base: Path
}) {
  const row = m.zones![pick.zone],
    ids = zoneIndices(pick)
  const mixed = (field: keyof ZoneStyle) =>
    ids.some((i) => JSON.stringify(m.zones![i][field]) !== JSON.stringify(row[field]))
  const patch = (style: ZoneStyle, key?: string) =>
    update([[base, patchZones(m, pick, style)]], key && 'zone-' + ids.join('-') + '-' + key)
  const p = mixed('pattern') ? undefined : row.pattern
  const fields = patternControls(m, p, (pattern, key) =>
    patch(
      {
        pattern,
        ...(pattern && !p && { fill: '#ffffff', feather: undefined }),
        ...(!pattern && p && !mixed('fill') && zoneFill(row) === '#ffffff' && { fill: '#999999' }),
      },
      key,
    ),
  )
  const min = p ? fields.min(p.kind, p) : 0
  return (
    <>
      <SelectControl
        label={t('영역 경계')}
        value={mixed('mode') ? 'mixed' : (row.mode ?? 'curve')}
        options={[
          ...(mixed('mode') ? [{ value: 'mixed', label: t('혼합') }] : []),
          { value: 'curve', label: t('곡선') },
          { value: 'straight', label: t('직선') },
        ]}
        onChange={(v) => {
          if (v === 'curve' || v === 'straight') patch({ mode: v })
        }}
      />
      {!(m.type === 'worldMap' && coordinateGrid(m)) && (
        <SelectControl
          label={t('채울 범위')}
          value={mixed('clip') ? 'mixed' : (row.clip ?? 'land')}
          options={[
            ...(mixed('clip') ? [{ value: 'mixed', label: t('혼합') }] : []),
            { value: 'land', label: t('해안선 안쪽') },
            { value: 'none', label: t('바다 포함') },
          ]}
          onChange={(v) => {
            if (v === 'none' || v === 'land') patch({ clip: v })
          }}
        />
      )}
      <PaintField
        name={t('영역 채우기')}
        mixed={mixed('fill')}
        value={zoneFill(row)}
        change={(fill, key) => patch({ fill: fill === 'none' ? 'transparent' : fill }, key)}
      />
      <Numeric
        name={t('채움 불투명도 (%)')}
        value={Math.round((row.fillOpacity ?? 1) * 100)}
        bounds={[0, 100, 1]}
        chip={mixed('fillOpacity') ? t('혼합') : undefined}
        change={(v, key) => patch({ fillOpacity: v === 100 ? undefined : v / 100 }, key)}
      />
      <PatternSwatches value={p?.kind} onPick={fields.pick} />
      {mixed('pattern') && (
        <p className="science-help">{t('여러 무늬가 섞여 있습니다. 견본을 누르면 모두 같은 무늬로 바뀝니다.')}</p>
      )}
      {p && (
        <>
          {p.kind === 'tile' && <TileEditor value={p} radius={fields.r} save={(pattern) => patch({ pattern })} />}
          <Numeric
            name={t('무늬 간격')}
            value={p.spacing}
            bounds={[min, Math.max(120, min, p.spacing), 0.05]}
            change={(v, k) => fields.change('spacing', v, k)}
          />
          <Numeric
            name={t('무늬 각도')}
            value={inkAngle(p)}
            bounds={[-360, 360, 0.1]}
            change={(v, k) => fields.change('angle', v, k)}
          />
          <PaintField
            name={t('무늬 색')}
            value={p.color ?? '#111111'}
            change={(color, k) => patch({ pattern: { ...p, color } }, k)}
          />
        </>
      )}
      <Numeric
        name={t('영역 번짐')}
        value={row.feather ?? 0}
        bounds={[0, 120, 0.1]}
        chip={mixed('feather') ? t('혼합') : undefined}
        change={(v, key) => patch({ feather: v || undefined }, key)}
      />
      <PaintField
        name={t('영역 외곽선')}
        mixed={mixed('stroke')}
        value={row.stroke ?? '#222222'}
        change={(stroke, key) => patch({ stroke, strokeWidth: stroke === 'none' ? 0 : zoneWidth(row) || 1 }, key)}
      />
      <Numeric
        name={t('외곽 굵기')}
        value={zoneWidth(row)}
        bounds={[0, 120, 0.1]}
        chip={mixed('strokeWidth') ? t('혼합') : undefined}
        change={(strokeWidth, k) => patch({ strokeWidth }, k)}
      />
    </>
  )
}
