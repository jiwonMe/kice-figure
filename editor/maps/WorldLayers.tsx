import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { GraticuleControls } from './GraticuleControls'
import { WaterChooser } from './WaterChooser'
import { cameraLat, radial } from '../../src/maps/world-projection'
import type { WorldMapMark, MapWater, MapGrid } from '../../src/maps/world-types'
import type { Studio } from './useMapStudio'
import { Measure, Swatch, Toggle } from './MapInputs'

export function WorldLayers({ s, m }: { s: Studio; m: WorldMapMark }) {
  const change = (patch: Partial<WorldMapMark>, key?: string) => s.change({ ...m, ...patch }, s.ids, key)
  const grid = m.grid
  const style = (patch: Partial<MapGrid>, key?: string) => change({ grid: { ...grid, ...patch } }, key)
  function water(type: 'rivers' | 'lakes') {
    const layer = m[type]
    if (!layer) return
    const name = type === 'rivers' ? t('하천') : t('호수')
    const set = (patch: Partial<MapWater>, key?: string) => change({ [type]: { ...layer, ...patch } }, key)
    const lake = type === 'lakes'
    return (
      <>
        <div className="ms-row ms-water" key={type}>
          <span className="ms-water-title">
            <Swatch
              label={t('{0} 색', name)}
              color={lake ? (layer.fill ?? m.waterFill ?? '#e6e6e6') : (layer.stroke ?? '#666666')}
              change={(v) => set(lake ? { fill: v } : { stroke: v }, type + '-color')}
            />
            {name}
          </span>
          <SearchSelect
            aria-label={t('{0} 표시 범위', name)}
            value={layer.names ? 'choose' : (layer.rank ?? 3)}
            onValueChange={(next) => set(next === 'choose' ? { names: [] } : { rank: +next, names: undefined })}
          >
            <option value={1}>{t('주요')}</option>
            <option value={3}>{t('기본')}</option>
            <option value={6}>{t('상세')}</option>
            <option value={10}>{t('전체')}</option>
            <option value="choose">{t('직접 선택')}</option>
            {layer.rank != null && ![1, 3, 6, 10].includes(layer.rank) && (
              <option value={layer.rank}>{t('{0}등급', layer.rank)}</option>
            )}
          </SearchSelect>
          <Measure
            name={t('{0} 선', name)}
            value={layer.strokeWidth ?? (lake ? (m.strokeWidth ?? 0.65) : 0.65)}
            min={0}
            max={8}
            step={0.05}
            onChange={(strokeWidth, k) => set({ strokeWidth }, k)}
          />
        </div>
        {lake && m.borders && (
          <Toggle checked={!!m.hideLakeBorders} change={(hideLakeBorders) => change({ hideLakeBorders })}>
            {t('호수 안 국경선 숨기기')}
          </Toggle>
        )}
        {layer.names && (
          <WaterChooser m={m} focus={s.lightWater} name={name} type={type} set={(names) => set({ names })} />
        )}
      </>
    )
  }
  return (
    <>
      {radial(m) && (
        <div className="ms-duo">
          <Measure
            name={t('중심 위도')}
            value={cameraLat(m)}
            min={-90}
            max={90}
            unit="°"
            onChange={(centerLatitude, k) => change({ centerLatitude }, k)}
          />
          <Measure
            name={t('중심 경도')}
            value={m.centralMeridian}
            min={-180}
            max={180}
            unit="°"
            onChange={(centralMeridian, k) => change({ centralMeridian }, k)}
          />
        </div>
      )}
      {radial(m) && (
        <Measure
          name={t('표시 반경')}
          value={m.clipAngle ?? (m.projection === 'orthographic' ? 90 : 180)}
          min={1}
          max={m.projection === 'orthographic' ? 90 : 180}
          step={1}
          unit="°"
          onChange={(clipAngle, k) => change({ clipAngle }, k)}
        />
      )}
      <div className="ms-duo">
        <Toggle
          checked={!!grid}
          change={(v) => {
            if (v) s.feature('grid')
            change({ grid: v ? { latitude: 30, longitude: 30 } : undefined })
          }}
        >
          {t('위경선')}
        </Toggle>
        <Toggle checked={m.frame !== false} change={(frame) => change({ frame })}>
          {t('도곽선')}
        </Toggle>
      </div>
      {grid && (
        <>
          <div className="ms-duo">
            {(['latitude', 'longitude'] as const).map((id) => (
              <Measure
                key={id}
                name={id === 'latitude' ? t('위선 간격') : t('경선 간격')}
                value={grid[id] ?? 30}
                min={0}
                max={180}
                step={1}
                unit="°"
                onChange={(v, k) => style({ [id]: v > 0 && v < 1 ? 1 : v }, k)}
              />
            ))}
          </div>
          <div className="ms-row">
            <Toggle checked={!!grid.labels} change={(labels) => style({ labels })}>
              {t('각도 표시')}
            </Toggle>
            <Toggle checked={!!grid.dash} change={(v) => style({ dash: v ? [3, 2] : undefined })}>
              {t('점선')}
            </Toggle>
          </div>
          <div className="ms-row">
            <label>
              <Swatch
                label={t('위경선 색')}
                color={grid.stroke ?? '#888888'}
                change={(stroke) => style({ stroke }, 'grid-ink')}
              />
              {t('위경선')}
            </label>
            <Measure
              name={t('위경선 굵기')}
              min={0}
              max={8}
              step={0.05}
              value={grid.strokeWidth ?? 0.55}
              onChange={(strokeWidth, k) => style({ strokeWidth }, k)}
            />
          </div>
          {grid.labels && (
            <Measure
              name={t('각도 글자')}
              max={80}
              value={grid.fontSize ?? Math.min((m.fontSize ?? 24) * 0.69, 15)}
              onChange={(fontSize, k) => style({ fontSize }, k)}
            />
          )}
          <small>{t('간격을 0°로 두면 해당 방향만 숨깁니다.')}</small>
        </>
      )}
      <GraticuleControls m={m} s={s} />
      <div className="ms-duo">
        <Toggle
          checked={!!m.rivers}
          change={(v) => {
            if (v) s.feature('water')
            change({ rivers: v ? { rank: 3 } : undefined })
          }}
        >
          {t('하천')}
        </Toggle>
        <Toggle
          checked={!!m.lakes}
          change={(v) => {
            if (v) s.feature('water')
            change({ lakes: v ? { rank: 3 } : undefined })
          }}
        >
          {t('호수')}
        </Toggle>
      </div>
      {water('rivers')}
      {water('lakes')}
    </>
  )
}
