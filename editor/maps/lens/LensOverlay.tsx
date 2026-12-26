import { t } from '../../../src/i18n/index'
import { useId } from 'react'
import { koreaPaths, type KoreaMapMark } from '../../../src/maps/korea-map'
import { lensSource, lensMap } from '../../../src/maps/lens/geometry'
import type { Studio } from '../useMapStudio'

export function LensOverlay({ s, m, u }: { s: Studio; m: KoreaMapMark; u: number }) {
  const prefix = useId()
  if (s.tool !== 'select' && s.tool !== 'hand' && s.tool !== 'stamp') return null
  return (
    <>
      {m.lenses?.map((q, i) => {
        const clip = prefix + '-lens-' + i
        const source = lensSource(m, q)
        const color = s.detailIndex === i ? '#0d99ff' : '#0d99ff99'
        const a = q.radius / Math.SQRT2
        const ring = (x: number, y: number, r: number, small: boolean) => (
          <g
            transform={'translate(' + x + ' ' + y + ')'}
            data-ms={small ? 'lensSource' : 'lensMove'}
            data-key={i}
            cursor="move"
          >
            <title>{small ? t('작은 원을 끌어 확대할 지역 변경') : t('테두리를 끌어 확대도 이동')}</title>
            <circle r={r} fill="none" stroke={color} strokeWidth={u} pointerEvents="none" />
            <circle r={r} fill="none" stroke="transparent" strokeWidth={u * 10} pointerEvents="stroke" />
            <g transform={'translate(0 ' + -r + ') scale(' + u + ')'}>
              <circle r={10} fill="transparent" />
              <circle r={6} fill="white" stroke="#0d99ff" strokeWidth={1.5} />
              <path
                fill="none"
                stroke="#0d99ff"
                strokeWidth={1.4}
                d={small ? 'M-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0' : 'M-3 0H3M0-3V3'}
              />
            </g>
          </g>
        )
        return (
          <g key={i} className="ms-lens">
            {source.visible && ring(source.x, source.y, source.radius, true)}
            <circle data-ms="lensPan" data-key={i} cx={q.x} cy={q.y} r={q.radius} fill="transparent" cursor="grab">
              <title>{t('안을 끌어 지역 변경 · 휠로 확대')}</title>
            </circle>
            <g transform={'translate(' + (q.x - q.radius) + ' ' + (q.y - q.radius) + ')'}>
              <defs>
                <clipPath id={clip}>
                  <circle cx={q.radius} cy={q.radius} r={q.radius} />
                </clipPath>
              </defs>
              <g clipPath={'url(#' + clip + ')'} data-ms="lensPan" data-key={i}>
                {koreaPaths(lensMap(m, q)).map((p) => (
                  <path
                    key={p.id}
                    d={p.d}
                    className="ms-zone"
                    data-lens-region={p.id}
                    vectorEffect="non-scaling-stroke"
                    data-active={s.ids.includes(p.id) || undefined}
                    data-highlight={s.hover === p.id || undefined}
                  >
                    <title>{t('{0} · 클릭해 선택 · 끌어 지도 이동', p.name)}</title>
                  </path>
                ))}
              </g>
            </g>
            {ring(q.x, q.y, q.radius, false)}
            {[true, false].map((zoom) => (
              <g
                key={String(zoom)}
                data-ms={zoom ? 'lensZoom' : 'lensRadius'}
                data-key={i}
                cursor={zoom ? 'nesw-resize' : 'nwse-resize'}
                transform={'translate(' + (q.x + a) + ' ' + (q.y + (zoom ? -a : a)) + ') scale(' + u + ')'}
              >
                <title>{zoom ? t('배율 조절 · Shift 0.5배씩') : t('크기 조절 · Alt 배율 고정')}</title>
                <circle r={12} fill="transparent" />
                <circle r={7} fill="white" stroke="#0d99ff" strokeWidth={1.5} />
                <path
                  fill="none"
                  stroke="#0d99ff"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.3}
                  d={
                    zoom
                      ? 'M-4-1a3 3 0 1 0 6 0a3 3 0 1 0-6 0M1 1l3 3M-2-1H0M-1-2V0'
                      : 'M-3-3L3 3M-3 0V-3H0M0 3H3V0'
                  }
                />
              </g>
            ))}
          </g>
        )
      })}
    </>
  )
}
