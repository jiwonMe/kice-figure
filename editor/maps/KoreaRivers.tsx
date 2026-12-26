import { t } from '../../src/i18n/index'
import { SearchField } from '@/components/ui/search-field'
import { useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, Waves, X } from 'lucide-react'
import { koreaLayout, type KoreaMapMark } from '../../src/maps/korea-map'
import { provinceNames } from '../../src/maps/map-places'
import {
  chooseRivers,
  groupIds,
  regionalRivers,
  riverById,
  riverCourses,
  toggleCourse,
  waterwayNames,
  type RiverInfo,
  type RiverOptions,
} from '../../src/maps/korea-river-index'
import { Measure, Swatch, Toggle } from './MapInputs'
import { type Studio } from './useMapStudio'

const ink = '#252525'
const blanks = '#ffffff'
const names = (row: RiverInfo) => waterwayNames(row, provinceNames)
const hint = (row: RiverInfo) =>
  row.name + ' · ' + (row.national ? t('국가하천') : t('지방하천')) + ' · ' + row.id + '\n' + names(row).join(', ')
const compact = (s: string) => s.normalize('NFC').replace(/\s/g, '')
function matches(rows: RiverInfo[], query: string) {
  const q = compact(query)
  if (!q) return rows
  const keys = query.split(/\s+/).filter(Boolean)
  return rows
    .filter((r) => {
      if (r.name.includes(q) || r.id.includes(q)) return true
      const fields = [r.name, r.id, r.national ? t('국가하천') : t('지방하천'), ...names(r).map(compact)]
      return keys.every((k) => fields.some((f) => f.includes(k)))
    })
    .sort(
      (a, b) =>
        Number(b.name === q) - Number(a.name === q) || Number(b.name.startsWith(q)) - Number(a.name.startsWith(q)),
    )
}

