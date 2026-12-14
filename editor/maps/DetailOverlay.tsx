import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { onGlobe } from '../../src/maps/world-projection'
import { ScaleOverlay } from './ScaleOverlay'
import { detailMap, visibleSource, type DetailBox } from '../../src/maps/world-enlargement'
import { labelBox } from '../../src/maps/map-labels'
import type { Studio } from './useMapStudio'
import { detailItems } from './detail-items'

function Edges({ box, index, source, u }: { box: DetailBox; index: number; source?: boolean; u: number }) {
  const { x, y, width: w, height: h } = box
  const a = Math.min(7 * u, w / 3, h / 3)
  const b = source ? 'detailSource' : 'detailWindow'
  return (
    <>
      <rect
        {...{ x, y, width: w, height: h }}
        className="ms-edge"
        vectorEffect="non-scaling-stroke"
        data-key={index}
        data-ms={b}
      >
        <title>{source ? '확대 범위 이동' : '확대도 위치 이동'} · Shift 방향 고정</title>
      </rect>
      <path
        pointerEvents="none"
        d={`M${x} ${y + a}v${-a}h${a}M${x + w - a} ${y}h${a}v${a}M${x} ${y + h - a}v${a}h${a}M${x + w - a} ${y + h}h${a}v${-a}`}
        fill="none"
        stroke="var(--ms-accent,#0d99ff)"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
      />
      <g
        transform={`translate(${x + w} ${y + h}) scale(${u})`}
        data-key={index}
        data-ms={source ? 'detailZoom' : 'detailCorner'}
        cursor="nwse-resize"
      >
        <title>{source ? '표시 범위 크기 · 중심 고정' : '확대도 크기 · Shift 비율 해제'}</title>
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
        return box ? <Edges source key={i} box={box} index={i} u={u} /> : null
      })}
      {m.enlargements.map((q, i) => {
        if (!onGlobe(m, q.lon, q.lat)) return null
        const { x, y, width, height } = q
        return (
          <g data-detail={i} key={i} className="ms-detail-view">
            <rect
              {...{ x, y, width, height }}
              data-ms="detailPan"
              data-key={i}
              fill="transparent"
              cursor={s.tool === 'select' ? 'grab' : 'crosshair'}
            >
              <title>안쪽 드래그로 지역 이동 · 휠로 배율 조절</title>
            </rect>
            {detailItems(m, i).map((t) => {
              const active = s.ids.includes(t.id) || s.hover === t.id
              return (
                <g key={t.id}>
                  <circle
                    cx={t.x}
                    cy={t.y}
                    r={Math.max(7 * u, (t.pin?.radius ?? 5) + u * 3)}
                    data-ms="point"
                    data-key={t.id}
                    className="ms-point"
                    data-active={active || undefined}
                    vectorEffect="non-scaling-stroke"
                  />
                  {(t.row.label || t.row.card) && (
                    <rect
                      {...labelBox(t)}
                      data-ms="label"
                      data-key={t.id}
                      className="ms-label-hit"
                      data-active={active || undefined}
                      vectorEffect="non-scaling-stroke"
                    >
                      <title>끌어서 기호 이동 · 두 번 클릭해 편집</title>
                    </rect>
                  )}
                </g>
              )
            })}
            {q.scaleBar && <ScaleOverlay m={detailMap(m, q)} u={u} x={x} y={y} />}
            <Edges index={i} box={q} u={u} />
          </g>
        )
      })}
    </>
  )
}
