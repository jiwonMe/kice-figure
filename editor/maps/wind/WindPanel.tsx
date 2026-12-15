import { SearchSelect } from '@/components/ui/search-select'
import { useState } from 'react'
import { ChevronDown, Plus, Table2, Wind, X, LocateFixed } from 'lucide-react'
import type { Studio } from '../useMapStudio'
import { Measure, Toggle, Swatch, LabelField } from '../MapInputs'
import { pinIndex } from '../../../src/maps/map-labels'
import {
  compass,
  windCaption,
  windRings,
  windStep,
  windStroke,
  windZero,
  type WindStyle,
} from '../../../src/maps/wind/model'
import { windKey } from '../../../src/maps/wind/geometry'
import {
  changeWind,
  directionsOf,
  pasteWind,
  styleWind,
  setWindValue,
  toggleWindKey,
  windIds,
  windTable,
  windTotal,
  withWind,
} from '../../../src/maps/wind/edit'
import './wind.css'

export function toggleWind(s: Studio, remove: boolean) {
  s.change(withWind(s.m, s.points, !remove, s.items), s.ids)
  if (!remove) s.notify('예시 관측값으로 만들었습니다. 방위별 값을 입력하거나 표를 붙여 넣으세요.')
}
function Table({ s, ids }: { s: Studio; ids: string[] }) {
  const [draft, edit] = useState<string>()
  const [error, report] = useState('')
  const text = windTable(s.m, ids)
  function save() {
    try {
      const m = pasteWind(s.m, ids, draft ?? text)
      s.change(m, s.ids)
      report('')
      edit(undefined)
      s.notify(ids.length + '곳의 풍향별 관측값을 바꿨습니다.')
    } catch (e) {
      report((e as Error).message)
    }
  }
  return (
    <details className="ms-detail ms-wind-table">
      <summary>
        <Table2 />
        풍향표 붙여넣기
        <ChevronDown />
      </summary>
      <small>선택 순서대로 한 지점에 한 줄씩 입력하세요. 북쪽부터 시계 방향으로 8개 또는 16개 값입니다.</small>
      <textarea
        className="ms-input"
        aria-label="풍향별 관측 비율 표"
        value={draft ?? text}
        rows={Math.min(8, Math.max(ids.length, 3))}
        wrap="off"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          edit(e.target.value)
          report('')
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            save()
          }
        }}
      />
      {error && <small role="alert">{error}</small>}
      <button className="ms-field" onClick={save}>
        풍향표 {ids.length}곳에 적용
      </button>
    </details>
  )
}
export function WindPanel({ s }: { s: Studio }) {
  const [site, view] = useState('')
  const [lock, retain] = useState(false)
  const { m, points } = s
  const all = windIds(m)
  const ids = points.filter((id) => all.includes(id))
  const style = m.windStyle
  if (!points.length)
    return all.length ? (
      <section className="ms-section">
        <button className="ms-field" onClick={() => s.select(all)}>
          <Wind />
          풍향도 {all.length}개 편집
        </button>
      </section>
    ) : null
  const add = (
    <button className="ms-field" onClick={() => toggleWind(s, false)}>
      <Plus />
      풍향도 추가
    </button>
  )
  if (!style || !ids.length) return <section className="ms-section">{add}</section>
  const id = ids.includes(site) ? site : ids[0],
    p = m.pins![pinIndex(id)].windRose!
  const sum = windTotal(p)
  const key = windKey(style)
  const set = (patch: Partial<WindStyle>, tx?: string) => s.change(styleWind(m, patch), s.ids, tx)
  const move = (value: number, tx?: string) =>
    s.change(
      changeWind(m, ids, (q) => ({ ...q, radius: value })),
      s.ids,
      tx,
    )
  return (
    <section className="ms-section ms-wind-panel">
      <h3>
        <Wind />
        풍향별 관측 비율
        <button
          data-ui-hint="" aria-description="관측소 위치에 맞추기"
          aria-label="풍향도 위치 초기화"
          onClick={() =>
            s.change(
              changeWind(m, ids, (q) => ({ ...q, dx: 0, dy: 0 })),
              s.ids,
            )
          }
        >
          <LocateFixed />
        </button>
        <button data-ui-hint="" aria-label="풍향도 제거" onClick={() => toggleWind(s, true)}>
          <X />
        </button>
      </h3>
      {ids.length < points.length && add}
      {ids.length > 1 && (
        <SearchSelect aria-label="풍향도 관측소" value={id} onValueChange={view}>
          {ids.map((k, i) => (
            <option value={k} key={k}>
              {i + 1}. {s.title(k, true)}
            </option>
          ))}
        </SearchSelect>
      )}
      <div className="ms-row">
        <SearchSelect
          aria-label="풍향 방위 수"
          value={p.values.length}
          onValueChange={(next) => {
            const n = Number(next) as 8 | 16
            const chart = directionsOf(p, n)
            if (chart.values.some((v) => v > 100)) {
              s.notify('합쳐진 방위가 100%를 넘습니다. 관측값을 확인하세요.')
              return
            }
            s.change(
              changeWind(m, [id], () => chart),
              s.ids,
            )
            s.notify(n === 8 ? '사이 방위의 값을 양옆에 절반씩 나눴습니다.' : '새 방위의 값은 0%입니다.')
          }}
        >
          <option value={8}>8방위</option>
          <option value={16}>16방위</option>
        </SearchSelect>
        <Measure name="풍향도 반경" value={p.radius ?? style.radius} min={3} max={800} onChange={move} />
      </div>
      <div className="ms-row">
        <Toggle
          tip="한 방위를 바꾸면 나머지를 비례 조절합니다. 캔버스에서는 Alt를 누르고 끄세요."
          checked={lock && sum <= 100}
          disabled={sum > 100}
          change={retain}
        >
          합계 유지
        </Toggle>
        <span className="ms-wind-total" data-excess={sum > 100 || undefined}>
          합계 {+sum.toFixed(2)}%
        </span>
      </div>
      {sum > 100 && <small role="alert">합계가 100%를 넘습니다. 방위별 비율을 확인하세요.</small>}
      <div className="ms-wind-fields">
        {compass(p.values.length).map((label, i) => (
          <Measure
            key={label}
            min={0}
            max={100}
            unit="%"
            name={label}
            value={+p.values[i].toFixed(4)}
            onChange={(v, k) =>
              s.change(
                changeWind(m, [id], (r) => setWindValue(r, i, v, lock)),
                s.ids,
                k,
              )
            }
          />
        ))}
      </div>
      <small>
        북쪽부터 시계 방향 · 손잡이 드래그로 조절
        <br />
        Shift 1%p씩 · Alt 합계 유지
      </small>
      <Table key={ids.join(',')} s={s} ids={ids} />
      <details className="ms-detail">
        <summary>
          공통 눈금과 색<ChevronDown />
        </summary>
        <div className="ms-row">
          <Measure
            name="간격"
            value={windStep(style)}
            min={1}
            max={100}
            unit="%"
            onChange={(step, k) => set({ step }, k)}
          />
          <Measure
            name="기준원"
            value={windRings(style)}
            min={1}
            max={5}
            step={1}
            onChange={(n, k) => set({ rings: Math.round(n) }, k)}
          />
        </div>
        <div className="ms-row">
          <Measure
            name="중심 공백"
            value={+(windZero(style) * 100).toFixed(1)}
            unit="%"
            min={0}
            max={80}
            onChange={(n, k) => set({ zero: n / 100 }, k)}
          />
          <Measure
            name="굵기"
            value={windStroke(style)}
            max={10}
            onChange={(strokeWidth, k) => set({ strokeWidth }, k)}
          />
          <Swatch label="풍향도 채우기" color={style.fill ?? '#e5e5e5'} change={(fill) => set({ fill })} />
        </div>
      </details>
      <Toggle checked={!!key} change={(on) => s.change(toggleWindKey(m, on, s.items), s.ids)}>
        풍향 범례
      </Toggle>
      {key && (
        <>
          <LabelField
            multiline
            label="풍향 범례 제목"
            value={key.l.label ?? windCaption}
            change={(label) => set({ legend: { ...key.l, label } })}
          />
          <div className="ms-row">
            <Measure
              name="범례 글자"
              value={key.fs}
              min={3}
              max={80}
              onChange={(fontSize, k) =>
                set({ legend: { ...key.l, fontSize, width: undefined, height: undefined } }, k)
              }
            />
            <SearchSelect
              aria-label="풍향 범례 기호"
              value={key.l.sample ?? 'fill'}
              onValueChange={(next) => set({ legend: { ...key.l, sample: next as 'line' | 'fill' } })}
            >
              <option value="fill">면</option>
              <option value="line">선</option>
            </SearchSelect>
          </div>
        </>
      )}
    </section>
  )
}
