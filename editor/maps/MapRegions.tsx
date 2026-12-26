import { t } from '../../src/i18n/index'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Numeric } from '../properties/PropertyControls'
import { SearchSelect } from '@/components/ui/search-select'
import { changeLevel, changeScope, showPeninsula, koreaGroups } from '../../src/maps/korea-edit'
import { areaLabel } from './area-label'
import { useState } from 'react'
import { PaintField } from '../properties/PaintField'
import { Slider } from 'dialkit'
import { Toggle } from '../properties/DialFields'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { editRegionStyle } from '../../src/maps/categories/edit'
import { resolveCategory } from '../../src/maps/categories/model'
import { PaintBucket, Pentagon, MapPinned, Trash2, ListTree } from 'lucide-react'
import { useMaps } from './MapProvider'
import { mapPlaces, placeName } from '../../src/maps/map-places'
import { regionKey } from '../../src/maps/division-index'
import { rowsOf } from '../../src/maps/map-edit'
import { clearMapClasses } from '../../src/maps/map-data'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { type Path, type Update } from '../model'
import { type WorldMapMark } from '../../src/maps/world-map'
import { provinces, type KoreaMapMark } from '../../src/maps/korea-map'
import { binLabel, regionFill, type MapClasses, type MapRegion } from '../../src/maps/map-regions'

const selectClass = 'h-8 rounded bg-secondary px-2 w-full'
type Props = { map: KoreaMapMark | WorldMapMark; base: Path; update: Update }

const levelName = { province: t('시도'), city: t('시군 · 광역시 통합'), district: t('시군구') }

