import { t } from '../../src/i18n/index'
import { cornerOf, radiusHandle } from '../../src/maps/enlargement-frame'
import type { MapEnlargement } from '../../src/maps/world-types'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { onGlobe } from '../../src/maps/world-projection'
import { ScaleOverlay } from './ScaleOverlay'
import { detailMap, visibleSource, type DetailBox } from '../../src/maps/world-enlargement'
import { Markers } from './MapOverlay'
import type { Studio } from './useMapStudio'
import { detailItems } from './detail-items'

function Edges({
  box,
  index,
  source,
  u,
  view,
}: {
  box: DetailBox
  index: number
  source?: boolean
  u: number
  view: MapEnlargement
}) {
  const { x, y, width: w, height: h } = box
  const a = Math.min(7 * u, w / 3, h / 3)
  const b = source ? 'detailSource' : 'detailWindow'
  if (source && view.sourceDot && view.sourceFrame !== false) {
    return (
      <g data-key={index} data-ms="detailSource" cursor="move" transform={`translate(${x + w / 2} ${y + h / 2})`}>
        <title>{t('확대 중심 이동 · Shift 방향 고정')}</title>
        <circle r={Math.max(10 * u, view.sourceDot + 4 * u)} fill="transparent" />
        <circle r={view.sourceDot + 3.5 * u} className="ms-ring" />
        <path
          stroke="#0d99ff"
          fill="none"
          strokeWidth={1.4}
          transform={`scale(${u})`}
          d="M0 -11V-6M0 11V6M-11 0H-6M11 0H6"
          pointerEvents="none"
        />
      </g>
    )
  }
  const radius = source ? 0 : cornerOf(view)
  const grip = radiusHandle(view, u)
  return (
    <>
      <rect
        {...{ x, y, width: w, height: h }}
        rx={radius}
        className="ms-edge"
        vectorEffect="non-scaling-stroke"
        data-key={index}
        data-ms={b}
      >
        <title>{t('{0} · Shift 방향 고정', source ? t('확대 범위 이동') : t('확대도 위치 이동'))}</title>
      </rect>
      {radius ? (
        <rect x={x} y={y} width={w} height={h} rx={radius} className="ms-ring" />
      ) : (
        <path
          pointerEvents="none"
          d={`M${x} ${y + a}v${-a}h${a}M${x + w - a} ${y}h${a}v${a}M${x} ${y + h - a}v${a}h${a}M${x + w - a} ${y + h}h${a}v${-a}`}
          fill="none"
          stroke="var(--ms-accent,#0d99ff)"
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {!source && (
        <g
          transform={`translate(${grip.x} ${grip.y}) scale(${u})`}
          data-key={index}
          data-ms="detailRound"
          cursor="nwse-resize"
        >
          <title>{t('모서리 반경 · Shift 4단위 맞춤')}</title>
          <circle r={9} fill="transparent" />
          <path d="M-6 1Q-6 -6 1 -6" fill="none" stroke="#0d99ff" strokeWidth="1.7" />
          <circle r={3.4} fill="white" stroke="#0d99ff" strokeWidth="1.6" />
        </g>
      )}
      <g
        transform={`translate(${x + w} ${y + h}) scale(${u})`}
        data-key={index}
        data-ms={source ? 'detailZoom' : 'detailCorner'}
        cursor="nwse-resize"
      >
        <title>{source ? t('표시 범위 크기 · 중심 고정') : t('확대도 크기 · Shift 비율 해제')}</title>
        <circle r={10} fill="transparent" />
        {source ? (
          <>
            <circle r="4.3" className="ms-ring" />
            <path d="M3 3L8 8" stroke="#0d99ff" strokeWidth="2" />
          </>
        ) : (
          <path d="M-6 3H3V-6M-3 7H7V-3" fill="none" stroke="#0d99ff" strokeWidth="2" />
        )}
      </g>
    </>
  )
}
export function DetailOverlay({ s, u }: { s: Studio; u: number }) {
  const { m } = s
  if (m.type !== 'worldMap' || coordinateGrid(m) || !m.enlargements?.length) return null
  return (
    <>
      {m.enlargements.map((q, i) => {
        const box = visibleSource(m, q)
        return box ? <Edges view={q} source key={i} box={box} index={i} u={u} /> : null
      })}
      {m.enlargements.map((q, i) => {
        if (!onGlobe(m, q.lon, q.lat)) return null
        const { x, y, width, height } = q
        return (
          <g data-detail={i} key={i} className="ms-detail-view">
            <rect
              {...{ x, y, width, height }}
              rx={cornerOf(q)}
              data-ms="detailPan"
              data-key={i}
              fill="transparent"
              cursor={s.tool === 'select' ? 'grab' : 'crosshair'}
            >
              <title>{t('안쪽 드래그로 지역 이동 · 휠로 배율 조절')}</title>
            </rect>
            <Markers s={s} items={detailItems(m, i)} u={u} />
            {q.scaleBar && <ScaleOverlay m={detailMap(m, q)} u={u} x={x} y={y} />}
            <Edges view={q} index={i} box={q} u={u} />
          </g>
        )
      })}
    </>
  )
}
