import { t, localeTag } from '../../../src/i18n/index'
import { CheckBox } from '@/components/ui/check'
import { useMemo, useState } from 'react'
import { Check, Globe2, Scan, Search, X } from 'lucide-react'
import { feature } from 'topojson-client'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  divisionCountries,
  divisionOwners,
  divisionRows,
  divisionZones,
  type Zone,
} from '../../../src/maps/division-index'
import { countries, searchPlaces } from '../../../src/maps/map-places'
import type { WorldMapMark } from '../../../src/maps/world-types'
import { coarse } from '../map-preview'
import type { Studio } from '../useMapStudio'
import './countries.css'

export const available = countries.filter((p) => divisionCountries.includes(p.id))
const names = new Map(available.map((p) => [p.id, p.name]))
const zones: [Zone, string][] = [
  ['asia', t('아시아')],
  ['europe', t('유럽')],
  ['africa', t('아프리카')],
  ['north-america', t('북아메리카')],
  ['south-america', t('남아메리카')],
  ['oceania', t('오세아니아')],
  ['islands', t('도서 지역')],
]
const clusters = [
  [t('동아시아'), ['156', '392', '408', '410', '496', '158']],
  [t('북미 3국'), ['124', '840', '484']],
  [t('한반도'), ['410', '408']],
] as const

function Overview({
  codes,
  toggle,
  hover,
  highlight,
}: {
  codes: Set<string>
  toggle: (id: string) => void
  hover: string
  highlight: (id: string) => void
}) {
  const shapes = useMemo(() => {
    const source = coarse!
    const path = geoPath(
      geoNaturalEarth1().fitExtent(
        [
          [4, 0],
          [400, 206],
        ],
        { type: 'Sphere' },
      ),
    ).digits(1)
    return feature(source, source.objects.countries).features.map((f) => ({ d: path(f) ?? '', id: String(f.id) }))
  }, [])
  return (
    <svg
      viewBox="0 0 404 194"
      className="mc-preview"
      aria-label={t('선택한 국가 미리보기')}
      onPointerLeave={() => highlight('')}
    >
      {shapes.map(({ d, id }, i) => (
        <path
          key={i}
          d={d}
          data-enabled={names.has(id) || undefined}
          data-active={codes.has(id) || undefined}
          data-hover={hover === id || undefined}
          onPointerEnter={() => highlight(id)}
          onClick={() => toggle(id)}
        >
          <title>{names.get(id)}</title>
        </path>
      ))}
    </svg>
  )
}