function NumberField({
  label,
  value,
  change,
}: {
  label: string
  value: number
  change: (n: number, key?: string) => void
}) {
  return (
    <Numeric
      name={label}
      value={value}
      bounds={[Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 0.1]}
      change={change}
    />
  )
}
export function MapLaunch({ map, base, update }: Props) {
  const maps = useMaps()
  return (
    <>
      <Button size="sm" className="w-full" onClick={() => maps.edit(map, base, update)}>
        <MapPinned />
        {t('지도 편집')}
      </Button>
      {(map.type === 'koreaMap' || !coordinateGrid(map)) && (
        <Button
          size="sm"
          variant="outline"
          className="w-full"
          onClick={() => maps.edit(map, base, update, 'paint')}
        >
          <PaintBucket />
          {t('지역 색칠과 범례')}
        </Button>
      )}
      {!map.zones?.length && (
        <Button
          size="sm"
          variant="outline"
          className="w-full"
          onClick={() => maps.edit(map, base, update, 'zone')}
        >
          <Pentagon />
          {t('자유 영역 그리기')}
        </Button>
      )}
      <Button size="sm" variant="outline" className="w-full" onClick={() => maps.legend(map)}>
        <ListTree />
        {t('범례 만들기')}
      </Button>
      <small className="text-muted-foreground">
        {t('지도를 더블클릭해 편집하세요. 범례는 현재 색과 기호를 복사한 독립 레이어입니다.')}
      </small>
    </>
  )
}
export function MapRegions({ map, base, update, launch = true }: Props & { launch?: boolean }) {
  const korea = map.type === 'koreaMap'
  const regions = mapPlaces(map)
  const rows = rowsOf(map)
  const path = [...base, ...(korea ? ['regions'] : regionKey(map))]
  const addLabel = korea
    ? t('지역 추가')
    : map.divisions?.scheme
      ? t('권역 추가')
      : map.divisions
        ? t('주·도 추가')
        : t('국가 추가')
  const classes = map.classes
  const [selected, select] = useState('')
  const [level, requestLevel] = useState<KoreaMapMark['level']>()
  const pending = korea && level ? changeLevel(map, level) : undefined
  const visible = rows.filter((r) => regions.some((a) => a.id === r.id))
  const current = visible.find((r) => r.id === selected) ?? visible[0]
  const title = (id: string) => {
    const r = regions.find((r) => r.id === id)
    return (r ? placeName(r) : '') + ` (${id})`
  }
  const put = (row: MapRegion, key = '') =>
    update([[path, rows.map((r) => (r.id === row.id ? row : r))]], key ? `${path}.${row.id}.${key}` : '')
  const setClasses = (v: MapClasses, key = '') =>
    update([[[...base, 'classes'], v]], key ? `${base}.classes.${key}` : '')
  const setStyle = (auto: boolean) => {
    if (!current) return
    const { fill, category, ...row } = current
    put(auto ? { ...row, value: row.value ?? 0 } : { ...row, fill: fill ?? regionFill(row, classes) ?? '#aaaaaa' })
  }
  const add = (id: string) => {
    if (!id) return
    select(id)
    update([[path, [...rows, classes ? { id, value: 0 } : { id, fill: '#a8a8a8' }]]])
  }
  return (
    <>
      {launch && <MapLaunch map={map} base={base} update={update} />}
      {korea && (
        <>
          <SearchSelect
            className={selectClass}
            aria-label={t('행정구역 단위')}
            value={map.level}
            onValueChange={(next) => {
              const result = changeLevel(map, next as KoreaMapMark['level'])
              if (result.conflicts.length) requestLevel(result.map.level)
              else update([[base, result.map]])
            }}
          >
            {Object.entries(levelName).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </SearchSelect>
          {pending && level && (
            <Dialog
              open
              onOpenChange={(open) => {
                if (!open) requestLevel(undefined)
              }}
            >
              <DialogContent className="max-h-[86dvh] gap-4 overflow-auto rounded-xl border-white/10 bg-[#2c2c2c] p-5 text-xs text-[#f5f5f5] sm:max-w-md">
                <DialogTitle className="text-sm">{t('{0} 단위로 변경할까요?', levelName[level])}</DialogTitle>
                <DialogDescription className="text-xs leading-relaxed text-[#c7c7c7]">
                  {t('다음 {0}곳은 현재 값이나 기호를 그대로 옮길 수 없습니다. 변경하면 옮길 수 없는 설정만 제외됩니다.', pending.conflicts.length)}
                </DialogDescription>
                <ul
                  className="grid max-h-[38dvh] gap-1 overflow-y-auto rounded-md bg-[#212121] p-2.5"
                  aria-label={t('영향을 받는 지역')}
                >
                  {pending.conflicts.map((id) => (
                    <li key={id} className="px-1 py-0.5">
                      {title(id)}
                    </li>
                  ))}
                </ul>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => requestLevel(undefined)}>
                    {t('취소')}
                  </Button>
                  <Button
                    size="sm"
                    className="bg-[#0c8ce9] text-white hover:bg-[#0d99ff]"
                    onClick={() => {
                      requestLevel(undefined)
                      update([[base, pending.map]])
                    }}
                  >
                    {t('설정 제외하고 변경')}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
          <SearchSelect
            className={selectClass}
            aria-label={t('시도 범위')}
            value={
              map.peninsula
                ? 'peninsula'
                : map.include
                  ? 'custom'
                  : (map.province ?? (map.provinces?.join(' ') || ''))
            }
            onValueChange={(next) =>
              update([
                [base, next === 'peninsula' ? showPeninsula(map) : changeScope(map, next ? next.split(' ') : [])],
              ])
            }
          >
            <option value="peninsula">{t('한반도')}</option>
            {map.include && <option value="custom">{areaLabel(map)}</option>}
            {map.provinces && !koreaGroups.some((g) => g.ids.join(' ') === map.provinces!.join(' ')) && (
              <option value={map.provinces.join(' ')}>{areaLabel(map)}</option>
            )}
            {koreaGroups
              .filter((g) => g.ids.length !== 1)
              .map((g) => (
                <option key={g.name} value={g.ids.join(' ')}>
                  {t(g.name)}
                </option>
              ))}
            {provinces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SearchSelect>
          <small className="text-muted-foreground">{t('2025. 1. 1. 기준 · 통계청 SGIS / admdongkor')}</small>
        </>
      )}
      <SearchSelect value="" className={selectClass} aria-label={addLabel} onValueChange={add}>
        <option value="" disabled>
          {addLabel}
        </option>
        {regions
          .filter((r) => !rows.some((row) => row.id === r.id))
          .map((r) => (
            <option key={r.id} value={r.id}>
              {title(r.id)}
            </option>
          ))}
      </SearchSelect>
      {current && (
        <div className="fields" key={current.id}>
          <div className="flex items-center gap-2">
            <SearchSelect
              aria-label={t('편집할 지역')}
              className={selectClass}
              value={current.id}
              onValueChange={select}
            >
              {visible.map((r) => (
                <option key={r.id} value={r.id}>
                  {title(r.id)}
                </option>
              ))}
            </SearchSelect>
            <button data-ui-hint="" aria-label={t('지역 제거')} onClick={() => update([[path, rows.filter((r) => r !== current)]])}>
              <Trash2 />
            </button>
          </div>
          {!!map.categories && (
            <SearchSelect
              aria-label={t('지역 분류')}
              value={current.category ?? ''}
              onValueChange={(id) => put({ ...current, category: id || undefined })}
            >
              <option value="">{t('분류 없음')}</option>
              {map.categories.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.text || t('이름 없음')}
                </option>
              ))}
            </SearchSelect>
          )}
          {classes && (
            <Toggle
              label={t('구간 색상 사용')}
              checked={current.fill === undefined && !current.category}
              onChange={setStyle}
            />
          )}
          {classes && !current.fill && !current.category ? (
            <NumberField
              label={t('자료 값')}
              value={current.value ?? 0}
              change={(value, key) => put({ ...current, value }, key)}
            />
          ) : (
            <PaintField
              name={t('채우기')}
              value={resolveCategory(current, map.categories).fill ?? map.landFill ?? '#ffffff'}
              change={(fill) => put(editRegionStyle(map, current, { fill }), 'fill')}
            />
          )}
          <Input
            aria-label={t('지역 라벨')}
            placeholder={t('라벨 (예: A)')}
            defaultValue={current.label}
            key={current.label}
            onBlur={(e) => {
              if (e.target.value !== (current.label ?? '')) put({ ...current, label: e.target.value })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur()
            }}
          />
          {current.label &&
            (['dx', 'dy'] as const).map((k) => (
              <Slider
                key={k}
                label={k === 'dx' ? t('라벨 X') : t('라벨 Y')}
                min={-150}
                max={150}
                step={0.1}
                value={current[k] ?? 0}
                onChange={(v) => put({ ...current, [k]: v }, k)}
              />
            ))}
        </div>
      )}
      {!classes ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            const c = {
              breaks: [10, 20],
              colors: ['#eeeeee', '#aaaaaa', '#555555'],
              legend: { x: 8, y: 8, fontSize: 12 },
            }
            const edits: [Path, unknown][] = [[[...base, 'classes'], c]]
            if (current)
              edits.push([
                path,
                rows.map((r) => (r === current ? { ...r, fill: undefined, value: r.value ?? 0 } : r)),
              ])
            update(edits)
          }}
        >
          {t('단계구분도 설정')}
        </Button>
      ) : (
        <>
          <b className="mt-3">{t('수치 구간')}</b>
          {classes.colors.map((color, i) => (
            <div key={i} className="grid gap-1">
              {i > 0 && (
                <NumberField
                  label={t('경계값 {0}', i)}
                  value={classes.breaks[i - 1]}
                  change={(v, key) => setClasses({ ...classes, breaks: classes.breaks.with(i - 1, v) }, key)}
                />
              )}
              <PaintField
                name={classes.legend?.labels?.[i] ?? binLabel(classes.breaks, i)}
                value={color}
                change={(v) => setClasses({ ...classes, colors: classes.colors.with(i, v) }, `colors.${i}`)}
              />
            </div>
          ))}
          <div className="flex gap-2">
            {[true, false].map((plus) => (
              <Button
                key={String(plus)}
                variant="secondary"
                size="xs"
                disabled={!plus && classes.breaks.length === 1}
                onClick={() => {
                  const legend = classes.legend && {
                    x: classes.legend.x,
                    y: classes.legend.y,
                    fontSize: classes.legend.fontSize,
                  }
                  setClasses({
                    breaks: plus ? [...classes.breaks, classes.breaks.at(-1)! + 10] : classes.breaks.slice(0, -1),
                    colors: plus ? [...classes.colors, '#222222'] : classes.colors.slice(0, -1),
                    legend,
                  })
                }}
              >
                {plus ? t('+ 구간') : t('− 구간')}
              </Button>
            ))}
          </div>
          <Toggle
            label={t('범례 표시')}
            checked={!!classes.legend}
            onChange={(on) => setClasses({ ...classes, legend: on ? { x: 8, y: 8 } : undefined })}
          />
          {classes.legend &&
            (['x', 'y', 'fontSize'] as const).map((k) => (
              <Slider
                key={k}
                label={k === 'fontSize' ? t('범례 글자 크기') : t('범례 {0}', k.toUpperCase())}
                value={classes.legend![k] ?? 13}
                min={k === 'fontSize' ? 4 : -100}
                max={k === 'fontSize' ? 48 : Math.max(map.width, map.height)}
                step={0.1}
                onChange={(v) => setClasses({ ...classes, legend: { ...classes.legend!, [k]: v } }, k)}
              />
            ))}
          <Button
            variant="secondary"
            size="xs"
            onClick={() => {
              update([[base, clearMapClasses(map)]])
            }}
          >
            {t('색상만 남기고 구간 해제')}
          </Button>
        </>
      )}
    </>
  )
}
