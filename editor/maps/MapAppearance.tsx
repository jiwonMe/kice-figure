import { composeKorea, recomposeKorea } from '../../src/maps/map-compose'
import { ChevronDown, MapPinned, RotateCcw, Route, Ruler, X } from 'lucide-react'
import { koreaLayout, type KoreaInset, type KoreaMapMark } from '../../src/maps/korea-map'
import { type WorldMapMark } from '../../src/maps/world-map'
import { WorldLayers } from './WorldLayers'
import { radial } from '../../src/maps/world-projection'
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
        kept.push({ area, x, y, width, height })
      }
      s.feature('inset')
    }
    s.change(composeKorea({ ...m, insets: kept }))
  }
  const bar = m.scaleBar
  return (
    <>
      <div className="ms-duo">
        <Toggle
          checked={!!m.outline}
          change={(v) =>
            change({ outline: v ? { strokeWidth: Math.max(1, (m.strokeWidth ?? 0.7) * 2) } : undefined })
          }
        >
          외곽선 강조
        </Toggle>
        {m.level !== 'province' && (
          <Toggle
            checked={!!m.provinceLines}
            change={(v) =>
              change({ provinceLines: v ? { strokeWidth: Math.max(1, (m.strokeWidth ?? 0.7) * 2) } : undefined })
            }
          >
            시도 경계
          </Toggle>
        )}
      </div>
      {m.outline && (
        <Measure
          name="외곽선 굵기"
          value={m.outline.strokeWidth ?? 1.3}
          max={10}
          onChange={(strokeWidth, k) => change({ outline: { ...m.outline, strokeWidth } }, k)}
        />
      )}
      {m.provinceLines && m.level !== 'province' && (
        <Measure
          name="시도 경계 굵기"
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
          축척
        </Toggle>
        {bar && (
          <Measure
            name="거리"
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
            name="축척 글자"
            value={bar.fontSize ?? 15}
            onChange={(fontSize, k) => change({ scaleBar: { ...bar, fontSize } }, k)}
          />
          <button title="축척 크기 자동 맞춤" onClick={() => change({ scaleBar: defaultBar(m) })}>
            <RotateCcw />
          </button>
        </div>
      )}
      {active && (islands || jeju) && (
        <>
          <h4>도서 확대 삽도</h4>
          <div className="ms-row">
            {islands && (
              <Toggle
                checked={!!m.insets?.some((q) => q.area === 'ulleung' || q.area === 'dokdo')}
                change={(on) => inset(['ulleung', 'dokdo'], on)}
              >
                울릉도 · 독도
              </Toggle>
            )}
            {jeju && (
              <Toggle checked={!!m.insets?.some((q) => q.area === 'jeju')} change={(on) => inset(['jeju'], on)}>
                제주도
              </Toggle>
            )}
          </div>
          {!!m.insets?.length && (
            <small>
              {m.insets.map((q) => insetTitle[q.area]).join(' · ')}의 테두리를 끌어 위치와 크기를 조절하세요.
            </small>
          )}
        </>
      )}
      <details className="ms-detail">
        <summary>
          <ChevronDown />
          지도 세부 조정
        </summary>
        <Measure
          name="가로 거리"
          value={layout.view.km}
          unit="km"
          max={5000}
          min={0.05}
          onChange={(km, k) => change({ view: { ...layout.view, km } }, k)}
        />
        <Measure
          name="회전"
          value={layout.view.rotation ?? 0}
          min={-180}
          max={180}
          unit="°"
          onChange={(rotation, k) => change({ view: { ...layout.view, rotation } }, k)}
        />
        <Measure
          name="경계 단순화"
          value={m.detail ?? 0.05}
          min={0}
          max={5}
          step={0.05}
          onChange={(detail, k) => change({ detail }, k)}
        />
        <Measure
          name="섬 최소 면적"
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
      <div className="ms-duo">
        <Toggle checked={!!m.borders} change={(borders) => change({ borders })}>
          국경선
        </Toggle>
        {!radial(m) && m.projection !== 'conic' && (
          <Toggle checked={!!m.equatorLabel} change={(equatorLabel) => change({ equatorLabel })}>
            적도 0°
          </Toggle>
        )}
      </div>
      <WorldLayers m={m} s={s} />
      <details className="ms-detail">
        <summary>
          <ChevronDown />
          투영 세부 조정
        </summary>
        {!radial(m) && (
          <Measure
            name="중심 경도"
            value={m.centralMeridian}
            min={-180}
            max={180}
            unit="°"
            onChange={(centralMeridian, k) => change({ centralMeridian }, k)}
          />
        )}
        <Measure
          name={radial(m) ? '중심 Y' : '적도 위치'}
          value={m.equator}
          min={-5000}
          max={5000}
          onChange={(equator, k) => change({ equator }, k)}
        />
        <Measure
          name="해안선 단순화"
          value={m.detail ?? 0.08}
          min={0}
          max={5}
          step={0.02}
          onChange={(detail, k) => change({ detail }, k)}
        />
        <Measure
          name="섬 최소 면적"
          value={m.islandMinArea ?? 0}
          min={0}
          max={250}
          unit="px²"
          step={0.1}
          onChange={(islandMinArea, k) => change({ islandMinArea }, k)}
        />
        <Measure
          name="세로 배율"
          value={m.stretchY ?? 1}
          min={0.2}
          max={4}
          step={0.01}
          onChange={(stretchY, k) => change({ stretchY }, k)}
        />
        {(m.projection ?? 'miller') === 'miller' && (
          <Measure
            name="고위도 확대"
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
            대서양에서 대륙 분할 방지
          </Toggle>
        )}
        {m.projection === 'conic' && (
          <Measure
            name="표준 위선"
            value={m.parallel ?? 45}
            min={1}
            max={85}
            unit="°"
            onChange={(parallel, k) => change({ parallel }, k)}
          />
        )}
      </details>
      {!!m.routes?.length && (
        <details className="ms-detail" open>
          <summary>
            <Route />
            경로 {m.routes.length}개
          </summary>
          {m.routes.map((route, i) => (
            <div key={i} className="ms-row">
              <Swatch
                label={'경로 ' + (i + 1) + ' 색'}
                color={route.stroke ?? m.stroke ?? '#111111'}
                change={(stroke) => change({ routes: m.routes!.with(i, { ...route, stroke }) }, 'line' + i)}
              />
              <span>
                {m.pins?.[route.from]?.label || route.from + 1} → {m.pins?.[route.to]?.label || route.to + 1}
              </span>
              <Measure
                name="굵기"
                value={route.strokeWidth ?? 1.5}
                onChange={(strokeWidth, k) => change({ routes: m.routes!.with(i, { ...route, strokeWidth }) }, k)}
              />
              <button
                title={'경로 ' + (i + 1) + ' 삭제'}
                onClick={() => change({ routes: m.routes!.filter((_, j) => j !== i) })}
              >
                <X />
              </button>
            </div>
          ))}
        </details>
      )}
    </>
  )
}
export function resetView(s: Studio) {
  s.change(s.m.type === 'koreaMap' ? composeKorea(s.m) : resetWorld(s.m))
}
export function MapAppearance({ s }: { s: Studio }) {
  const { m } = s
  return (
    <section className="ms-section ms-style">
      <h3>
        <MapPinned />
        지도 스타일
        <button title="도곽에 맞추기" onClick={() => resetView(s)}>
          <RotateCcw />
        </button>
      </h3>
      <div className="ms-row">
        <label>
          <Swatch
            label="육지 색"
            color={m.landFill ?? '#ffffff'}
            change={(landFill) => s.change({ ...m, landFill }, s.ids, 'land')}
          />
          육지
        </label>
        {m.type === 'worldMap' && (
          <label>
            <Swatch
              label="바다 색"
              color={m.waterFill ?? '#e6e6e6'}
              change={(waterFill) => s.change({ ...m, waterFill }, s.ids, 'water')}
            />
            바다
          </label>
        )}
        <label>
          <Swatch
            label="경계 색"
            color={m.stroke ?? (m.type === 'worldMap' ? '#111111' : '#222222')}
            change={(stroke) => s.change({ ...m, stroke }, s.ids, 'edge')}
          />
          경계
        </label>
      </div>
      <div className="ms-duo">
        <Measure
          name="선 굵기"
          min={0}
          max={10}
          value={m.strokeWidth ?? (m.type === 'koreaMap' ? 0.7 : 0.65)}
          onChange={(strokeWidth, k) => s.change({ ...m, strokeWidth }, s.ids, k)}
        />
        <Measure
          name="기본 글자"
          value={fontOf(m)}
          onChange={(fontSize, k) => s.change({ ...m, fontSize }, s.ids, k)}
        />
      </div>
      {m.type === 'koreaMap' ? <KoreaExtras s={s} m={m} /> : <WorldExtras s={s} m={m} />}
    </section>
  )
}
