import { SearchSelect } from '@/components/ui/search-select'
import { pinCircle } from '../../src/maps/pin-scale'
import { ReadoutControls } from './ReadoutControls'
import { CoordinateControls } from './CoordinateControls'
import { MapPin } from 'lucide-react'
import type { Studio } from './useMapStudio'
import { Measure, Swatch, Toggle } from './MapInputs'
import { fontOf, mapRound } from '../../src/maps/map-edit'
import { pinIndex } from '../../src/maps/map-labels'
import type { MapObject } from '../../src/maps/map-places'
import { mapGlyphs, areaEdges, type MapPin as Pin } from '../../src/maps/world-types'

export const shapeNames = {
  dot: '원',
  ring: '고리',
  capital: '수도',
  square: '사각형',
  diamond: '마름모',
  triangle: '삼각형',
  star: '별',
  none: '글자만',
}
const shapeIcon = {
  dot: '●',
  ring: '○',
  capital: '◉',
  square: '■',
  diamond: '◆',
  triangle: '▲',
  star: '★',
  none: 'T',
}
export const edgeNames = { dashed: '점선', solid: '실선', soft: '부드러운 음영', none: '채우기만' }
type Area = NonNullable<Pin['area']>

export function PointStyle({ s, m }: { s: Studio; m: MapObject }) {
  const point = m.pins![pinIndex(s.points[0])]
  if (!point) return null
  const update = (patch: Partial<Pin> | ((q: Pin) => Partial<Pin>), key?: string) => {
    const pins = m.pins!.map((q, i) =>
      s.points.includes('pin:' + i) ? { ...q, ...(typeof patch === 'function' ? patch(q) : patch) } : q,
    )
    s.change({ ...m, pins }, s.ids, key)
  }
  const area = point.area
  const shape = point.symbol ?? 'dot'
  const defaults = { rx: fontOf(m), ry: fontOf(m) * 0.6 }
  const setArea = (patch: Partial<Area>, key?: string) =>
    update((q) => ({ area: { ...(q.area ?? defaults), ...patch } }), key)
  const edge = area?.edge ?? 'dashed'
  const soft = edge === 'soft'
  const scaled = s.points.some((id) => pinCircle(m.pinScale, m.pins![pinIndex(id)]))
  const hidden = scaled || (!area && shape === 'none')
  return (
    <section className="ms-section">
      <h3>
        <MapPin />
        지점 표시
      </h3>
      {s.points.length === 1 && (
        <div className="ms-duo">
          <Measure
            name="경도"
            min={-180}
            max={180}
            step={m.type === 'koreaMap' ? 0.0001 : 0.01}
            value={point.lon}
            onChange={(lon, k) => update({ lon }, k)}
          />
          <Measure
            name="위도"
            min={-90}
            max={90}
            step={m.type === 'koreaMap' ? 0.0001 : 0.01}
            value={point.lat}
            onChange={(lat, k) => update({ lat }, k)}
          />
        </div>
      )}
      <CoordinateControls s={s} point={point} update={update} />
      <ReadoutControls s={s} point={point} update={update} />
      {!scaled && (
        <div className="ms-segments">
          <button
            aria-pressed={!area}
            onClick={() =>
              update((q) =>
                q.area ? { area: undefined, fill: '#111111', symbol: 'dot', strokeWidth: undefined } : {},
              )
            }
          >
            점
          </button>
          <button
            aria-pressed={!!area}
            onClick={() =>
              update((q) => (q.area ? {} : { area: defaults, fill: 'transparent', strokeWidth: undefined }))
            }
          >
            타원 영역
          </button>
        </div>
      )}
      {scaled ? null : area ? (
        <SearchSelect
          aria-label="영역 표현"
          value={edge}
          onValueChange={(next) => {
            const edge = next as Area['edge']
            update((q) => ({
              area: { ...(q.area ?? defaults), edge },
              ...((edge === 'soft' || edge === 'none') && (!q.area || !q.fill || q.fill === 'transparent')
                ? { fill: edge === 'soft' ? '#777777' : '#bcbcbc' }
                : {}),
              ...(edge === 'soft' && q.haloWidth == null
                ? { haloWidth: mapRound((q.fontSize ?? fontOf(m)) * 0.23) }
                : {}),
            }))
          }}
        >
          {areaEdges.map((edge) => (
            <option value={edge} key={edge}>
              {edgeNames[edge]}
            </option>
          ))}
        </SearchSelect>
      ) : (
        <div className="ms-segments ms-glyphs" role="group" aria-label="지점 모양">
          {mapGlyphs.map((symbol) => (
            <button
              type="button"
              key={symbol}
              aria-label={shapeNames[symbol] + ' 기호'}
              title={shapeNames[symbol]}
              aria-pressed={symbol === shape}
              onClick={() =>
                update((q) => ({
                  symbol,
                  area: undefined,
                  ...(symbol === 'capital'
                    ? { fill: q.symbol === 'ring' || q.area ? '#111111' : q.fill, strokeWidth: undefined }
                    : symbol === 'ring'
                      ? { fill: '#ffffff', strokeWidth: Math.max(1.2, q.strokeWidth ?? 0) }
                      : q.symbol === 'ring' || q.symbol === 'capital' || q.area
                        ? { fill: '#111111', strokeWidth: 0 }
                        : {}),
                  ...(symbol === 'none' && q.dx === 0 && !q.leader ? { dy: 0 } : {}),
                  ...(symbol !== 'none' && q.symbol === 'none' && !q.dy && !q.dx
                    ? { dy: -mapRound((q.fontSize ?? fontOf(m)) * 1.1) }
                    : {}),
                }))
              }
            >
              {shapeIcon[symbol]}
            </button>
          ))}
        </div>
      )}
      {area ? (
        <>
          <div className="ms-duo">
            <Measure name="가로 반경" value={area.rx} max={m.width} onChange={(rx, k) => setArea({ rx }, k)} />
            <Measure name="세로 반경" value={area.ry} max={m.height} onChange={(ry, k) => setArea({ ry }, k)} />
          </div>
          <Toggle
            checked={!!area.underlay}
            change={(underlay) => update((q) => (q.area ? { area: { ...q.area, underlay } } : {}))}
          >
            음영 위에 해안선·국경선
          </Toggle>
          <Measure
            name="회전"
            min={-180}
            max={180}
            value={area.angle ?? 0}
            unit="°"
            onChange={(angle, k) => setArea({ angle }, k)}
          />
        </>
      ) : (
        !hidden && (
          <Measure name="점 반경" value={point.radius ?? 5} onChange={(radius, k) => update({ radius }, k)} />
        )
      )}
      {shape === 'capital' && !area && (
        <Measure
          name="안쪽 점 비율"
          unit="%"
          value={mapRound((point.coreRatio ?? 0.56) * 100)}
          min={0}
          max={100}
          onChange={(v, k) => update({ coreRatio: v / 100 }, k)}
        />
      )}
      {point.leader && !point.card && (
        <>
          <Toggle checked={point.leaderGap !== undefined} change={(v) => update({ leaderGap: v ? 2 : undefined })}>
            글자 폭에 맞춰 지시선 자르기
          </Toggle>
          {point.leaderGap !== undefined && (
            <Measure
              name="지시선과 글자 간격"
              value={point.leaderGap}
              min={0}
              max={80}
              onChange={(leaderGap, k) => update({ leaderGap }, k)}
            />
          )}
        </>
      )}
      {!hidden && (
        <div className="ms-row">
          <Swatch
            label="지점 색"
            color={point.fill ?? (soft ? '#777777' : shape === 'ring' ? '#ffffff' : '#111111')}
            change={(fill) => update({ fill }, 'point-color')}
          />
          {area && !soft && edge !== 'none' && (
            <button className="ms-field" onClick={() => update({ fill: 'transparent' })}>
              비우기
            </button>
          )}
          {soft || edge === 'none' ? (
            <span>{soft ? '중심 색에서 투명하게' : '영역 내부 색'}</span>
          ) : (
            <Measure
              name="기호 선"
              min={0}
              value={
                point.strokeWidth ??
                (area
                  ? 1.8
                  : shape === 'capital'
                    ? mapRound((point.radius ?? 5) * 0.145)
                    : shape === 'ring'
                      ? 1.2
                      : 0)
              }
              onChange={(strokeWidth, k) => update({ strokeWidth }, k)}
            />
          )}
        </div>
      )}
      {s.points.length > 1 && (
        <button
          className="ms-field"
          onClick={() => {
            const ids = s.points.map(pinIndex),
              routes = [...(m.routes ?? [])]
            ids.slice(1).forEach((to, i) => {
              const from = ids[i]
              if (!routes.some((q) => (q.from === from && q.to === to) || (q.from === to && q.to === from)))
                routes.push({ from, to })
            })
            s.feature('route')
            s.change({ ...m, routes })
          }}
        >
          선택 순서로 경로 연결
        </button>
      )}
    </section>
  )
}
