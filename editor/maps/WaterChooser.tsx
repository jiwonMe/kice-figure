import { useMemo, useState } from 'react'
import { Search, X, Check } from 'lucide-react'
import { findWater, waterChoices, type WaterType } from '../../src/maps/water-choices'
import type { WorldMapMark } from '../../src/maps/world-types'

type Props = { m: WorldMapMark; type: WaterType; name: string; set: (names: string[] | undefined) => void }
export function WaterChooser({ m, type, name, set }: Props) {
  const [query, filter] = useState('')
  const [more, limit] = useState(35)
  const names = m[type]?.names ?? []
  const choices = useMemo(
    () => waterChoices(m, type),
    [
      m.scale,
      m.width,
      m.height,
      m.offsetX,
      m.equator,
      m.clipAngle,
      m.centerLatitude,
      m.centralMeridian,
      m.stretchY,
      m.parallel,
      m.projection,
      type,
    ],
  )
  const results = findWater(choices, query)
  const selected = (row: { names: string[] }) => row.names.some((n) => names.includes(n))
  const current = choices.filter(selected)
  const toggle = (row: { names: string[] }) =>
    set(selected(row) ? names.filter((n) => !row.names.includes(n)) : [...names, ...row.names])
  return (
    <div className="ms-water-chooser">
      <div className="ms-filter">
        <Search />
        <input
          type="search"
          autoComplete="off"
          placeholder={name + ' 이름 검색'}
          aria-label={name + ' 이름 검색'}
          value={query}
          onChange={(e) => {
            filter(e.target.value)
            limit(35)
          }}
          onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing && e.key === 'Enter' && results[0]) {
              e.preventDefault()
              toggle(results[0])
              e.currentTarget.select()
            }
          }}
        />
        {query && (
          <button title="검색어 지우기" onClick={() => filter('')}>
            <X />
          </button>
        )}
      </div>
      {current.length > 0 && (
        <div className="ms-water-tags">
          {current.map((c) => (
            <button key={c.label} onClick={() => toggle(c)} aria-label={c.label + ' 빼기'}>
              {c.label}
              <X />
            </button>
          ))}
        </div>
      )}
      <div className="ms-water-list" role="group" aria-label={name + ' 직접 선택'}>
        {results.slice(0, more).map((row) => (
          <button
            key={row.label}
            aria-pressed={selected(row)}
            aria-label={row.label}
            title={row.names.join(' · ')}
            onClick={() => toggle(row)}
          >
            {selected(row) && <Check />}
            <span>{row.label}</span>
            {!row.visible && <small>도곽 밖</small>}
          </button>
        ))}
        {!results.length ? (
          <p>다른 이름이나 영문명으로 검색해 보세요.</p>
        ) : results.length > more ? (
          <button onClick={() => limit(more + 60)}>더 보기</button>
        ) : null}
      </div>
      <div className="ms-row">
        <small>{current.length ? current.length + '개 선택' : name + '을 선택하세요'}</small>
        <button className="ms-field" onClick={() => set(undefined)}>
          등급으로 표시
        </button>
      </div>
    </div>
  )
}
