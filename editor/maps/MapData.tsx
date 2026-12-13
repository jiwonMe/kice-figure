import { recomposeKorea } from '../../src/maps/map-compose'
import { useMemo, useState } from 'react'
import { Table2, Copy, Check, FileSpreadsheet, Plus, Trash2, ChevronDown, AlertTriangle, X } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { readMapData, mapBreaks, mapDataText, grayClasses, defaultLegend } from '../../src/maps/map-data'
import { regionFill, binLabel, type MapClasses } from '../../src/maps/map-regions'
import { rowsOf, withRows } from '../../src/maps/map-edit'
import { LabelField, Swatch, Measure, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

export function DataImport({ s }: { s: Studio }) {
  const [raw, type] = useState('')
  const [copied, show] = useState(false)
  const [problem, report] = useState('')
  const rows = useMemo(() => readMapData(s.m, raw), [s.m, raw])
  const ready = rows.entries.size && !rows.errors.length
  const copy = async () => {
    const text = mapDataText(s.m, s.regions.length ? s.regions : undefined)
    try {
      await navigator.clipboard.writeText(text)
      show(true)
    } catch {
      type(text)
      report('아래 표를 선택해 직접 복사할 수 있습니다.')
    }
  }
  const example = s.places
    .slice(0, 3)
    .map((p, i) =>
      [p.group ? [p.group, p.name].join(' ') : p.name, [5, 20, 36][i], String.fromCharCode(65 + i)].join('\t'),
    )
    .join('\n')
  const apply = () => {
    if (!ready) return
    s.feature('data')
    const firstLegend =
      rows.map.type === 'koreaMap' && s.m.type === 'koreaMap' && rows.map.classes?.legend && !s.m.classes?.legend
        ? recomposeKorea(s.m, rows.map)
        : rows.map
    s.change(firstLegend, [...rows.entries.keys()])
    s.data(false)
    s.setTool('select')
    s.side('canvas')
  }
  return (
    <Dialog open onOpenChange={(v) => !v && s.data(false)}>
      <DialogContent
        className="map-data-dialog"
        showCloseButton={false}
        onKeyDown={(e) => {
          e.stopPropagation()
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) apply()
        }}
      >
        <DialogTitle>
          <FileSpreadsheet />
          지도 자료 붙여넣기
          <button aria-label="자료 창 닫기" onClick={() => s.data(false)}>
            <X />
          </button>
        </DialogTitle>
        <DialogDescription>
          엑셀·스프레드시트에서 지명, 값, 기호 순서로 복사하세요. 기호만 지정할 때는 값 칸을 비워 두세요. 같은
          지명은 시도까지 쓰거나 코드를 입력하세요.
        </DialogDescription>
        <div className="ms-data-grid">
          <div>
            <div className="ms-row">
              <b>지명 · 값 · 기호</b>
              <button onClick={() => void copy()}>
                {copied ? <Check /> : <Copy />}
                {copied ? '복사됨' : s.regions.length ? '선택한 자료 복사' : '기존 자료 복사'}
              </button>
            </div>
            <textarea
              autoFocus
              aria-label="지도 자료"
              placeholder={'지역\t값\t기호\n' + example}
              value={raw}
              onChange={(e) => {
                type(e.target.value)
                report('')
              }}
              spellCheck={false}
            />
            {problem && <small>{problem}</small>}
          </div>
          <div>
            <div className="ms-row">
              <b>미리보기</b>
              <span>{rows.entries.size}곳</span>
            </div>
            <div className="ms-data-preview">
              {rows.errors.length > 0 ? (
                <div role="alert">
                  <p>
                    <AlertTriangle />
                    확인이 필요한 행 {rows.errors.length}개
                  </p>
                  {rows.errors.slice(0, 10).map((t) => (
                    <p key={t}>{t}</p>
                  ))}
                </div>
              ) : rows.entries.size ? (
                [...rows.entries].map(([id, entry]) => (
                  <div key={id} className="ms-row">
                    <i style={{ background: regionFill({ id, ...entry }, rows.map.classes) }} />
                    <b>{s.title(id, true)}</b>
                    <span>{entry.value ?? '—'}</span>
                    <span>{entry.label}</span>
                  </div>
                ))
              ) : (
                <p>붙여 넣으면 지역과 숫자가 맞는지 먼저 확인할 수 있습니다.</p>
              )}
            </div>
          </div>
        </div>
        <footer className="ms-row">
          <small>
            {s.m.classes ? '기존 구간을 유지합니다.' : '수치 자료가 있으면 음영과 범례를 만듭니다.'} 나머지 지역은
            유지합니다.
          </small>
          <button onClick={() => s.data(false)}>취소</button>
          <button className="ms-primary" disabled={!ready} onClick={apply}>
            <Check />
            자료 적용
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}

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
    s.change(
      withRows(
        { ...m, classes: undefined },
        rowsOf(m).map((r) => ({ ...r, fill: regionFill(r, c), value: undefined })),
      ),
    )
  }
  if (!c)
    return (
      <section className="ms-section">
        <h3>
          <Table2 />
          단계구분도
        </h3>
        <button
          className="ms-field"
          onClick={() => {
            s.feature('classes')
            set(grayClasses([10, 20], defaultLegend(m)))
          }}
        >
          <Plus />
          수치 구간 만들기
        </button>
        <button className="ms-field" onClick={() => s.data(true)}>
          <FileSpreadsheet />
          자료 붙여넣기
        </button>
      </section>
    )
  return (
    <details className="ms-accordion" open>
      <summary>
        <ChevronDown />
        단계구분도<small>{c.colors.length}구간</small>
      </summary>
      <section className="ms-section">
        <button className="ms-field" onClick={() => s.data(true)}>
          <FileSpreadsheet />
          자료 붙여넣기
        </button>
        {s.regions.length === 1 && (
          <div className="ms-row">
            <b>{s.title(s.regions[0])}</b>
            <Measure
              name="자료 값"
              min={-1e9}
              max={1e9}
              value={active?.value ?? 0}
              onChange={(value, k) => s.style({ value, fill: undefined }, k)}
            />
            {active?.value !== undefined ? (
              <button title="자료 값 지우기" onClick={() => s.style({ value: undefined })}>
                <X />
              </button>
            ) : (
              <button title="0으로 입력" onClick={() => s.style({ value: 0, fill: undefined })}>
                0
              </button>
            )}
          </div>
        )}
        <div className="ms-row">
          <select
            aria-label="구간 계산법"
            value={method}
            onChange={(e) => methodOf(e.target.value as typeof method)}
          >
            <option value="equal">등간격</option>
            <option value="quantile">분위수</option>
          </select>
          <button className="ms-field" disabled={new Set(values).size < 2} onClick={() => rebin(c.colors.length)}>
            구간 재계산
          </button>
        </div>
        {c.colors.map((color, i) => (
          <div className="ms-bin" key={i}>
            <Swatch
              color={color}
              label={i + 1 + '번째 음영'}
              change={(v) => set({ ...c, colors: c.colors.with(i, v) }, 'color' + i)}
            />
            {i > 0 ? (
              <Measure
                name={'경계 ' + i}
                min={c.breaks[i - 2] ?? -1e9}
                max={c.breaks[i] ?? 1e9}
                value={c.breaks[i - 1]}
                onChange={(v, k) => {
                  if ((i > 1 && c.breaks[i - 2] >= v) || (i < c.breaks.length && v >= c.breaks[i])) {
                    s.notify('경계값은 작은 수부터 입력하세요.')
                    return
                  }
                  set({ ...c, breaks: c.breaks.with(i - 1, v) }, k)
                }}
              />
            ) : (
              <span>첫 구간</span>
            )}
            {c.legend ? (
              <LabelField
                label={'범례 ' + (i + 1)}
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
            − 구간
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
            + 구간
          </button>
        </div>
        <Toggle checked={!!c.legend} change={(v) => set({ ...c, legend: v ? defaultLegend(m) : undefined })}>
          범례 표시
        </Toggle>
        {c.legend && (
          <Measure
            value={c.legend.fontSize ?? 13}
            name="범례 글자"
            onChange={(fontSize, key) => set({ ...c, legend: { ...c.legend!, fontSize } }, key)}
          />
        )}
        <button className="ms-danger" onClick={clear}>
          <Trash2 />값 지우고 음영만 남기기
        </button>
      </section>
    </details>
  )
}