type Props = { m: WorldMapMark; s: Studio; close: () => void }
export function CountryPicker({ s, m, close }: Props) {
  const [query, filter] = useState('')
  const [selected, select] = useState(
    () => new Set(m.divisions ? divisionOwners(m.divisions) : s.regions.filter((id) => names.has(id))),
  )
  const [hover, highlight] = useState('')
  const [fit, frame] = useState(false)
  const [marked, only] = useState(false)
  const found = useMemo(() => searchPlaces(available, query), [query])
  const choices = marked ? found.filter((p) => selected.has(p.id)) : found
  const count = [...selected].reduce((n, k) => n + divisionRows(k).length, 0)
  const all = selected.size === available.length
  function toggle(id: string) {
    if (!names.has(id)) return
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    select(next)
  }
  function replace(ids: readonly string[], add: boolean) {
    const next = new Set(add ? selected : [])
    for (const id of ids) if (names.has(id)) next.add(id)
    select(next)
    filter('')
    only(false)
  }
  function apply() {
    if (!selected.size) return
    s.worldLayer(all ? undefined : [...selected], fit)
    close()
  }
  const hint = names.get(hover)
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="map-data-dialog mc-picker"
        onKeyDown={(e) => {
          e.stopPropagation()
          if (!e.nativeEvent.isComposing && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            apply()
          }
        }}
      >
        <header>
          <DialogTitle>
            <Globe2 />
            {t('주·도를 표시할 국가')}
          </DialogTitle>
          <button aria-label={t('국가 선택 닫기')} onClick={close}>
            <X />
          </button>
        </header>
        <DialogDescription>
          {t('지도나 목록에서 여러 나라를 골라 한 장에 표시합니다. 숨긴 주·도의 색과 기호는 보관됩니다.')}
        </DialogDescription>
        <div className="mc-body">
          <div className="mc-view">
            <Overview codes={selected} toggle={toggle} hover={hover} highlight={highlight} />
            <div className="mc-hint">
              {hint ? (
                <>
                  {t('{0} · {1}개 행정구역', hint, divisionRows(hover).length)}
                </>
              ) : (
                t('작은 섬이나 국가는 목록에서 찾아보세요.')
              )}
            </div>
            <div className="mc-group">
              <button aria-pressed={all} onClick={() => replace(divisionCountries, false)}>
                {t('전 세계')}
              </button>
              {zones.map(([id, label]) => (
                <button
                  key={id}
                  data-ui-hint="" aria-description={t('{0} · Shift로 추가', label)}
                  onClick={(e) =>
                    replace(
                      divisionCountries.filter((k) => divisionZones(k) === id),
                      e.shiftKey,
                    )
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mc-group">
              {clusters.map(([title, ids]) => (
                <button key={title} onClick={(e) => replace(ids, e.shiftKey)} data-ui-hint="" aria-description={t('{0} · Shift로 추가', title)}>
                  {title}
                </button>
              ))}
              <small>{t('Shift로 범위 추가')}</small>
            </div>
          </div>
          <div className="mc-pick">
            <div className="mc-search">
              <Search />
              <input
                autoFocus
                value={query}
                aria-label={t('주·도 국가 검색')}
                placeholder={t('국가명 또는 코드')}
                onChange={(e) => filter(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    !e.nativeEvent.isComposing &&
                    e.key === 'Enter' &&
                    !e.ctrlKey &&
                    !e.metaKey &&
                    choices.length
                  ) {
                    e.preventDefault()
                    toggle(choices[0].id)
                    e.currentTarget.select()
                  }
                }}
              />
              {query && (
                <button onClick={() => filter('')} aria-label={t('국가 검색 지우기')}>
                  <X />
                </button>
              )}
            </div>
            <div className="mc-tools">
              <button aria-pressed={marked} onClick={() => only(!marked)}>
                {t('선택한 국가 {0}', selected.size)}
              </button>
              {query ? (
                <button
                  onClick={() =>
                    replace(
                      choices.map((p) => p.id),
                      true,
                    )
                  }
                  disabled={!choices.length}
                >
                  {t('결과 추가')}
                </button>
              ) : (
                <button onClick={() => replace([], false)} disabled={!selected.size}>
                  {t('모두 해제')}
                </button>
              )}
            </div>
            <div className="mc-list" key={query} onPointerLeave={() => highlight('')}>
              {choices.map((p) => (
                <button
                  key={p.id}
                  aria-pressed={selected.has(p.id)}
                  data-hover={hover === p.id || undefined}
                  onPointerEnter={() => highlight(p.id)}
                  onFocus={() => highlight(p.id)}
                  onClick={() => toggle(p.id)}
                  aria-label={p.name}
                >
                  <span>{selected.has(p.id) && <Check />}</span>
                  {p.name}
                  <small>{divisionRows(p.id).length}</small>
                </button>
              ))}
              {!choices.length && (
                <small>{marked ? t('선택한 국가가 없습니다.') : t('일치하는 국가가 없습니다.')}</small>
              )}
            </div>
          </div>
        </div>
        <footer>
          <label data-ui-hint={t('적용할 때 선택한 국가가 보이도록 이동')}>
            <CheckBox checked={fit} onCheckedChange={frame} />
            <Scan />
            {t('도곽 맞춤')}
          </label>
          <span>
            {t('{0}개 국가·지역 · 주·도 {1}곳', selected.size, count.toLocaleString(localeTag()))}
          </span>
          <button onClick={close}>{t('취소')}</button>
          <button className="ms-primary" onClick={apply} disabled={!selected.size}>
            {t('범위 적용')}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
