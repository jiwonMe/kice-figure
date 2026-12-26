import { t } from '../../src/i18n/index'
import { districtMap, districtLink } from '../../src/maps/district-view'
import { koreaPaths } from '../../src/maps/korea-map'
import { mapItems, labelBox } from '../../src/maps/map-labels'
import { MapTextInput } from './MapTextInput'
import { styleDistrict } from './district-actions'
import type { Studio } from './useMapStudio'

export function DistrictOverlay({ s, u }: { s: Studio; u: number }) {
  const m = s.m
  if (m.type !== 'koreaMap' || !m.districtView) return null
  const q = m.districtView
  const child = districtMap(m, q)
  const paths = koreaPaths(child)
  const link = districtLink(m, q)?.arrow
  const select = s.tool === 'select' || s.tool === 'stamp'
  return (
    <g className="ms-inset ms-district">
      <rect
        data-ms="inset"
        data-key="district"
        x={q.x}
        y={q.y}
        rx={q.cornerRadius}
        width={q.width}
        height={q.height}
        className="ms-drag-box"
        vectorEffect="non-scaling-stroke"
      >
        <title>{t('확대도 이동')}</title>
      </rect>
      {select && (
        <g transform={`translate(${child.x} ${child.y})`}>
          {paths.map((p) => (
            <path
              key={p.id}
              data-ms="district"
              data-key={p.id}
              className="ms-zone"
              data-active={s.districts.includes(p.id) || undefined}
              d={p.d}
              vectorEffect="non-scaling-stroke"
            >
              <title>{t('{0} · 더블클릭으로 기호 편집', p.name)}</title>
            </path>
          ))}
          {mapItems(child, paths)
            .filter((item) => item.row.label)
            .map((item) => (
              <rect
                key={item.id}
                data-ms="district"
                data-key={item.id}
                className="ms-label-hit"
                {...labelBox(item)}
                vectorEffect="non-scaling-stroke"
              >
                <title>{t('기호 이동 · 더블클릭으로 편집')}</title>
              </rect>
            ))}
        </g>
      )}
      <rect
        data-ms="inset"
        data-key="district"
        x={q.x}
        y={q.y}
        width={q.width}
        height={q.height}
        rx={q.cornerRadius}
        className="ms-edge"
        vectorEffect="non-scaling-stroke"
      >
        <title>{t('테두리를 끌어 확대도 이동')}</title>
      </rect>
      <rect
        x={q.x}
        y={q.y}
        width={q.width}
        height={q.height}
        rx={q.cornerRadius}
        className="ms-ring"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        data-ms="corner"
        data-key="district"
        cx={q.x + q.width}
        cy={q.y + q.height}
        r={4.5 * u}
        vectorEffect="non-scaling-stroke"
      >
        <title>{t('확대도 크기 · Shift 자유 비율')}</title>
      </circle>
      {link && (
        <g
          transform={`translate(${link.end.x} ${link.end.y}) scale(${u})`}
          data-ms="districtDock"
          data-key="district"
          style={{ cursor: 'move' }}
        >
          <path fill="transparent" d="M-9 -9H9V9H-9Z" />
          <path stroke="#0d99ff" strokeWidth={1.5} fill="white" d="M0 -5L5 0L0 5L-5 0Z" />
          <title>{t('테두리를 따라 화살촉 이동 · Shift 가운데 맞춤')}</title>
        </g>
      )}
      {link && (
        <circle
          data-ms="districtBend"
          data-key="district"
          cx={link.grip.x}
          cy={link.grip.y}
          r={4.5 * u}
          style={{ cursor: 'move' }}
          vectorEffect="non-scaling-stroke"
        >
          <title>{t('화살표를 끌어 굽히기 · Shift 직선')}</title>
        </circle>
      )}
    </g>
  )
}

export function DistrictInput({ s, z }: { s: Studio; z: number }) {
  const m = s.m
  if (m.type !== 'koreaMap' || !m.districtView) return null
  const child = districtMap(m, m.districtView)
  const id = s.editId.slice('district:'.length)
  const row = child.regions?.find((r) => r.id === id)
  const p = koreaPaths(child).find((r) => r.id === id)
  if (!p) return null
  return (
    <MapTextInput
      title={t('확대도 기호 편집')}
      original={row?.label ?? ''}
      x={child.x + p.x + (row?.dx ?? 0)}
      y={child.y + p.y + (row?.dy ?? 0)}
      size={row?.fontSize ?? child.fontSize!}
      z={z}
      limit={m.width}
      finishEdit={(label, accept) => {
        if (accept && label !== (row?.label ?? '')) styleDistrict(s, { label: label || undefined }, [id])
        s.edit('')
      }}
    />
  )
}
