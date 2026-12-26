import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useState } from 'react'
import { Table2, Plus, Trash2, ChevronDown, FileSpreadsheet, X } from 'lucide-react'
import { clearMapClasses, mapBreaks, grayClasses, defaultLegend } from '../../src/maps/map-data'
import { binLabel, type MapClasses } from '../../src/maps/map-regions'
import { rowsOf } from '../../src/maps/map-edit'
import { LabelField, Swatch, Measure, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

export function MapClassesPanel({ s }: { s: Studio }) {
  const { m } = s,
    c = m.classes
  const values = rowsOf(m).flatMap((r) => (r.value === undefined ? [] : [r.value]))
  const set = (classes: MapClasses, key?: string) => s.change({ ...m, classes }, s.ids, key)
  const active = s.regions.length === 1 ? s.rows.get(s.regions[0]) : undefined
  const [method, methodOf] = useState<'equal' | 'quantile'>('equal')
  function rebin(n: number, rule = method) {
    if (!c) return
    const breaks = mapBreaks(values, n, rule)
    set(grayClasses(breaks, c.legend))
  }
  function clear() {
    if (!c) return
    s.change(clearMapClasses(m))
  }
  if (!c)
    return (
      <section className="ms-section">
        <h3>
          <Table2 />
          {t('단계구분도')}
        </h3>
        <button
          className="ms-field"
          onClick={() => {
            s.feature('classes')
            set(grayClasses([10, 20], defaultLegend(m)))
          }}
        >
          <Plus />
          {t('수치 구간 만들기')}
        </button>
        <button className="ms-field" onClick={() => s.data(true)}>
          <FileSpreadsheet />
          {t('자료 붙여넣기')}
        </button>
      </section>
    )
  return (
    <details className="ms-accordion" open>
      <summary>
        <ChevronDown />
        {t('단계구분도')}<small>{t('{0}구간', c.colors.length)}</small>
      </summary>
      <section className="ms-section">
        <button className="ms-field" onClick={() => s.data(true)}>
          <FileSpreadsheet />
          {t('자료 붙여넣기')}
        </button>
        {s.regions.length === 1 && (
          <div className="ms-row">
            <b>{s.title(s.regions[0])}</b>
            <Measure
              name={t('자료 값')}
              min={-1e9}
              max={1e9}
              value={active?.value ?? 0}
              onChange={(value, k) => s.style({ value, fill: undefined }, k)}
            />
            {active?.value !== undefined ? (
              <button data-ui-hint="" aria-label={t('자료 값 지우기')} onClick={() => s.style({ value: undefined })}>
                <X />
              </button>
            ) : (
              <button data-ui-hint="" aria-description={t('0으로 입력')} onClick={() => s.style({ value: 0, fill: undefined })}>
                0
              </button>
            )}
          </div>
        )}
        <div className="ms-row">
          <SearchSelect
            aria-label={t('구간 계산법')}
            value={method}
            onValueChange={(next) => methodOf(next as typeof method)}
          >
            <option value="equal">{t('등간격')}</option>
            <option value="quantile">{t('분위수')}</option>
          </SearchSelect>
          <button className="ms-field" disabled={new Set(values).size < 2} onClick={() => rebin(c.colors.length)}>
            {t('구간 재계산')}
          </button>
        </div>
        {c.colors.map((color, i) => (
          <div className="ms-bin" key={i}>
            <Swatch
              color={color}
              label={t('{0}번째 음영', i + 1)}
              change={(v) => set({ ...c, colors: c.colors.with(i, v) }, 'color' + i)}
            />
            {i > 0 ? (
              <Measure
                name={t('경계 {0}', i)}
                min={c.breaks[i - 2] ?? -1e9}
                max={c.breaks[i] ?? 1e9}
                value={c.breaks[i - 1]}
                onChange={(v, k) => {
                  if ((i > 1 && c.breaks[i - 2] >= v) || (i < c.breaks.length && v >= c.breaks[i])) {
                    s.notify(t('경계값은 작은 수부터 입력하세요.'))
                    return
                  }
                  set({ ...c, breaks: c.breaks.with(i - 1, v) }, k)
                }}
              />
            ) : (
              <span>{t('첫 구간')}</span>
            )}
            {c.legend ? (
              <LabelField
                label={t('범례 {0}', (i + 1))}
                value={c.legend.labels?.[i] ?? ''}
                placeholder={binLabel(c.breaks, i)}
                change={(text) => {
                  if (!c.legend) return
                  const labels = c.colors.map((_, j) =>
                    j === i
                      ? text.trim() || binLabel(c.breaks, j)
                      : (c.legend?.labels?.[j] ?? binLabel(c.breaks, j)),
                  )
                  set({ ...c, legend: { ...c.legend, labels } })
                }}
              />
            ) : (
              <small>{binLabel(c.breaks, i)}</small>
            )}
          </div>
        ))}
        <div className="ms-row">
          <button
            className="ms-field"
            disabled={c.breaks.length === 1}
            onClick={() =>
              set({
                ...c,
                breaks: c.breaks.slice(0, -1),
                colors: c.colors.slice(0, -1),
                legend: c.legend && { ...c.legend, labels: undefined },
              })
            }
          >
            {t('− 구간')}
          </button>
          <button
            className="ms-field"
            disabled={c.colors.length >= 10}
            onClick={() =>
              set({
                ...c,
                breaks: [...c.breaks, c.breaks.at(-1)! + 10],
                colors: [...c.colors, '#242424'],
                legend: c.legend && { ...c.legend, labels: undefined },
              })
            }
          >
            {t('+ 구간')}
          </button>
        </div>
        <Toggle checked={!!c.legend} change={(v) => set({ ...c, legend: v ? defaultLegend(m) : undefined })}>
          {t('범례 표시')}
        </Toggle>
        {c.legend && (
          <Measure
            value={c.legend.fontSize ?? 13}
            name={t('범례 글자')}
            onChange={(fontSize, key) => set({ ...c, legend: { ...c.legend!, fontSize } }, key)}
          />
        )}
        <button className="ms-danger" onClick={clear}>
          <Trash2 />{t('값 지우고 음영만 남기기')}
        </button>
      </section>
    </details>
  )
}
