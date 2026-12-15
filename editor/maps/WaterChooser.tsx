import { Fragment, useEffect, useMemo, useState } from 'react'
import { Search, X, Check, ChevronDown, ChevronRight, Minus } from 'lucide-react'
import {
  findWater,
  waterChoices,
  chooseWater,
  waterPath,
  type WaterType,
  type WaterChoice,
} from '../../src/maps/water-choices'
import type { WorldMapMark } from '../../src/maps/world-types'

type WaterFocus = { type: WaterType; names: string[] }
export function WaterPreview({ m, focus }: { m: WorldMapMark; focus: WaterFocus }) {
  const d = useMemo(() => waterPath(m, focus.type, focus.names), [m, focus])
  if (!d) return null
  return (
    <g
      data-water-preview={focus.names.join(',')}
      pointerEvents="none"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} stroke="white" opacity={0.8} strokeWidth={5} vectorEffect="non-scaling-stroke" />
      <path
        d={d}
        stroke="var(--ms-blue)"
        strokeWidth={2.5}
        fill={focus.type === 'lakes' ? 'var(--ms-blue)' : 'none'}
        fillOpacity={0.2}
        vectorEffect="non-scaling-stroke"
      />
    </g>
  )
}
type Props = {
  m: WorldMapMark
  type: WaterType
  name: string
  focus: (value?: WaterFocus) => void
  set: (names: string[] | undefined) => void
}
export function WaterChooser({ m, type, name, set, focus }: Props) {
  const [open, expand] = useState('')
  useEffect(() => () => focus(), [focus])
  function preview(names: string[]) {
    return {
      onMouseEnter: () => focus({ type, names }),
      onMouseLeave: () => focus(),
      onFocus: () => focus({ type, names }),
      onBlur: () => focus(),
    }
  }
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
      m.seam,
      m.millerFactor,
      m.coordinateGrid,
      m.projection,
      type,
    ],
  )
  const results = findWater(choices, query)
  const selected = (row: { names: string[] }) => row.names.some((n) => names.includes(n))
  const current = choices.filter(selected)
  const toggle = (row: WaterChoice) => set(chooseWater(names, row.names))
  const remove = (row: WaterChoice) => set(chooseWater(names, row.names, []))
  const count = (row: WaterChoice) => row.names.filter((n) => names.includes(n)).length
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
            <button
              key={c.label}
              onClick={() => {
                focus()
                remove(c)
              }}
              {...preview(c.names.filter((n) => names.includes(n)))}
              aria-label={c.label + ' 빼기'}
            >
              {c.label}
              {count(c) < c.names.length && ' ' + count(c) + '/' + c.names.length}
              <X />
            </button>
          ))}
        </div>
      )}
      <div className="ms-water-list" role="group" aria-label={name + ' 직접 선택'}>
        {results.slice(0, more).map((row) => {
          const n = count(row),
            mixed = n > 0 && n < row.names.length,
            expanded = open === row.label
          return (
            <Fragment key={row.label}>
              <div className="ms-water-group">
                <button
                  aria-pressed={mixed ? 'mixed' : n > 0}
                  aria-label={row.label}
                  title={mixed ? '나머지 구간도 선택' : row.names.join(' · ')}
                  onClick={() => {
                    focus()
                    toggle(row)
                  }}
                  {...preview(row.names)}
                >
                  {mixed ? <Minus /> : n > 0 && <Check />}
                  <span>{row.label}</span>
                  {!row.visible && <small>도곽 밖</small>}
                </button>
                {row.names.length > 1 && (
                  <button
                    aria-expanded={expanded}
                    aria-label={row.label + ' 구간 선택'}
                    title="이름별로 구간을 선택하고 지도에서 미리 보세요"
                    onClick={() => {
                      focus()
                      expand(expanded ? '' : row.label)
                    }}
                  >
                    {mixed ? n + '/' : ''}
                    {row.names.length}구간{expanded ? <ChevronDown /> : <ChevronRight />}
                  </button>
                )}
              </div>
              {expanded && (
                <div className="ms-water-reaches" role="group" aria-label={row.label + ' 구간'}>
                  {row.names.map((n) => (
                    <button
                      key={n}
                      title="지도에서 미리 보기 · Alt+클릭으로 이 구간만"
                      aria-label={row.label + ' · ' + n}
                      aria-pressed={names.includes(n)}
                      onClick={(e) => {
                        focus()
                        set(e.altKey ? chooseWater(names, row.names, [n]) : chooseWater(names, [n]))
                      }}
                      {...preview([n])}
                    >
                      {names.includes(n) && <Check />}
                      <span>{n}</span>
                      {!row.visibleNames.includes(n) && <small>도곽 밖</small>}
                    </button>
                  ))}
                  {row.visibleNames.length > 0 && row.visibleNames.length < row.names.length && (
                    <button
                      aria-label={row.label + ' 도곽 안 구간만 선택'}
                      onClick={() => {
                        focus()
                        set(chooseWater(names, row.names, row.visibleNames))
                      }}
                      {...preview(row.visibleNames)}
                    >
                      도곽 안 구간만 선택
                    </button>
                  )}
                </div>
              )}
            </Fragment>
          )
        })}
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
