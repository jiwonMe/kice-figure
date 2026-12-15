import { SearchSelect } from '@/components/ui/search-select'
import { useEffect, useState } from 'react'
import { ChevronDown, MapPinned, Scan } from 'lucide-react'
import { greatLakes } from '../../src/maps/map-edit'
import { countries } from '../../src/maps/map-places'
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

const available = countries.filter((p) => divisionCountries.includes(p.id))
const names = new Map(available.map((p) => [p.id, p.name]))
type Props = { s: Studio; m: WorldMapMark }

export function DivisionScope({ s, m }: Props) {
  const current = m.divisions?.country ?? ''
  const key = m.divisions ? divisionKey(m.divisions) : ''
  const options = regionSets.filter((k) => k.startsWith(current + ':'))
  const selected = !current && s.regions.length === 1 && !s.points.length ? s.regions[0] : undefined
  const [pending, offer] = useState<string>()
  useEffect(() => offer(undefined), [m])
  const count = m.divisions?.regions?.length ?? 0
  const change = (key: string) => (count ? offer(key) : s.divisions(key))
  return (
    <>
      <div className="ms-row">
        <SearchSelect
          aria-label="주·도 지도"
          title="국가를 골라 주·도 단위로 편집"
          value={current}
          onValueChange={change}
        >
          <option value="">국가 단위</option>
          <optgroup label="주·도 단위로 확대">
            {available.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        </SearchSelect>
        {current && (
          <button
            className="ms-field ms-div-fit"
            aria-label={m.divisions?.scheme ? '권역 전체 맞춤' : '주·도 전체 맞춤'}
            title={current === '840' ? '미국 본토에 맞추기' : schemeName(key) + ' 전체에 맞추기'}
            onClick={() => s.divisions(key)}
          >
            <Scan />
          </button>
        )}
      </div>
      {!!options.length && (
        <SearchSelect aria-label="지역 구분 기준" value={key} onValueChange={change}>
          <option value={current}>행정구역 · 주·도</option>
          {options.map((k) => (
            <option key={k} value={k}>
              {schemeName(k)}
            </option>
          ))}
        </SearchSelect>
      )}
      {selected && names.has(selected) && (
        <button className="ms-field" onClick={() => s.divisions(selected)}>
          <MapPinned />
          {names.get(selected)} 주·도 편집
        </button>
      )}
      {current && (
        <small>
          {names.get(current)} · {divisionRows(key).length}개 {m.divisions?.scheme ? '권역' : '행정구역'}
          {current === '840' ? ' · 알래스카·하와이는 검색 후 확대' : ''}
        </small>
      )}
      {pending !== undefined && (
        <div role="alert" className="ms-note">
          <p>
            {names.get(current)} {schemeName(key)} 표시 {count}개가 지워집니다. 국가별 표시와 지점은 유지됩니다.
          </p>
          <div className="ms-row">
            <button onClick={() => offer(undefined)}>취소</button>
            <button className="ms-primary" onClick={() => s.divisions(pending)}>
              표시 지우고 전환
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
  const unit = d.scheme ? '권역' : '주·도'
  const kind = d.boundaries ?? 'all'
  return (
    <details className="ms-detail" open>
      <summary>
        <ChevronDown />
        {unit} 경계 <small>{names.get(d.country)}</small>
      </summary>
      <div className="ms-segments" role="group" aria-label={unit + ' 경계'}>
        {(
          [
            ['all', '전체'],
            ['contrast', '다른 색만'],
            ['none', '없음'],
          ] as const
        ).map(([id, name]) => (
          <button key={id} aria-pressed={kind === id} onClick={() => patch({ boundaries: id })}>
            {name}
          </button>
        ))}
      </div>
      {kind !== 'none' && (
        <div className="ms-row">
          <Swatch
            label={unit + ' 경계색'}
            color={d.stroke ?? m.stroke ?? '#1a1a1a'}
            change={(stroke) => patch({ stroke }, 'division-stroke')}
          />
          <Measure
            name={unit + ' 경계 굵기'}
            value={d.strokeWidth ?? 0.55}
            min={0.05}
            max={8}
            step={0.05}
            onChange={(strokeWidth, k) => patch({ strokeWidth }, k)}
          />
          <Toggle checked={!!d.dash?.length} change={(on) => patch({ dash: on ? [2, 1.5] : [] })}>
            점선
          </Toggle>
        </div>
      )}
      {['840', '124'].includes(d.country) && (
        <button
          className="ms-field"
          onClick={() => {
            s.feature('water')
            s.change({ ...m, lakes: { ...m.lakes, rank: undefined, names: [...greatLakes] } })
          }}
          title="오대호와 세인트클레어호만 표시"
        >
          오대호 표시
        </button>
      )}
      <Toggle checked={!!d.isolate} change={(isolate) => patch({ isolate })}>
        주변 국가 숨기기
      </Toggle>
      {kind === 'contrast' && <small>같은 음영·무늬를 가진 이웃 지역은 경계 없이 이어집니다.</small>}
      {d.scheme === 'language' ? (
        <small title={belgiumCredit}>
          <a href={belgiumSource} target="_blank" rel="noreferrer" className="underline">
            SIG-GR 2026 · NGI-Belgium · Statbel
          </a>{' '}
          독일어권 경계와 Natural Earth를 합쳐 단순화했습니다.{' '}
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
          {d.scheme ? schemeName(divisionKey(d)) + ' 구분입니다.' : 'Natural Earth의 현대 행정구역입니다.'} 시대와
          출제 기준에 맞는지 확인하세요.
        </small>
      )}
    </details>
  )
}
