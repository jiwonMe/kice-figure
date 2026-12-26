import { t } from '../../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import type { CategoryImport } from '../../../src/maps/categories/table'
import { mapPalettes, type MapPalette } from '../../../src/maps/categories/palette'
import { positionCategoryKey } from './position'
import { placeName } from '../../../src/maps/map-places'
import { Toggle } from '../MapInputs'
import type { Studio } from '../useMapStudio'
import type { useRowWindow } from '../useRowWindow'
import { PaintChip } from './PaintPanel'

export function withCategoryKey(s: Studio, table: CategoryImport, show: boolean) {
  const next = table.map,
    set = next.categories
  if (!set) return next
  if (!show) {
    const { legend, ...rest } = set
    return { ...next, categories: rest }
  }
  if (set.legend) return next
  return { ...next, categories: { ...set, legend: positionCategoryKey(next, set, s.paths) } }
}

export function categorySample(s: Studio) {
  const available = s.places
  const preferred =
    s.m.type === 'koreaMap'
      ? ['11', '28', '41']
      : s.m.divisions
        ? ['US-CA', 'US-TX', 'KR-11', 'JP-13']
        : ['076', '032', '152']
  const list = [
    ...new Set([...preferred.flatMap((id) => available.filter((p) => p.id === id)), ...available]),
  ].slice(0, 4)
  return [
    t('코드\t지역\t분류\t기호'),
    ...list.map((p, j) =>
      [p.id, placeName(p), ['(가)', '(나)', '(가)', '(다)'][j], String.fromCharCode(65 + j)].join('\t'),
    ),
  ].join('\n')
}
type Props = { table: CategoryImport; viewport: ReturnType<typeof useRowWindow>; edit: (line: number) => void }
export function TablePreview({ table, viewport: v, edit }: Props) {
  return (
    <>
      {!!v.before && <div aria-hidden style={{ height: v.before }} />}
      {[...table.entries.values()].slice(v.first, v.end).map((r) => (
        <button
          className="ms-row mc-sheet-row"
          key={r.id}
          type="button"
          data-ui-hint="" aria-description={t('{0}행 · {1} · {2} · 입력 위치로 이동', r.line, r.where, r.id)}
          onClick={() => edit(r.line)}
        >
          {r.group ? <PaintChip g={r.group} /> : <i />}
          <b>{r.where}</b>
          <span>{r.group?.text ?? t('해제')}</span>
          <em>{r.label}</em>
        </button>
      ))}
      {!!v.after && <div aria-hidden style={{ height: v.after }} />}
    </>
  )
}

type Options = {
  table: CategoryImport
  palette: MapPalette
  pick: (id: MapPalette) => void
  replace: boolean
  overwrite: (on: boolean) => void
  legend: boolean
  keyOn: (on: boolean) => void
}
export function TableOptions({ table, palette, pick, replace, overwrite, legend, keyOn }: Options) {
  return (
    <>
      <div className="ms-row mc-import-style">
        <SearchSelect value={palette} aria-label={t('새 분류 팔레트')} onValueChange={(v) => pick(v as MapPalette)}>
          {(Object.keys(mapPalettes) as MapPalette[]).map((k) => (
            <option value={k} key={k}>
              {t(mapPalettes[k].name)}
            </option>
          ))}
        </SearchSelect>
        <Toggle checked={legend} change={keyOn}>
          {t('분류 범례 표시')}
        </Toggle>
      </div>
      {!!table.conflicts.length && (
        <div className="mc-import-conflict">
          <Toggle checked={replace} change={overwrite}>
            {t('같은 분류의 기존 색도 표에 맞춰 변경')}
          </Toggle>
          <small>
            {table.conflicts.slice(0, 4).join(', ')}
            {table.conflicts.length > 4 ? t(' 외 {0}개', (table.conflicts.length - 4)) : ''} ·{' '}
            {replace ? t('표에 없는 지역에도 새 색을 적용합니다.') : t('지도에 있던 색을 유지합니다.')}
          </small>
        </div>
      )}
      {table.repeats && (
        <small className="ms-warn">
          {t('같은 색과 무늬를 쓰는 분류가 있습니다. 색상 열에 다른 색을 지정해 보세요.')}
        </small>
      )}
    </>
  )
}
