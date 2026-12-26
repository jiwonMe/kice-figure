import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { CircleDot, ChevronDown, Plus, Minus } from 'lucide-react'
import { useState } from 'react'
import type { Studio } from './useMapStudio'
import { LabelField, Measure, Toggle, Swatch } from './MapInputs'
import {
  bandCaption,
  pinCircle,
  validatePinScale,
  type PinScale,
  type PinLegend,
  type PinBand,
} from '../../src/maps/pin-scale'
import { makePinScale, updateBands, type ScaleMode } from '../../src/maps/pin-scale-edit'
import { pinLegendLayout } from '../../src/maps/pin-legend'
import { pinIndex } from '../../src/maps/map-labels'
import type { MapPin } from '../../src/maps/world-types'
import './pin-scale.css'

type Apply = (value: PinScale, key?: string) => void
type Bands = Extract<PinScale, { mode: 'bands' }>
function BandsEditor({ scale, apply, minimum }: { scale: Bands; apply: Apply; minimum: number }) {
  const bands = scale.bands
  const patch = (i: number, change: Partial<PinBand>, key?: string) =>
    apply({ ...scale, bands: bands.map((b, j) => (i === j ? { ...b, ...change } : b)) }, key)
  return (
    <>
      <div className="ms-row">
        <b>{t('구간 {0}개', bands.length)}</b>
        <button
          disabled={bands.length <= Math.max(1, minimum)}
          aria-label={t('마지막 구간 삭제')}
          data-ui-hint=""
          onClick={() => apply(updateBands(scale, bands.length - 1))}
        >
          <Minus />
        </button>
        <button
          disabled={bands.length === 9}
          aria-label={t('구간 추가')}
          data-ui-hint=""
          onClick={() => apply(updateBands(scale, bands.length + 1))}
        >
          <Plus />
        </button>
      </div>
      <small>{t('시작값 이상부터 다음 구간 전까지 표시합니다.')}</small>
      {bands.map((b, i) => (
        <div key={i} className="ms-pin-band">
          <div className="ms-row">
            <Swatch
              label={t('{0}구간 색', i + 1)}
              color={b.fill}
              change={(fill) => patch(i, { fill }, 'pin-color-' + i)}
            />
            <Measure
              name={t('{0}구간 시작값', i + 1)}
              min={0}
              max={1e12}
              value={b.min}
              onChange={(min, k) => patch(i, { min }, k)}
            />
            <Measure name={t('반경')} max={500} value={b.radius} onChange={(radius, k) => patch(i, { radius }, k)} />
          </div>
          <LabelField
            label={t('{0}구간 이름', i + 1)}
            value={b.label ?? ''}
            placeholder={bandCaption(bands, i)}
            change={(v) => patch(i, { label: v || undefined })}
          />
        </div>
      ))}
    </>
  )
}
function LegendEditor({ s, scale, apply }: { s: Studio; scale: PinScale; apply: Apply }) {
  const l = scale.legend
  const k = pinLegendLayout(s.m)
  const patch = (change: Partial<PinLegend>, key?: string) => apply({ ...scale, legend: { ...l, ...change } }, key)
  return (
    <>
      <Toggle checked={!!l} change={(v) => apply({ ...scale, legend: v ? {} : undefined })}>
        {t('지점 범례')}
      </Toggle>
      {l && k && (
        <details className="ms-detail">
          <summary>
            <ChevronDown />
            {t('범례 설정')}
          </summary>
          <LabelField
            label={t('지점 범례 제목')}
            value={l.title ?? ''}
            placeholder={t('범례 제목')}
            change={(title) => patch({ title })}
          />
          <LabelField
            label={t('지점 범례 단위')}
            value={l.unit ?? ''}
            placeholder={t('단위 (만 명)')}
            change={(unit) => patch({ unit })}
          />
          <div className="ms-duo">
            <Measure
              name={t('글자 크기')}
              value={k.fs}
              min={1}
              onChange={(fontSize, key) => patch({ fontSize }, key)}
            />
            <Measure
              name={t('범례 너비')}
              value={k.width}
              max={Math.max(1200, k.width)}
              onChange={(width, key) => patch({ width }, key)}
            />
            <Measure name={t('내부 여백')} value={k.pad} min={0} onChange={(padding, key) => patch({ padding }, key)} />
            <Measure
              name={t('행 간격')}
              value={l.spacing ?? k.fs * 0.28}
              min={0}
              onChange={(spacing, key) => patch({ spacing }, key)}
            />
            <Measure
              name={t('글자 간격')}
              value={l.gap ?? k.fs * 0.32}
              min={0}
              onChange={(gap, key) => patch({ gap }, key)}
            />
            <Measure
              name={t('테두리')}
              value={k.sw}
              min={0}
              onChange={(strokeWidth, key) => patch({ strokeWidth }, key)}
            />
          </div>
          <Toggle checked={l.frame !== false} change={(frame) => patch({ frame })}>
            {t('범례 배경과 테두리')}
          </Toggle>
          <button className="ms-field" onClick={() => patch({ x: undefined, y: undefined, width: undefined })}>
            {t('오른쪽 아래에 맞춤')}
          </button>
        </details>
      )}
    </>
  )
}
function Observation({
  pins,
  scale,
  patch,
  warning,
}: {
  pins: MapPin[]
  scale: PinScale
  patch: (change: Partial<MapPin>) => void
  warning: (v: string) => void
}) {
  const point = pins[0]
  const same = pins.every((p) => p.value === point.value && p.band === point.band)
  const c = pinCircle(scale, point)
  const shared = same && point.value !== undefined
  const manual = same && point.band !== undefined
  return (
    <>
      <div className="ms-row">
        <span>{pins.length === 1 ? t('지점 값') : t('{0}곳 값', pins.length)}</span>
        <LabelField
          key={pins.map((p) => p.lon + ',' + p.lat).join(';')}
          label={t('지점 값')}
          value={shared ? String(point.value) : ''}
          placeholder={!same ? t('여러 값') : manual ? t('구간만 지정') : t('값을 입력')}
          change={(str) => {
            const v = str.trim().replace(/^\d{1,3}(,\d{3})+(\.\d+)?$/, (s) => s.replaceAll(',', ''))
            if (v && (!Number.isFinite(+v) || Number(v) < 0)) return warning(t('값은 0 이상의 숫자입니다.'))
            patch({ value: v ? Number(v) : undefined, band: undefined })
          }}
        />
      </div>
      {scale.mode === 'bands' && (
        <SearchSelect
          aria-label={t('지점 구간')}
          value={manual ? point.band : 0}
          onValueChange={(next) => patch({ value: undefined, band: +next || undefined })}
        >
          <option value="0">
            {shared
              ? c?.index === undefined
                ? t('첫 구간 미만')
                : t('{0} · 자동', bandCaption(scale.bands, c.index))
              : t('구간 직접 지정 안 함')}
          </option>
          {scale.bands.map((b, i) => (
            <option key={i} value={i + 1}>
              {t('{0}구간 · {1}', i + 1, b.label ?? bandCaption(scale.bands, i))}
            </option>
          ))}
        </SearchSelect>
      )}
      <small>
        {!same
          ? t('값이나 구간을 입력하면 선택한 모든 지점에 적용합니다.')
          : manual
            ? t('구간만 지정한 지점입니다. 숫자를 입력하면 구간이 자동으로 정해집니다.')
            : shared
              ? c?.radius
                ? t('원 둘레를 끌면 데이터는 유지하고 기호만 조절합니다.')
                : point.value === 0
                  ? t('0인 지점은 비례원 크기가 0입니다.')
                  : t('첫 구간 시작값보다 작아 원이 보이지 않습니다.')
              : t('값이 비어 있으면 원래 지점 기호로 표시합니다.')}
      </small>
      {pins.some((p) => p.band !== undefined || p.value !== undefined) && (
        <button className="ms-field" onClick={() => patch({ value: undefined, band: undefined })}>
          {t('선택 지점 값 비우기')}
        </button>
      )}
    </>
  )
}
export function PinScalePanel({ s }: { s: Studio }) {
  const [error, report] = useState('')
  const { m } = s
  const all = m.pins ?? []
  const selected = s.points.map(pinIndex).filter((i) => all[i] && !all[i].area)
  if (s.points.length && !selected.length) return null
  const scale = m.pinScale
  const order = Math.max(0, ...all.map((p) => p.band ?? 0))
  const change = (next: typeof m, key?: string) => {
    try {
      validatePinScale(next)
      report('')
      s.change(next, s.ids, key)
      if (next.pinScale) s.feature('pointScale')
    } catch (e) {
      report(e instanceof Error ? e.message : t('지점 자료를 확인해 주세요.'))
    }
  }
  const apply: Apply = (pinScale, key) => change({ ...m, pinScale }, key)
  const update = (data: Partial<MapPin>) =>
    change({ ...m, pins: all.map((p, i) => (selected.includes(i) ? { ...p, ...data } : p)) })
  const mode = (v: string) => {
    if (!v) change({ ...m, pinScale: undefined })
    else if (v === 'area' && order) report(t('구간만 있는 지점에 값을 입력한 뒤 전환하세요.'))
    else apply(makePinScale(m, v as ScaleMode))
  }
  const k = pinLegendLayout(m)
  return (
    <section className="ms-section ms-pin-scale">
      <h3>
        <CircleDot />
        {t('지점 원 크기')}
      </h3>
      <SearchSelect aria-label={t('지점 원 크기')} value={scale?.mode ?? ''} onValueChange={mode}>
        <option value="">{t('기본 기호')}</option>
        <option value="bands">{t('구간별 원 · 크기와 명암')}</option>
        <option value="area" disabled={!!order}>
          {t('비례원 · 넓이로 비교')}
        </option>
      </SearchSelect>
      {error && <small role="alert">{error}</small>}
      {scale && (
        <>
          {!!order && <small>{t('구간 번호만 있는 지점에 값을 넣으면 비례원으로 바꿀 수 있습니다.')}</small>}
          {selected.length ? (
            <Observation
              key={selected.join(',')}
              pins={selected.map((i) => all[i])}
              scale={scale}
              patch={update}
              warning={report}
            />
          ) : (
            <p>{t('지도를 클릭해 값을 넣거나 위경도 표를 붙여넣으세요.')}</p>
          )}
          {scale.mode === 'area' ? (
            <>
              <div className="ms-duo">
                <Measure
                  name={t('기준값')}
                  min={0.000001}
                  max={1e12}
                  value={scale.referenceValue}
                  onChange={(referenceValue, k) => apply({ ...scale, referenceValue }, k)}
                />
                <Measure
                  name={t('기준 반경')}
                  max={500}
                  value={scale.referenceRadius}
                  onChange={(referenceRadius, k) => apply({ ...scale, referenceRadius }, k)}
                />
              </div>
              <div className="ms-row">
                <Swatch
                  label={t('비례원 색')}
                  color={scale.fill ?? '#bbbbbb'}
                  change={(fill) => apply({ ...scale, fill }, 'pinAreaColor')}
                />
                <small>{t('값이 4배면 반경은 2배입니다.')}</small>
              </div>
            </>
          ) : (
            <BandsEditor scale={scale} apply={apply} minimum={order} />
          )}
          <Measure
            name={t('원 테두리 두께')}
            min={0}
            max={24}
            value={scale.strokeWidth ?? 0.8}
            onChange={(strokeWidth, k) => apply({ ...scale, strokeWidth }, k)}
          />
          <LegendEditor s={s} scale={scale} apply={apply} />
          {k && (k.x < 0 || k.y < 0 || k.x + k.width > m.width + 0.01 || k.y + k.height > m.height + 0.01) && (
            <small role="status">{t('범례가 도곽 밖에 있습니다. 끌어 옮기거나 범례 설정에서 크기를 줄이세요.')}</small>
          )}
        </>
      )}
    </section>
  )
}