type Props = { s: Studio; m: KoreaMapMark }
export function KoreaRivers({ s, m }: Props) {
  const opt = m.rivers
  const [open, expand] = useState(!!opt)
  const [query, filter] = useState('')
  const [more, limit] = useState(24)
  const previous = useRef<RiverOptions | undefined>(undefined)
  const scope = JSON.stringify([m.level, m.province, m.provinces, m.include])
  const { local, major, national, idsHere, courses } = useMemo(() => {
    const local = regionalRivers(m)
    return {
      local,
      courses: riverCourses(local),
      major: groupIds(m, 'major'),
      national: groupIds(m, 'national'),
      idsHere: new Set(local.map((r) => r.id)),
    }
  }, [scope])
  const rows = useMemo(() => (open ? matches(local, query.trim().normalize('NFC')) : []), [local, query, open])
  const ids = opt?.ids ?? []
  const outside = ids.filter((id) => !idsHere.has(id))
  const focused = koreaLayout(m).scale > 2
  const choose = (next: string[]) => {
    if (next.length > 500) return s.notify(t('한 지도에는 하천을 500개까지 표시할 수 있습니다.'))
    const updated = chooseRivers(m, next)
    if (next.length && !opt) {
      s.feature('water')
      updated.rivers = {
        ...(previous.current ?? { fill: focused ? blanks : ink, stroke: ink, strokeWidth: focused ? 0.7 : 0.45 }),
        ids: updated.rivers!.ids,
      }
    }
    if (opt && !next.length) previous.current = opt
    s.change(updated)
  }
  function change(patch: Partial<RiverOptions>, key?: string) {
    if (opt) s.change({ ...m, rivers: { ...opt, ...patch } }, s.ids, key)
  }
  const select = (row: RiverInfo, section = false) =>
    choose(toggleCourse(ids, section ? [row] : (courses.get(row.course) ?? [row])))
  const selected = [...riverCourses(ids.flatMap((id) => riverById.get(id) ?? [])).values()]
  const multiple = rows.slice(0, more).some((r) => (courses.get(r.course)?.length ?? 0) > 1)
  const count = local.length
  const stroke = opt?.stroke ?? ink,
    fill = opt?.fill ?? blanks
  return (
    <>
      <div className="ms-row">
        <Toggle
          checked={!!opt}
          disabled={!count && !opt}
          change={(v) => {
            if (!v) return choose([])
            const restore = previous.current?.ids.filter((id) => idsHere.has(id))
            choose(restore?.length ? restore : major.length ? major : [local[0].id])
            expand(true)
          }}
        >
          <Waves />{t(' 하천 표시')}
        </Toggle>
        <button
          className="ms-field"
          aria-expanded={open}
          aria-label={t('하천 고르기')}
          disabled={!count && !opt}
          onClick={() => expand(!open)}
        >
          {opt ? t('{0}개 선택', ids.length) : count ? t('고르기') : t('범위 내 없음')}
          <ChevronDown style={{ transform: open ? 'rotate(180deg)' : undefined }} />
        </button>
      </div>
      {open && (
        <div className="ms-water-chooser ms-kr-water">
          <div className="ms-row">
            <button
              className="ms-field"
              type="button"
              disabled={!major.length}
              onClick={() => choose(major)}
              data-ui-hint="" aria-description={t('이 범위의 한강·낙동강·금강·섬진강·영산강으로 교체')}
            >
              {t('5대강')}
            </button>
            <button
              className="ms-field"
              type="button"
              disabled={!national.length}
              onClick={() => choose(national)}
              data-ui-hint="" aria-description={t('범위 안의 국가하천으로 교체')}
            >
              {t('국가하천 {0}', national.length)}
            </button>
            <button type="button" disabled={!opt} onClick={() => choose([])}>
              {t('모두 빼기')}
            </button>
          </div>
          {!!ids.length && (
            <div className="ms-water-tags">
              {selected.map((parts) => {
                const row = parts[0],
                  id = row.id
                return (
                  <button
                    key={id}
                    onClick={() => choose(toggleCourse(ids, parts))}
                    data-ui-hint="" aria-description={parts.map(hint).join('\n')}
                    aria-label={t('{0} 빼기', row.name)}
                    data-outside={parts.some((p) => !idsHere.has(p.id))}
                  >
                    {row.name}
                    {parts.length > 1 ? ' ×' + parts.length : ''}
                    <X />
                  </button>
                )
              })}
            </div>
          )}
          {!!outside.length && (
            <div className="ms-row">
              <small>{t('범위 밖 {0}개', outside.length)}</small>
              <button className="ms-field" onClick={() => choose(ids.filter((id) => idsHere.has(id)))}>
                {t('범위 밖만 빼기')}
              </button>
            </div>
          )}
          <div className="ms-filter">
            <Search />
            <SearchField
              clearLabel={t('하천 검색어 지우기')}
              placeholder={t('하천명 · 시군구 · 코드')}
              name={t('하천 찾기')}
              value={query}
              onValueChange={(text) => {
                filter(text)
                limit(24)
              }}
              onKeyDown={(e) => {
                if (!e.nativeEvent.isComposing && e.key === 'Enter' && rows[0]) {
                  e.preventDefault()
                  select(rows[0], e.shiftKey)
                  e.currentTarget.select()
                }
              }}
            />
          </div>
          <div className="ms-water-list" role="group" aria-label={t('범위 안의 하천')}>
            {rows.slice(0, more).map((row) => {
              const pieces = courses.get(row.course)?.length ?? 1
              const places = names(row)
              const location = places.find((p) => query && compact(p).includes(compact(query))) ?? places[0]
              return (
                <button
                  key={row.id}
                  data-ui-hint="" aria-description={hint(row) + (pieces > 1 ? t('\n클릭 · 이어진 {0}구간 / Shift · 이 구간만', pieces) : '')}
                  aria-pressed={ids.includes(row.id)}
                  aria-label={row.name + ' · ' + location + ' · ' + row.id}
                  onClick={(e) => select(row, e.shiftKey)}
                >
                  {ids.includes(row.id) && <Check />}
                  <strong>{row.name}</strong>
                  <span>
                    {location}
                    {places.length > 1 ? t(' 외 {0}', (places.length - 1)) : ''}
                  </span>
                  <small>
                    {pieces > 1 ? '×' + pieces + ' ' : ''}
                    {row.national ? t('국가') : t('지방')}
                  </small>
                </button>
              )
            })}
            {rows.length > more && (
              <button onClick={() => limit(more + 50)}>
                {t('더 보기 · {0} / {1}', more, rows.length)}
              </button>
            )}
            {!rows.length && <p>{t('이 범위에 일치하는 하천이 없습니다. 다른 시도를 선택하거나 이름을 줄여 보세요.')}</p>}
          </div>
          {multiple && <small>{t('× 숫자는 이어진 구간 수 · Shift로 한 구간만 선택')}</small>}
          {opt && (
            <>
              <div className="ms-row">
                <span>{t('표현')}</span>
                <button
                  className="ms-field"
                  aria-pressed={fill === blanks && stroke !== fill}
                  data-ui-hint="" aria-description={t('물은 흰색, 양쪽 강둑은 선으로 표시')}
                  onClick={() =>
                    change({
                      fill: blanks,
                      stroke: stroke === blanks ? ink : stroke,
                      strokeWidth: opt.strokeWidth || 0.7,
                      dash: undefined,
                    })
                  }
                >
                  {t('양안선')}
                </button>
                <button
                  className="ms-field"
                  aria-pressed={fill === stroke}
                  data-ui-hint="" aria-description={t('강을 선과 같은 색으로 채우기')}
                  onClick={() => change({ fill: stroke, strokeWidth: opt.strokeWidth || 0.45, dash: undefined })}
                >
                  {t('실선')}
                </button>
                <button
                  className="ms-field"
                  aria-pressed={fill === '#bebebe' && opt.strokeWidth === 0}
                  onClick={() => change({ fill: '#bebebe', strokeWidth: 0, dash: undefined })}
                >
                  {t('회색 면')}
                </button>
              </div>
              <div className="ms-row">
                <Measure
                  name={t('하천 굵기')}
                  min={0}
                  max={10}
                  step={0.05}
                  value={opt.strokeWidth ?? 0.72}
                  onChange={(strokeWidth, k) => change({ strokeWidth }, k)}
                />
                <span>{t('선')}</span>
                <Swatch
                  color={stroke}
                  label={t('강둑 색')}
                  change={(v) => change({ stroke: v, ...(stroke === fill ? { fill: v } : {}) }, 'river-line')}
                />
                <span>{t('면')}</span>
                <Swatch color={fill} label={t('강물 색')} change={(v) => change({ fill: v }, 'river-fill')} />
              </div>
              <Toggle
                checked={!!opt.dash?.length}
                change={(v) =>
                  change({
                    dash: v ? [3, 2] : undefined,
                    ...(v && { strokeWidth: opt.strokeWidth || 0.6, fill: stroke === fill ? blanks : fill }),
                  })
                }
              >
                {t('강둑 점선')}
              </Toggle>
            </>
          )}
          <small>{t('하천정보관리 2026. 9. · 행정구역 안만 표시')}</small>
        </div>
      )}
    </>
  )
}
