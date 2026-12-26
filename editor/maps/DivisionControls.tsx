import { t, localeTag } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useEffect, useState } from 'react'
import { ChevronDown, MapPinned, Scan, Globe2, ListFilter } from 'lucide-react'
import { greatLakes } from '../../src/maps/map-edit'
import { available, CountryPicker } from './divisions/CountryPicker'
import { belgiumCredit, belgiumSource } from '../../src/maps/world-divisions'
import {
  divisionCountries,
  divisionKey,
  divisionRows,
  regionSets,
  schemeName,
} from '../../src/maps/division-index'
import type { WorldMapMark, MapDivisions } from '../../src/maps/world-types'
import { Measure, Swatch, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

const names = new Map(available.map((p) => [p.id, p.name]))
names.set('world', t('세계'))
type Props = { s: Studio; m: WorldMapMark }

export function DivisionScope({ s, m }: Props) {
  const current = m.divisions?.country ?? ''
  const key = m.divisions ? divisionKey(m.divisions) : ''
  const options = regionSets.filter((k) => k.startsWith(current + ':'))
  const selected = !current && s.regions.length === 1 && !s.points.length ? s.regions[0] : undefined
  const [pending, offer] = useState<string>()
  useEffect(() => offer(undefined), [m])
  const count = m.divisions?.regions?.length ?? 0
  const edits = m.divisions?.borderOverrides?.length ?? 0
  const [picker, setPicker] = useState(false)
  const multi = current === 'world'
  const picked = s.regions.filter((id) => divisionCountries.includes(id))
  const apply = (key: string) => (key === 'world' ? s.worldLayer() : s.divisions(key))
  const change = (next: string) => {
    if (next === key || (multi && next === current)) return
    if ((count || edits) && (next !== 'world' || m.divisions?.scheme)) offer(next)
    else apply(next)
  }
  return (
    <>
      <div className="ms-row">
        <SearchSelect
          aria-label={t('주·도 지도')}
          title={t('국가를 골라 주·도 단위로 편집')}
          value={current}
          onValueChange={change}
        >
          <option value="">{t('국가 단위')}</option>
          <option value="world">{t('세계 주·도')}</option>
          <optgroup label={t('주·도 단위로 확대')}>
            {available.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        </SearchSelect>
        {!current && (
          <button
            className="ms-field mc-world"
            aria-label={t('세계 주·도 켜기')}
            data-ui-hint="" aria-description={t('현재 지도에서 전 세계의 주·도 표시')}
            onClick={() => change('world')}
          >
            <Globe2 />
            {t('세계 주·도')}
          </button>
        )}
        {current && (
          <button
            className="ms-field ms-div-fit"
            aria-label={m.divisions?.scheme ? t('권역 전체 맞춤') : t('주·도 전체 맞춤')}
            data-ui-hint="" aria-description={current === '840' ? t('미국 본토에 맞추기') : t('{0} 전체에 맞추기', t(schemeName(key)))}
            onClick={() => s.divisions(key)}
          >
            <Scan />
          </button>
        )}
      </div>
      {multi && (
        <div className="mc-scope">
          <button
            onClick={() => setPicker(true)}
            aria-label={t('주·도 표시 국가 선택')}
            data-ui-hint="" aria-description={t('표시할 대륙, 국가 조합 바꾸기')}
          >
            <ListFilter />
            {m.divisions?.countries?.length ? t('{0}개국', m.divisions.countries.length) : t('전 세계')}
          </button>
          <small>
            {t('주·도 ')}<strong>{divisionRows(key).length.toLocaleString(localeTag())}</strong>{t('곳')}
          </small>
        </div>
      )}
      {picker && <CountryPicker s={s} m={m} close={() => setPicker(false)} />}
      {!!options.length && (
        <SearchSelect aria-label={t('지역 구분 기준')} value={key} onValueChange={change}>
          <option value={current}>{t('행정구역 · 주·도')}</option>
          {options.map((k) => (
            <option key={k} value={k}>
              {t(schemeName(k))}
            </option>
          ))}
        </SearchSelect>
      )}
      {selected && names.has(selected) && (
        <button className="ms-field" onClick={() => s.divisions(selected)}>
          <MapPinned />
          {names.get(selected)}{t(' 주·도 편집')}
        </button>
      )}
      {!current && picked.length > 1 && (
        <button className="ms-field" onClick={() => s.worldLayer(picked, true)}>
          <MapPinned />
          {t('선택한 {0}개국 주·도 표시', picked.length)}
        </button>
      )}
      {!!current && !multi && (
        <small>
          {names.get(current)}{t(' · {0}개 {1}{2}', divisionRows(key).length, m.divisions?.scheme ? t('권역') : t('행정구역'), current === '840' ? t(' · 알래스카·하와이는 검색 후 확대') : '')}
        </small>
      )}
      {current && !multi && !m.divisions?.scheme && (
        <button className="ms-field" onClick={() => setPicker(true)}>
          <ListFilter />
          {t('다른 나라 주·도 함께 표시')}
        </button>
      )}
      {pending !== undefined && (
        <div role="alert" className="ms-note">
          <p>
            {names.get(current)}{t(' {0} {1}가 지워집니다. 국가별 표시와 지점은 유지됩니다.', t(schemeName(key)), [count ? t('표시 {0}개', count) : '', edits ? t('개별 경계 {0}개', edits) : '']
              .filter(Boolean)
              .join(t('와 ')))}
          </p>
          <div className="ms-row">
            <button onClick={() => offer(undefined)}>{t('취소')}</button>
            <button className="ms-primary" onClick={() => apply(pending)}>
              {t('표시 지우고 전환')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

export function DivisionStyle({ s, m }: Props) {
  const d = m.divisions
  if (!d) return null
  const patch = (value: Partial<MapDivisions>, key?: string) =>
    s.change({ ...m, divisions: { ...d, ...value } }, s.ids, key)
  const unit = d.scheme ? t('권역') : t('주·도')
  const kind = d.boundaries ?? 'all'
  return (
    <details className="ms-detail" open>
      <summary>
        <ChevronDown />
        {t('{0} 경계 ', unit)}<small>{names.get(d.country)}</small>
      </summary>
      <div className="ms-segments" role="group" aria-label={t('{0} 경계', unit)}>
        {(
          [
            ['all', t('전체')],
            ['contrast', t('다른 색만')],
            ['none', t('없음')],
          ] as const
        ).map(([id, name]) => (
          <button
            key={id}
            aria-pressed={kind === id && !d.borderOverridesOnly}
            onClick={() => patch({ boundaries: id, borderOverridesOnly: undefined })}
          >
            {name}
          </button>
        ))}
      </div>
      {kind !== 'none' && (
        <div className="ms-row">
          <Swatch
            label={t('{0} 경계색', unit)}
            color={d.stroke ?? m.stroke ?? '#1a1a1a'}
            change={(stroke) => patch({ stroke }, 'division-stroke')}
          />
          <Measure
            name={t('{0} 경계 굵기', unit)}
            value={d.strokeWidth ?? 0.55}
            min={0.05}
            max={8}
            step={0.05}
            onChange={(strokeWidth, k) => patch({ strokeWidth }, k)}
          />
          <Toggle checked={!!d.dash?.length} change={(on) => patch({ dash: on ? [2, 1.5] : [] })}>
            {t('점선')}
          </Toggle>
        </div>
      )}
      <button className="ms-field" onClick={() => s.border.open('divisions')}>
        {t('{0} 경계 세부 편집', unit)}
        {!!d.borderOverrides?.length && (
          <small>
            {t('{0}{1}개', d.borderOverridesOnly ? t('개별선만 · ') : '', d.borderOverrides.length)}
          </small>
        )}
      </button>
      {(['840', '124'].includes(d.country) ||
        (d.country === 'world' && (!d.countries || d.countries.some((id) => id === '840' || id === '124')))) && (
        <button
          className="ms-field"
          onClick={() => {
            s.feature('water')
            s.change({ ...m, lakes: { ...m.lakes, rank: undefined, names: [...greatLakes] } })
          }}
          data-ui-hint="" aria-description={t('오대호와 세인트클레어호만 표시')}
        >
          {t('오대호 표시')}
        </button>
      )}
      {(d.country !== 'world' || d.countries) && (
        <Toggle checked={!!d.isolate} change={(isolate) => patch({ isolate })}>
          {t('주변 국가 숨기기')}
        </Toggle>
      )}
      {kind === 'contrast' && <small>{t('같은 음영·무늬를 가진 이웃 지역은 경계 없이 이어집니다.')}</small>}
      {d.scheme === 'language' ? (
        <small data-ui-hint={belgiumCredit}>
          <a href={belgiumSource} target="_blank" rel="noreferrer" className="underline">
            SIG-GR 2026 · NGI-Belgium · Statbel
          </a>{t(' 독일어권 경계와 Natural Earth를 합쳐 단순화했습니다. ')}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            CC BY 4.0
          </a>
        </small>
      ) : (
        <small>
          {t('{0} 시대와 출제 기준에 맞는지 확인하세요.', d.scheme ? t('{0} 구분입니다.', t(schemeName(divisionKey(d)))) : t('Natural Earth의 현대 행정구역입니다.'))}
        </small>
      )}
    </details>
  )
}
