import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { CoordinateGridControls } from './CoordinateGridControls'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { composeKorea, recomposeKorea } from '../../src/maps/map-compose'
import { ChevronDown, MapPinned, RotateCcw, Ruler, Spline } from 'lucide-react'
import { koreaLayout, type KoreaInset, type KoreaMapMark } from '../../src/maps/korea-map'
import { type WorldMapMark } from '../../src/maps/world-map'
import { RouteControls } from './RouteControls'
import { AreaJoins } from './AreaJoins'
import { BorderControls } from './BorderControls'
import { KoreaRivers } from './KoreaRivers'
import { DivisionStyle } from './DivisionControls'
import { WorldLayers } from './WorldLayers'
import { radial } from '../../src/maps/world-projection'
import { WorldScaleControls } from './WorldScaleControls'
import { defaultBar, resetWorld, fontOf, mapRound } from '../../src/maps/map-edit'
import { insetTitle } from '../../src/maps/korea-geography'
import type { Studio } from './useMapStudio'
import { Toggle, Swatch, Measure } from './MapInputs'

function KoreaExtras({ s, m }: { s: Studio; m: KoreaMapMark }) {
  const layout = koreaLayout(m)
  const islands = s.places.some((p) => p.id === '47' || p.id === '47940')
  const jeju = s.places.some((p) => p.id.startsWith('50'))
  const active = s.places.some((p) => p.id !== '47940' && !p.id.startsWith('50'))
  const change = (patch: Partial<KoreaMapMark>, key?: string) => s.change({ ...m, ...patch }, s.ids, key)
  function inset(areas: KoreaInset['area'][], value: boolean) {
    const kept = (m.insets ?? []).filter((q) => !areas.includes(q.area))
    if (value) {
      const a = Math.min(m.width, m.height)
      for (const area of areas) {
        const big = area === 'jeju'
        const width = mapRound((big ? 0.255 : 0.14) * a)
        const height = mapRound((big ? 0.155 : 0.14) * a)
        const x = mapRound(m.width - width - 0.035 * a)
        const y = mapRound(big ? m.height - height - 0.035 * a : (area === 'ulleung' ? 0.035 : 0.195) * a)
        kept.push({
          area,
          x,
          y,
          width,
          height,
          ...(big ? { mainIsland: true, padding: mapRound(height * 0.13) } : {}),
        })
      }
      s.feature('inset')
    }
    s.change(composeKorea({ ...m, insets: kept }))
  }
  const island = m.insets?.find((q) => q.area === 'jeju')
  const bar = m.scaleBar
  const north = m.peninsula
  const configure = (value: Partial<NonNullable<KoreaMapMark['peninsula']>>, key?: string) =>
    change({ peninsula: { ...north, ...value } }, key)
  return (
    <>
      {north && (
        <section className="ms-peninsula">
          <div className="ms-row">
            <span>{t('군사분계선')}</span>
            <SearchSelect
              aria-label={t('군사분계선')}
              value={north.border ?? 'none'}
              onValueChange={(next) => configure({ border: next as typeof north.border })}
            >
              <option value="none">{t('숨김')}</option>
              <option value="dashed">{t('점선')}</option>
              <option value="solid">{t('실선')}</option>
            </SearchSelect>
          </div>
          {north.border && north.border !== 'none' && (
            <Measure
              name={t('분계선 굵기')}
              min={0.1}
              max={8}
              value={north.strokeWidth ?? m.strokeWidth ?? 0.7}
              onChange={(strokeWidth, k) => configure({ strokeWidth }, k)}
            />
          )}
          <div className="ms-row">
            <span>{t('주변국 해안선')}</span>
            <SearchSelect
              aria-label={t('주변국 해안선')}
              value={north.neighbors ?? 'none'}
              onValueChange={(next) => configure({ neighbors: next as typeof north.neighbors })}
            >
              <option value="none">{t('숨김')}</option>
              <option value="adjacent">{t('접경 지역만')}</option>
              <option value="all">{t('전체')}</option>
            </SearchSelect>
          </div>
          <div className="ms-row">
            <Swatch
              label={t('북부 색')}
              color={north.fill ?? m.landFill ?? '#ffffff'}
              change={(fill) => configure({ fill }, 'north-fill')}
            />
            <button className="ms-field" disabled={!north.fill} onClick={() => configure({ fill: undefined })}>
              {t('육지색으로')}
            </button>
          </div>
          <small>{t('북부는 배경 지도입니다. 지점과 경로를 직접 표시할 수 있습니다.')}</small>
        </section>
      )}
      <Toggle
        checked={m.boundaries !== false}
        change={(on) => change({ boundaries: on ? undefined : false })}
        tip={t('끄면 해안선과 표시한 지점·음영은 남기고 내부 경계선을 숨깁니다')}
      >
        {t('행정구역 경계')}
      </Toggle>
      <Toggle
        checked={!!m.symbolDescriptions}
        change={(symbolDescriptions) => change({ symbolDescriptions })}
        tip={t('SVG의 지역 설명에 실제 지명과 행정 코드를 넣지 않고 인쇄된 기호를 사용합니다. 직접 입력한 글자와 지도 출처는 유지됩니다.')}
      >
        {t('SVG 설명에 지명 숨기기')}
      </Toggle>
      <div className="ms-duo">
        <Toggle
          checked={!!m.outline}
          change={(v) =>
            change({ outline: v ? { strokeWidth: Math.max(1, (m.strokeWidth ?? 0.7) * 2) } : undefined })
          }
        >
          {t('외곽선 강조')}
        </Toggle>
        {m.level !== 'province' && (
          <Toggle
            disabled={m.boundaries === false}
            checked={m.boundaries !== false && !!m.provinceLines}
            change={(v) =>
              change({ provinceLines: v ? { strokeWidth: Math.max(1, (m.strokeWidth ?? 0.7) * 2) } : undefined })
            }
          >
            {t('시도 경계')}
          </Toggle>
        )}
      </div>
      <div className="ms-row">
        <Toggle checked={!!m.frameWidth} change={(on) => change({ frameWidth: on ? 1 : undefined })}>
          {t('도곽선')}
        </Toggle>
        {!!m.frameWidth && (
          <Measure
            name={t('도곽선 굵기')}
            value={m.frameWidth}
            min={0.1}
            max={10}
            onChange={(frameWidth, k) => change({ frameWidth }, k)}
          />
        )}
      </div>
      {m.outline && (
        <Measure
          name={t('외곽선 굵기')}
          value={m.outline.strokeWidth ?? 1.3}
          max={10}
          onChange={(strokeWidth, k) => change({ outline: { ...m.outline, strokeWidth } }, k)}
        />
      )}
      {m.provinceLines && m.level !== 'province' && (
        <Measure
          name={t('시도 경계 굵기')}
          value={m.provinceLines.strokeWidth ?? 1.3}
          max={10}
          onChange={(strokeWidth, k) => change({ provinceLines: { ...m.provinceLines, strokeWidth } }, k)}
        />
      )}
      <div className="ms-row">
        <Toggle
          checked={!!bar}
          change={(on) => {
            if (on) s.feature('scale')
            s.change(recomposeKorea(m, { ...m, scaleBar: on ? defaultBar(m) : undefined }))
          }}
        >
          <Ruler />
          {t('축척')}
        </Toggle>
        {bar && (
          <Measure
            name={t('거리')}
            value={bar.km}
            min={0.001}
            max={5000}
            step={1}
            unit="km"
            onChange={(km, key) => change({ scaleBar: { ...bar, km } }, key)}
          />
        )}
      </div>
      {bar && (
        <div className="ms-row">
          <Measure
            name={t('축척 글자')}
            value={bar.fontSize ?? 15}
            onChange={(fontSize, k) => change({ scaleBar: { ...bar, fontSize } }, k)}
          />
          <Toggle checked={!!bar.compact} change={(compact) => change({ scaleBar: { ...bar, compact } })}>
            {t('축척 거리만 표시')}
          </Toggle>
          <Toggle checked={!!bar.framed} change={(framed) => change({ scaleBar: { ...bar, framed } })}>
            {t('축척 흰 상자')}
          </Toggle>
          <button
            data-ui-hint="" aria-label={t('축척 크기 자동 맞춤')}
            onClick={() => change({ scaleBar: { ...defaultBar(m), framed: bar.framed, compact: bar.compact } })}
          >
            <RotateCcw />
          </button>
        </div>
      )}
      <KoreaRivers s={s} m={m} />
      {active && (islands || jeju) && (
        <>
          <h4>{t('도서 확대 삽도')}</h4>
          <div className="ms-row">
            {islands && (
              <Toggle
                checked={!!m.insets?.some((q) => q.area === 'ulleung' || q.area === 'dokdo')}
                change={(on) => inset(['ulleung', 'dokdo'], on)}
              >
                {t('울릉도 · 독도')}
              </Toggle>
            )}
            {jeju && (
              <Toggle checked={!!m.insets?.some((q) => q.area === 'jeju')} change={(on) => inset(['jeju'], on)}>
                {t('제주도')}
              </Toggle>
            )}
          </div>
          {island && (
            <div className="ms-row">
              <Toggle
                checked={!!island.mainIsland}
                change={(mainIsland) =>
                  change({ insets: m.insets?.map((q) => (q === island ? { ...q, mainIsland } : q)) })
                }
              >
                {t('제주 본섬만')}
              </Toggle>
              <Measure
                name={t('제주 삽도 여백')}
                value={island.padding ?? Math.min(island.width, island.height) * 0.24}
                min={0}
                max={Math.min(island.width, island.height) * 0.48}
                onChange={(padding, k) =>
                  change({ insets: m.insets?.map((q) => (q === island ? { ...q, padding } : q)) }, k)
                }
              />
            </div>
          )}
          {!!m.insets?.length && (
            <small>
              {t('{0}의 테두리를 끌어 위치와 크기를 조절하세요.', m.insets.map((q) => t(insetTitle[q.area])).join(' · '))}
            </small>
          )}
        </>
      )}
      <details className="ms-detail">
        <summary>
          <ChevronDown />
          {t('지도 세부 조정')}
        </summary>
        <Measure
          name={t('가로 거리')}
          value={layout.view.km}
          unit="km"
          max={5000}
          min={0.05}
          onChange={(km, k) => change({ view: { ...layout.view, km } }, k)}
        />
        <Measure
          name={t('회전')}
          value={layout.view.rotation ?? 0}
          min={-180}
          max={180}
          unit="°"
          onChange={(rotation, k) => change({ view: { ...layout.view, rotation } }, k)}
        />
        <Measure
          name={t('경계 단순화')}
          value={m.detail ?? 0.05}
          min={0}
          max={5}
          step={0.05}
          onChange={(detail, k) => change({ detail }, k)}
        />
        <Measure
          name={t('섬 최소 면적')}
          value={m.islandMinKm2 ?? 0}
          min={0}
          max={100}
          unit="km²"
          onChange={(islandMinKm2, k) => change({ islandMinKm2 }, k)}
        />
      </details>
    </>
  )
}
function WorldExtras({ s, m }: { s: Studio; m: WorldMapMark }) {
  const change = (patch: Partial<WorldMapMark>, key?: string) => s.change({ ...m, ...patch }, s.ids, key)
  return (
    <>
      <button
        className="ms-field"
        onClick={() =>
          s.border.open(m.divisions?.isolate && m.divisions.country !== 'world' ? 'divisions' : 'borders')
        }
      >
        <Spline />
        {s.border.solo ? t('주·도와 외곽선 편집') : t('국경선과 해안선 편집')}
      </button>
      <DivisionStyle s={s} m={m} />
      <div className="ms-duo">
        {!s.border.solo && (
          <Toggle checked={!!m.borders} change={(borders) => change({ borders })}>
            {t('국경선')}
          </Toggle>
        )}
        {!radial(m) && m.projection !== 'conic' && (
          <Toggle checked={!!m.equatorLabel} change={(equatorLabel) => change({ equatorLabel })}>
            {t('적도 0°')}
          </Toggle>
        )}
      </div>
      {m.equatorLabel && !radial(m) && m.projection !== 'conic' && (
        <Toggle
          checked={m.equatorSide === 'right'}
          change={(right) => change({ equatorSide: right ? 'right' : 'left' })}
        >
          {t('오른쪽에 0° 표시')}
        </Toggle>
      )}
      {!m.divisions && !s.regions.length && m.borders && <BorderControls s={s} m={m} />}
      {!m.divisions && !s.regions.length && !!m.joins?.length && <AreaJoins s={s} m={m} />}
      <WorldScaleControls s={s} view={m} update={(scaleBar, k) => change({ scaleBar }, k)} />
      <WorldLayers m={m} s={s} />
      <details className="ms-detail">
        <summary>
          <ChevronDown />
          {t('투영 세부 조정')}
        </summary>
        {!radial(m) && (
          <Measure
            name={t('중심 경도')}
            value={m.centralMeridian}
            min={-180}
            max={180}
            unit="°"
            onChange={(centralMeridian, k) => change({ centralMeridian }, k)}
          />
        )}
        <Measure
          name={radial(m) ? t('중심 Y') : t('적도 위치')}
          value={m.equator}
          min={-5000}
          max={5000}
          onChange={(equator, k) => change({ equator }, k)}
        />
        <Measure
          name={t('해안선 단순화')}
          value={m.detail ?? 0.08}
          min={0}
          max={5}
          step={0.02}
          onChange={(detail, k) => change({ detail }, k)}
        />
        <Measure
          name={t('섬 최소 면적')}
          value={m.islandMinArea ?? 0}
          min={0}
          max={250}
          unit="px²"
          step={0.1}
          onChange={(islandMinArea, k) => change({ islandMinArea }, k)}
        />
        <Measure
          name={t('세로 배율')}
          value={m.stretchY ?? 1}
          min={0.2}
          max={4}
          step={0.01}
          onChange={(stretchY, k) => change({ stretchY }, k)}
        />
        {(m.projection ?? 'miller') === 'miller' && (
          <Measure
            name={t('고위도 확대')}
            value={m.millerFactor ?? 0.8}
            min={0.01}
            max={0.99}
            step={0.01}
            onChange={(millerFactor, k) => change({ millerFactor }, k)}
          />
        )}
        {['miller', 'equirectangular', 'mercator'].includes(m.projection ?? 'miller') && (
          <Toggle
            checked={m.seam === 'atlantic'}
            change={(v) =>
              change(
                v
                  ? { seam: 'atlantic', centralMeridian: 160, offsetX: 0, scale: Math.min(m.width / 380, m.scale) }
                  : { seam: undefined },
              )
            }
          >
            {t('대서양에서 대륙 분할 방지')}
          </Toggle>
        )}
        {m.projection === 'conic' && (
          <Measure
            name={t('표준 위선')}
            value={m.parallel ?? 45}
            min={1}
            max={85}
            unit="°"
            onChange={(parallel, k) => change({ parallel }, k)}
          />
        )}
      </details>
    </>
  )
}
export function resetView(s: Studio) {
  s.change(s.m.type === 'koreaMap' ? composeKorea(s.m) : resetWorld(s.m))
}
export function MapAppearance({ s }: { s: Studio }) {
  const { m } = s
  if (m.type === 'worldMap' && coordinateGrid(m)) return <CoordinateGridControls s={s} m={m} />
  return (
    <section className="ms-section ms-style">
      <h3>
        <MapPinned />
        {t('지도 스타일')}
        <button data-ui-hint="" aria-label={t('도곽에 맞추기')} onClick={() => resetView(s)}>
          <RotateCcw />
        </button>
      </h3>
      <div className="ms-row">
        <label>
          <Swatch
            label={t('육지 색')}
            color={m.landFill ?? '#ffffff'}
            change={(landFill) => s.change({ ...m, landFill }, s.ids, 'land')}
          />
          {t('육지')}
        </label>
        {m.type === 'worldMap' && (
          <label>
            <Swatch
              label={t('바다 색')}
              color={m.waterFill ?? '#e6e6e6'}
              change={(waterFill) => s.change({ ...m, waterFill }, s.ids, 'water')}
            />
            {t('바다')}
          </label>
        )}
        <label>
          <Swatch
            label={t('경계 색')}
            color={m.stroke ?? (m.type === 'worldMap' ? '#111111' : '#222222')}
            change={(stroke) => s.change({ ...m, stroke }, s.ids, 'edge')}
          />
          {t('경계')}
        </label>
      </div>
      <div className="ms-duo">
        <Measure
          name={t('선 굵기')}
          min={0}
          max={10}
          value={m.strokeWidth ?? (m.type === 'koreaMap' ? 0.7 : 0.65)}
          onChange={(strokeWidth, k) => s.change({ ...m, strokeWidth }, s.ids, k)}
        />
        <Measure
          name={t('기본 글자')}
          value={fontOf(m)}
          onChange={(fontSize, k) => s.change({ ...m, fontSize }, s.ids, k)}
        />
      </div>
      {m.type === 'koreaMap' ? <KoreaExtras s={s} m={m} /> : <WorldExtras s={s} m={m} />}
      <RouteControls s={s} m={m} />
    </section>
  )
}
