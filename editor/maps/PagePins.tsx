import { t as tr } from '../../src/i18n/index'
import { Circle, CircleDot, ListOrdered, MapPinned, MousePointer2 } from 'lucide-react'
import { canChangeSymbol, patchPoints, pointSelection, setPointSymbol } from '../../src/maps/pin-selection'
import { mapGlyphs, type MapPin } from '../../src/maps/world-types'
import type { MapObject } from '../../src/maps/map-places'
import { mapRound } from '../../src/maps/map-edit'
import { markPath, type Path, type Update } from '../model'
import { DropdownMenuItem } from '../components/ui/dropdown-menu'
import type { SelectionTools } from '../canvas/useSelection'
import { Numeric, Section, InspectorText } from '../properties/PropertyControls'
import { SelectControl } from '../properties/DialFields'
import { shapeNames } from './pin-names'
import { useMaps } from './MapProvider'

export function PinMenu({ tools: t }: { tools: SelectionTools }) {
  const { atlas, pinIds, editPins } = t
  if (!atlas || !pinIds) return null
  const all = pinIds.map((i) => atlas.pins![i])
  const capitals = all.every((p) => p.symbol === 'capital')
  return (
    <>
      {all.every((p) => canChangeSymbol(atlas, p)) && (
        <DropdownMenuItem onSelect={() => editPins(capitals ? 'dot' : 'capital')}>
          {capitals ? <Circle /> : <CircleDot />}
          {capitals ? tr('일반 점으로 바꾸기') : tr('수도 기호로 바꾸기')}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => editPins('latin')}>
        <ListOrdered />
        {tr('A, B, C로 기호 붙이기')}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => editPins('select')}>
        <MousePointer2 />
        {tr('지도 지점 모두 선택')}
      </DropdownMenuItem>
    </>
  )
}

type Props = { m: MapObject; base: Path; update: Update }
export function PagePins({ focusPart, ...props }: Props & { focusPart?: string }) {
  const selection = focusPart && pointSelection(props.m, [focusPart])
  return selection ? <PinProperties {...props} indices={selection} /> : null
}
export function PinBatch({ tools: t, update }: { tools: SelectionTools; update: Update }) {
  if (!t.atlas || !t.pinIds) return null
  return (
    <PinProperties m={t.atlas} base={markPath(t.ids[0])} update={update} indices={t.pinIds} batch={t.editPins} />
  )
}
function PinProperties({
  m,
  base,
  update,
  indices,
  batch,
}: Props & { indices: number[]; batch?: SelectionTools['editPins'] }) {
  const maps = useMaps()
  const points = indices.map((i) => m.pins![i])
  const pin = points[0]
  const single = indices.length === 1
  const set = (partial: Partial<MapPin> | ((q: MapPin) => Partial<MapPin>), k?: string) => {
    const next = patchPoints(m, indices, (p) => (typeof partial === 'function' ? partial(p) : partial))
    update([[[...base, 'pins'], next.pins]], k && 'page-pin-' + indices.join('-') + '-' + k)
  }
  const multiple = points.some((q) => (q.symbol ?? 'dot') !== (pin.symbol ?? 'dot'))
  const shape = multiple ? '' : (pin.symbol ?? 'dot')
  const sizeMixed = points.some((q) => (q.radius ?? 5) !== (pin.radius ?? 5))
  const ratioMixed = points.some((q) => (q.coreRatio ?? 0.56) !== (pin.coreRatio ?? 0.56))
  const options = mapGlyphs.map((value) => ({ value, label: shapeNames[value] }))
  return (
    <Section name={single ? tr('선택한 지점') : tr('선택한 지점 {0}개', indices.length)} open>
      {single ? (
        <>
          <InspectorText name={tr('지점 라벨')} value={pin.label} change={(label) => set({ label }, 'label')} />
          <Numeric
            name={tr('지점 경도')}
            value={pin.lon}
            bounds={[-180, 180, 0.0001]}
            change={(lon, k) => set({ lon }, k)}
          />
          <Numeric
            name={tr('지점 위도')}
            value={pin.lat}
            bounds={[-90, 90, 0.0001]}
            change={(lat, k) => set({ lat }, k)}
          />
        </>
      ) : (
        batch && (
          <div className="science-row">
            <button onClick={() => batch('latin')}>A, B, C</button>
            <button onClick={() => batch('korean')}>{tr('(가), (나)')}</button>
            <button onClick={() => batch('jamo')}>㉠, ㉡</button>
          </div>
        )
      )}
      {points.every((q) => canChangeSymbol(m, q)) && (
        <>
          <SelectControl
            label={tr('지점 기호')}
            value={shape}
            options={multiple ? [{ value: '', label: tr('여러 기호') }, ...options] : options}
            onChange={(value) => {
              const symbol = mapGlyphs.find((s) => s === value)
              if (symbol) set((q) => setPointSymbol(m, q, symbol))
            }}
          />
          {points.every((q) => q.symbol !== 'none') && (
            <Numeric
              name={sizeMixed ? tr('첫 지점 반경') : tr('점 반경')}
              value={pin.radius ?? 5}
              bounds={[0.1, 32768, 0.1]}
              change={(radius, k) => set({ radius }, k)}
            />
          )}
          {sizeMixed && points.every((q) => q.symbol !== 'none') && (
            <div className="science-row">
              <button onClick={() => set({ radius: pin.radius ?? 5 })}>{tr('반경을 첫 지점과 같게')}</button>
            </div>
          )}
          {shape === 'capital' && (
            <Numeric
              name={ratioMixed ? tr('첫 지점 비율 (%)') : tr('안쪽 점 비율 (%)')}
              value={mapRound((pin.coreRatio ?? 0.56) * 100)}
              bounds={[0, 100, 1]}
              change={(v, k) => set({ coreRatio: v / 100 }, k)}
            />
          )}
          {shape === 'capital' && ratioMixed && (
            <div className="science-row">
              <button onClick={() => set({ coreRatio: pin.coreRatio ?? 0.56 })}>{tr('안쪽 점을 첫 지점과 같게')}</button>
            </div>
          )}
        </>
      )}
      <div className="science-row">
        <button onClick={() => maps.edit(m, base, update, undefined, { pins: indices })}>
          <MapPinned />
          {tr('지도에서 선택 지점 편집')}
        </button>
      </div>
    </Section>
  )
}
