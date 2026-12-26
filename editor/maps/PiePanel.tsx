import { t as tr } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useState } from 'react'
import { ChartPie, ChevronDown, ClipboardList, Plus, RotateCcw, X, WandSparkles } from 'lucide-react'
import {
  pieFont,
  pieHole,
  pieStroke,
  validatePies,
  type PieStyle,
  type PieSeries,
  type PinSlice,
} from '../../src/maps/pin-pie'
import { chartRadius } from '../../src/maps/pie-geometry'
import {
  changePies,
  changeSeries,
  pastePies,
  pieData,
  resizePie,
  rotatePie,
  stylePies,
  setPies,
  withPieKey,
} from '../../src/maps/pie-edit'
import { pinIndex } from '../../src/maps/map-labels'
import type { MapObject } from '../../src/maps/map-places'
import { LabelField, Measure, Swatch, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'
import './map-pies.css'

export function togglePies(s: Studio, remove: boolean) {
  s.change(setPies(s.m, s.points, remove ? 'remove' : 'add', s.items), s.ids)
  if (!remove) s.notify(tr('예시값으로 만들었습니다. 지점별 원그래프에서 실제 자료를 입력하세요.'))
}

function Table({ s, ids }: { s: Studio; ids: string[] }) {
  const [draft, set] = useState<string>(),
    [error, report] = useState('')
  const data = pieData(s.m, ids)
  function submit() {
    try {
      s.change(pastePies(s.m, ids, draft ?? data), s.ids)
      report('')
      set(undefined)
    } catch (e) {
      report((e as Error).message)
    }
  }
  return (
    <details className="ms-detail ms-pie-data">
      <summary>
        <ClipboardList />{tr('표 붙여넣기')}
        <ChevronDown />
      </summary>
      <small>{tr('선택 순서대로 한 지점에 한 행씩, 열은 탭이나 쉼표로 구분하세요. 제목 행은 빼세요.')}</small>
      <b>{s.m.pieStyle!.series.map((q) => q.text).join(' · ')}</b>
      <textarea
        className="ms-input"
        aria-label={tr('지점별 구성비 자료')}
        rows={Math.max(2, Math.min(6, ids.length))}
        spellCheck={false}
        value={draft ?? data}
        onChange={(e) => {
          set(e.target.value)
          report('')
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            e.stopPropagation()
            submit()
          }
          if (e.key === 'Escape') {
            e.stopPropagation()
            set(undefined)
            report('')
            e.currentTarget.blur()
          }
        }}
      />
      {error && <small role="alert">{error}</small>}
      <button className="ms-field" onClick={submit}>
        {tr('선택한 {0}곳에 적용', ids.length)}
      </button>
    </details>
  )
}
export function PiePanel({ s }: { s: Studio }) {
  const { m, points } = s
  const [site, show] = useState('')
  const ids = points.filter((id) => !!m.pins?.[pinIndex(id)]?.pie)
  const style = m.pieStyle
  const any = m.pins?.flatMap((p, i) => (p.pie ? ['pin:' + i] : [])) ?? []
  if (!points.length) {
    return any.length ? (
      <section className="ms-section">
        <button className="ms-field" onClick={() => s.select(any)}>
          <ChartPie />
          {tr('원그래프 {0}개 편집', any.length)}
        </button>
      </section>
    ) : null
  }
  const add = (
    <button className="ms-field" onClick={() => togglePies(s, false)}>
      <ChartPie />
      {tr('구성비 원그래프 추가')}
    </button>
  )
  if (!ids.length || !style) return <section className="ms-section">{add}</section>
  const chosen = ids.includes(site) ? site : ids[0]
  const p = m.pins![pinIndex(chosen)].pie!
  const fs = pieFont(style)
  const sum = p.slices.reduce((t, q) => t + q.value, 0)
  function save(fn: () => MapObject, k?: string) {
    try {
      const next = fn()
      validatePies(next)
      s.change(next, s.ids, k)
    } catch (e) {
      s.notify((e as Error).message)
    }
  }
  const common = (patch: Partial<PieStyle>, k?: string) => save(() => stylePies(m, patch), k)
  const entry = (i: number, patch: Partial<PieSeries>, k?: string) =>
    common({ series: style.series.map((v, j) => (i === j ? { ...v, ...patch } : v)) }, k)
  const slice = (i: number, patch: Partial<PinSlice>, k?: string) =>
    save(
      () =>
        changePies(m, [chosen], (p) => ({
          ...p,
          slices: p.slices.map((q, j) => (j === i ? { ...q, ...patch } : q)),
        })),
      k,
    )
  const display = style.display ?? 'percent'
  return (
    <section className="ms-section ms-pie-panel">
      <h3>
        <ChartPie />
        {tr('지점별 원그래프')}
        <button
          data-ui-hint=""
          aria-label={tr('원그래프 위치 정돈')}
          onClick={() => save(() => setPies(m, ids, 'fit', s.items))}
        >
          <WandSparkles />
        </button>
        <button data-ui-hint="" aria-label={tr('선택 원그래프 제거')} onClick={() => togglePies(s, true)}>
          <X />
        </button>
      </h3>
      {points.length > ids.length && add}
      {ids.length > 1 && (
        <SearchSelect aria-label={tr('값을 편집할 지점')} value={chosen} onValueChange={show}>
          {ids.map((id, i) => (
            <option key={id} value={id}>
              {i + 1}. {s.title(id, true)} · {s.byId.get(id)?.pin?.pie?.center?.text || tr('값 편집')}
            </option>
          ))}
        </SearchSelect>
      )}
      <div className="ms-row">
        <b>{tr('항목 · 색 · 무늬')}</b>
        <small>{tr('합계 {0}', +sum.toPrecision(9))}</small>
        <button
          data-ui-hint=""
          aria-label={tr('구성 항목 추가')}
          disabled={style.series.length >= 10}
          onClick={() => save(() => changeSeries(m))}
        >
          <Plus />
        </button>
      </div>
      {p.slices.map((q, i) => {
        const item = style.series[i]
        const name = item.text || tr('항목 {0}', (i + 1))
        const pattern = item.pattern?.kind ?? 'none'
        return (
          <div className="ms-pie-series" key={i}>
            <Swatch
              label={tr('{0} 채우기', name)}
              color={item.fill}
              change={(fill) => entry(i, { fill }, 'pie-fill:' + i)}
            />
            <SearchSelect
              aria-label={tr('{0} 무늬', name)}
              value={pattern}
              title={tr('무늬')}
              onValueChange={(next) => {
                const kind = next
                const pattern =
                  kind === 'none'
                    ? undefined
                    : {
                        kind: kind === 'dots' ? ('dots' as const) : ('hatch' as const),
                        spacing: fs * 0.35,
                        size: fs * 0.047,
                        ...(kind === 'dots' && { pitch: fs * 0.7 }),
                      }
                entry(i, { pattern })
              }}
            >
              <option value="none">—</option>
              <option value="dots">⠿</option>
              <option value="hatch">╱</option>
              {!['none', 'dots', 'hatch'].includes(pattern) && <option value={pattern}>{tr('기타')}</option>}
            </SearchSelect>
            <LabelField
              label={tr('구성 항목 {0} 이름', (i + 1))}
              value={item.text}
              change={(text) => entry(i, { text })}
            />
            <Measure
              name={tr('{0} 값', name)}
              min={0}
              max={1e12}
              value={q.value}
              onChange={(value, k) => slice(i, { value }, k)}
            />
            <button
              data-ui-hint=""
              aria-label={tr('{0} 항목 제거', name)}
              disabled={style.series.length <= 2}
              onClick={() => save(() => changeSeries(m, i))}
            >
              <X />
            </button>
            {q.text != null && (
              <button
                className="ms-pie-reset"
                data-ui-hint="" aria-description={tr('계산된 수치로 복원')}
                onClick={() => slice(i, { text: undefined })}
              >
                <RotateCcw />
                {q.text}
              </button>
            )}
          </div>
        )
      })}
      <small>{tr('항목과 무늬는 공통입니다. 수치는 선택한 한 지점에만 적용됩니다.')}</small>
      <Table s={s} ids={ids} key={ids.join(',') + style.series.length} />
      {pieHole(style) > 0 && (
        <LabelField
          label={tr('가운데 문구')}
          value={p.center?.text ?? ''}
          placeholder={tr('가운데 문구 · 총량, 단위')}
          multiline
          change={(text) => save(() => changePies(m, [chosen], (q) => ({ ...q, center: { ...q.center, text } })))}
        />
      )}
      <div className="ms-duo">
        <Measure
          name={tr('반경')}
          max={600}
          min={3}
          value={chartRadius(style, p)}
          onChange={(v, k) => save(() => changePies(m, [chosen], (q) => resizePie(style, q, v)), k)}
        />
        <Measure
          name={tr('회전')}
          min={-360}
          max={360}
          value={p.start ?? 0}
          onChange={(v, k) => save(() => changePies(m, [chosen], (q) => rotatePie(q, v)), k)}
        />
      </div>
      <div className="ms-row">
        <Toggle checked={!!style.legend} change={(show) => save(() => withPieKey(m, show, s.items))}>
          {tr('공통 범례')}
        </Toggle>
        <SearchSelect
          value={display}
          aria-label={tr('수치 표시')}
          onValueChange={(next) => common({ display: next as PieStyle['display'] })}
        >
          <option value="percent">{tr('구성비 (%)')}</option>
          <option value="value">{tr('자료값')}</option>
          <option value="none">{tr('수치 숨김')}</option>
        </SearchSelect>
      </div>
      <details className="ms-detail">
        <summary>
          {tr('공통 모양')}
          <ChevronDown />
        </summary>
        <div className="ms-duo">
          <Measure
            name={tr('안쪽 %')}
            min={0}
            max={85}
            value={pieHole(style) * 100}
            onChange={(v, k) => common({ hole: v / 100 }, k)}
          />
          <Measure name={tr('글자')} min={1} value={fs} onChange={(fontSize, k) => common({ fontSize }, k)} />
          <Measure
            name={tr('윤곽선')}
            min={0.05}
            max={12}
            step={0.05}
            value={pieStroke(style)}
            onChange={(strokeWidth, k) => common({ strokeWidth }, k)}
          />
          {display === 'percent' && (
            <Measure
              name={tr('소수 자리')}
              min={0}
              max={3}
              step={1}
              value={style.decimals ?? 1}
              onChange={(decimals, k) => common({ decimals }, k)}
            />
          )}
          {style.legend && (
            <Measure
              name={tr('범례 글자')}
              min={1}
              value={style.legend.fontSize ?? fs * 1.17}
              onChange={(fontSize, k) => common({ legend: { ...style.legend!, fontSize } }, k)}
            />
          )}
          {style.legend && (
            <Measure
              name={tr('행 간격')}
              min={0}
              value={style.legend.spacing ?? (style.legend.fontSize ?? fs * 1.17) * 0.42}
              onChange={(spacing, k) => common({ legend: { ...style.legend!, spacing } }, k)}
            />
          )}
        </div>
      </details>
    </section>
  )
}
