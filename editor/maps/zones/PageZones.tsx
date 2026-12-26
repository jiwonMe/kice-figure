import { t as tr } from '../../../src/i18n/index'
import {
  BringToFront,
  SendToBack,
  CornerDownRight,
  List,
  Pentagon,
  Plus,
  Spline,
  Waves,
  MapPinPlus,
} from 'lucide-react'
import { useMaps } from '../MapProvider'
import { DropdownMenuItem } from '../../components/ui/dropdown-menu'
import type { SelectionTools } from '../../canvas/useSelection'
import { InspectorText, Section, Numeric } from '../../properties/PropertyControls'
import { SelectControl } from '../../properties/DialFields'
import { markPath, type Path, type Update } from '../../model'
import { coordinateGrid } from '../../../src/maps/coordinate-grid'
import { setVertices, patchZones, zoneCorners } from '../../../src/maps/zones/edit'
import { zonePartOf, zoneKey } from '../../../src/maps/zones/parts'
import type { MapObject } from '../../../src/maps/map-places'
import { zoneName } from './ZoneGlyphs'
import { ZonePaint } from './ZonePaint'

export function ZoneMenu({ tools: t }: { tools: SelectionTools }) {
  const { zone, atlas, editZone } = t
  if (!zone || !atlas?.zones) return null
  const row = atlas.zones[zone.zone]
  const point = t.menu?.local
  const vertices = zone.points.length > 0
  const corner = vertices && zone.points.every((i) => row.vertices[i]?.corner)
  return (
    <>
      {point && !zone.others?.length && (
        <DropdownMenuItem onSelect={() => editZone('insert', point)}>
          <MapPinPlus />
          {tr('여기에 꼭짓점 추가')}
        </DropdownMenuItem>
      )}
      {vertices && (
        <>
          <DropdownMenuItem onSelect={() => editZone('corner')}>
            {corner ? <Spline /> : <CornerDownRight />}
            {corner ? tr('부드러운 점으로') : tr('모서리로')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => editZone('whole')}>
            <Pentagon />
            {tr('영역 전체 선택')}
          </DropdownMenuItem>
        </>
      )}
      {!zone.others?.length && (
        <DropdownMenuItem onSelect={() => editZone('select')}>
          <List />{tr('이 영역의 꼭짓점 모두 선택')}
        </DropdownMenuItem>
      )}
      {!(atlas.type === 'worldMap' && coordinateGrid(atlas)) && (
        <DropdownMenuItem onSelect={() => editZone('clip')}>
          <Waves />
          {row.clip === 'none' ? tr('해안선에 맞춰 육지만 채우기') : tr('바다까지 채우기')}
        </DropdownMenuItem>
      )}
      {!zone.others?.length && (
        <>
          {zone.zone + 1 < atlas.zones.length && (
            <DropdownMenuItem onSelect={() => editZone('up')}>
              <BringToFront />{tr('한 영역 앞으로')}
            </DropdownMenuItem>
          )}
          {zone.zone > 0 && (
            <DropdownMenuItem onSelect={() => editZone('down')}>
              <SendToBack />{tr('한 영역 뒤로')}
            </DropdownMenuItem>
          )}
        </>
      )}
    </>
  )
}

export function ZoneBatch({ tools: t, update }: { tools: SelectionTools; update: Update }) {
  const { zone, atlas, editZone } = t
  if (!zone || !atlas) return null
  const row = atlas.zones![zone.zone]
  const corner = zone.points.every((i) => row.vertices[i]?.corner)
  return zone.points.length ? (
    <Section name={tr('꼭짓점 {0}개', zone.points.length)} summary={zoneName(row, zone.zone)}>
      <p className="science-help">{zoneName(row, zone.zone)}</p>
      <div className="science-row">
        <button onClick={() => editZone('corner')}>
          {corner ? <Spline /> : <CornerDownRight />}
          {corner ? tr('부드럽게') : tr('모서리로')}
        </button>
        <button onClick={() => editZone('whole')}>
          <Pentagon />
          {tr('영역 전체')}
        </button>
      </div>
      {row.vertices.length - zone.points.length < 3 && <p>{tr('영역을 유지하려면 꼭짓점이 3개 이상 남아야 합니다.')}</p>}
    </Section>
  ) : (
    <Section name={tr('선택한 영역의 스타일')}>
      <ZonePaint m={atlas} base={markPath(t.ids[0])} pick={zone} update={update} />
    </Section>
  )
}

type Props = {
  m: MapObject
  base: Path
  update: Update
  focusPart?: string
  selectPart: (key: string, next?: MapObject) => void
}
export function PageZones({ m, base, update, focusPart, selectPart }: Props) {
  const maps = useMaps()
  if (!m.zones?.length) return null
  const selected = zonePartOf(m, focusPart)
  const zone = selected?.zone ?? 0,
    j = selected?.point
  const row = m.zones[zone],
    key = zoneKey(zone)
  const pick = { zone, points: j == null ? [] : [j] }
  const point = j == null ? undefined : row.vertices[j]
  const coord = (axis: 'lon' | 'lat', value: number, merge?: string) => {
    if (j == null || !point) return
    const next = setVertices(m, zone, row.vertices.with(j, { ...point, [axis]: value }))
    if (next !== m) update([[base, next]], merge)
  }
  return (
    <Section name={tr('자유 영역')} open={!!selected}>
      <SelectControl
        label={tr('영역')}
        value={key}
        options={m.zones.map((v, i) => ({
          value: zoneKey(i),
          label: tr('{0} · {1}점', zoneName(v, i), v.vertices.length),
        }))}
        onChange={(v) => selectPart(v)}
      />
      <SelectControl
        label={tr('꼭짓점')}
        value={point ? focusPart! : key}
        options={[
          { value: key, label: tr('영역 전체') },
          ...row.vertices.map((_, i) => ({ value: zoneKey(zone, i), label: tr('꼭짓점 {0}', (i + 1)) })),
        ]}
        onChange={(v) => selectPart(v)}
      />
      {point ? (
        <>
          <Numeric
            name={tr('꼭짓점 경도')}
            value={point.lon}
            bounds={[-180, 180, 0.0001]}
            change={(v, k) => coord('lon', v, k)}
          />
          <Numeric
            name={tr('꼭짓점 위도')}
            value={point.lat}
            bounds={[-90, 90, 0.0001]}
            change={(v, k) => coord('lat', v, k)}
          />
          <div className="science-row">
            <button onClick={() => selectPart(focusPart!, zoneCorners(m, pick))}>
              {point.corner ? <Spline /> : <CornerDownRight />}
              {point.corner ? tr('부드럽게') : tr('모서리로')}
            </button>
            <button onClick={() => selectPart(key)}>
              <Pentagon />
              {tr('영역 전체')}
            </button>
          </div>
        </>
      ) : (
        <>
          <InspectorText
            name={tr('영역 이름')}
            value={row.name ?? ''}
            change={(v) => update([[base, patchZones(m, pick, { name: v.trim() || undefined })]])}
          />
          <div className="science-row">
            {!selected && (
              <button onClick={() => selectPart(key)}>
                <Pentagon />
                {tr('꼭짓점 표시')}
              </button>
            )}
            <button onClick={() => maps.edit(m, base, update, 'zone')}>
              <Plus />
              {tr('영역 더 그리기')}
            </button>
          </div>
        </>
      )}
      <ZonePaint {...{ m, base, update, pick }} />
      <p className="science-help">
        {tr('경계를 두 번 누르거나 끌면 꼭짓점이 추가됩니다. 영역 안을 끌면 전체가 이동합니다.')}
      </p>
    </Section>
  )
}
