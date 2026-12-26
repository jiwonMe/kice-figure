import { t as tr } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { useMemo, useState, useRef } from 'react'
import { categoryTableText, isCategoryTable, readCategoryTable } from '../../src/maps/categories/table'
import type { MapPalette } from '../../src/maps/categories/palette'
import { categorySample, withCategoryKey, TablePreview, TableOptions } from './categories/TablePreview'
import { Check, Copy, FileSpreadsheet, X, AlertTriangle, MapPin, Map, PaintBucket } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { recomposeKorea } from '../../src/maps/map-compose'
import { readMapData, mapDataText } from '../../src/maps/map-data'
import { readoutText } from '../../src/maps/pin-readout'
import { isPointTable, readPinData, pinDataText, placePinData, type PinImport } from '../../src/maps/pin-data'
import { pinCircle } from '../../src/maps/pin-scale'
import type { ScaleMode } from '../../src/maps/pin-scale-edit'
import { useRowWindow } from './useRowWindow'
import { useTableInput } from './useTableInput'
import { regionFill } from '../../src/maps/map-regions'
import { Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'
import './map-paste.css'

function PointPreview({ data }: { data: PinImport }) {
  const scale = data.map.pinScale
  const boxes = !scale && data.entries.some((q) => q.pin.readout)
  return (
    <table className="ms-site-preview" aria-label={tr('지점 자료 미리보기')}>
      <thead>
        <tr>
          <th>{tr('작업')}</th>
          <th>{tr('기호')}</th>
          <th>{tr('경도')}</th>
          <th>{tr('위도')}</th>
          <th>{scale ? tr('값 · 기호') : boxes ? tr('수치 상자') : tr('반지름')}</th>
        </tr>
      </thead>
      <tbody>
        {data.entries.map(({ i, pin, outside, added }) => (
          <tr key={i} data-outside={outside || undefined}>
            <td>
              <em>{added ? tr('추가') : tr('{0}번 수정', i + 1)}</em>
              {outside && <small>{tr('도곽 밖')}</small>}
            </td>
            <td data-ui-hint={pin.label}>{pin.label || '—'}</td>
            <td data-ui-hint={String(pin.lon)}>{+pin.lon.toFixed(5)}°</td>
            <td data-ui-hint={String(pin.lat)}>{+pin.lat.toFixed(5)}°</td>
            <td>
              {scale && pinCircle(scale, pin) ? (
                <PinSample
                  circle={pinCircle(scale, pin)!}
                  label={pin.band ? tr('{0}구간', pin.band) : String(pin.value)}
                />
              ) : boxes ? (
                pin.readout ? (
                  readoutText(pin)
                ) : (
                  '—'
                )
              ) : pin.symbol === 'none' || pin.area ? (
                '—'
              ) : (
                (pin.radius ?? 5)
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function exampleSites(s: Studio) {
  if (s.m.type === 'koreaMap')
    return tr('기호\t경도\t위도\nA\t126.978\t37.5665\nB\t129.0756\t35.1796\nC\t126.5312\t33.4996')
  return tr('기호\t경도\t위도\nA\t-0.13\t51.51\nB\t31.24\t30.04\nC\t103.85\t1.29')
}

function PinSample({ circle, label }: { circle: NonNullable<ReturnType<typeof pinCircle>>; label: string }) {
  const r = Math.min(9, circle.radius * 0.52)
  return (
    <span className="ms-pin-sample">
      <svg width="20" height="20" aria-hidden>
        {r > 0 && (
          <circle
            cx={10}
            cy={10}
            r={r}
            fill={circle.fill}
            stroke="#111"
            strokeWidth={circle.strokeWidth ? 1 : 0}
          />
        )}
      </svg>
      {label}
    </span>
  )
}
export function DataImport({ s, restore }: { s: Studio; restore: () => void }) {
  const [mode, setMode] = useState<ScaleMode | 'readout'>()
  const plane = s.m.type === 'worldMap' && !!coordinateGrid(s.m)
  const [kind, switchTo] = useState<'numeric' | 'categories' | 'points'>(
    s.tool === 'paint' && !plane
      ? 'categories'
      : plane || (s.points.length > 0 && !s.regions.length)
        ? 'points'
        : 'numeric',
  )
  const points = kind === 'points'
  const groups = kind === 'categories'
  const [palette, pick] = useState<MapPalette>('print')
  const [replace, overwrite] = useState(false)
  const [legend, showKey] = useState(!s.m.categories || !!s.m.categories.legend)
  const [raw, type] = useState('')
  const [fit, fitView] = useState(false)
  const [copied, show] = useState(false)
  const [problem, report] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const region = useMemo(() => (kind === 'numeric' ? readMapData(s.m, raw) : undefined), [s.m, raw, kind])
  const table = useMemo(
    () => (groups ? readCategoryTable(s.m, raw, { palette, replaceColors: replace }) : undefined),
    [s.m, raw, groups, palette, replace],
  )
  const sites = useMemo(
    () => (points ? readPinData(s.m, raw, fit, mode) : undefined),
    [s.m, raw, fit, points, mode],
  )
  const errors = sites?.errors ?? table?.errors ?? region?.errors ?? []
  const total = sites?.entries.length ?? table?.entries.size ?? region?.entries.size ?? 0
  const preview = useRowWindow(!points && !errors.length ? total : 0, 33)
  const ready = total > 0 && !errors.length
  const selected = points ? s.points.length : s.regions.length
  function reset() {
    show(false)
    report('')
  }
  function input(text: string) {
    reset()
    type(text)
    if (isPointTable(text)) switchTo('points')
    else if (!plane && isCategoryTable(text)) switchTo('categories')
    else if (!plane && /^(지역|코드|지명|국가|주·도)[,\t](값|수치|value)[,\t\n]/i.test(text)) switchTo('numeric')
  }
  const bindField = useTableInput(field, input)
  const copy = async () => {
    const text = points
      ? pinDataText(s.m, s.points)
      : groups
        ? categoryTableText(s.m, selected ? s.regions : undefined)
        : mapDataText(s.m, selected ? s.regions : undefined)
    try {
      await navigator.clipboard.writeText(text)
      show(true)
    } catch {
      type(text)
      report(tr('아래 표를 선택해 직접 복사할 수 있습니다.'))
    }
  }
  const sample = points
    ? exampleSites(s)
    : groups
      ? categorySample(s)
      : tr('지역\t값\t기호\n{0}', s.places
          .slice(0, 3)
          .map((p, i) =>
            [p.group ? [p.group, p.name].join(' ') : p.name, [5, 20, 36][i], String.fromCharCode(65 + i)].join(
              '\t',
            ),
          )
          .join('\n'))
  function apply() {
    if (!ready) return
    s.feature('data')
    if (sites) {
      s.feature('sites')
      const target = placePinData(sites)
      if (target.pinScale) s.feature('pointScale')
      s.change(
        target,
        sites.entries.filter((q) => !q.outside).map((q) => 'pin:' + q.i),
      )
    } else if (table) {
      s.feature('categoryTable')
      s.change(withCategoryKey(s, table, legend), [])
      s.paint.panel('palette')
    } else if (region) {
      const next =
        region.map.type === 'koreaMap' &&
        s.m.type === 'koreaMap' &&
        region.map.classes?.legend &&
        !s.m.classes?.legend
          ? recomposeKorea(s.m, region.map)
          : region.map
      s.change(next, [...region.entries.keys()])
    }
    s.data(false)
    s.setTool(groups ? 'paint' : 'select')
    s.side('canvas')
  }
  function selectRow(error: string) {
    const line = Number(error.match(/^(\d+)행/)?.[1])
    const el = field.current
    if (!el || !line) return
    const values = el.value.split('\n')
    if (line > values.length) return
    const offset = values.slice(0, line - 1).reduce((a, v) => a + v.length + 1, 0)
    el.focus()
    el.setSelectionRange(offset, offset + values[line - 1].length)
    el.scrollTop = Math.max(0, (line - 3) * parseFloat(getComputedStyle(el).lineHeight))
  }
  return (
    <Dialog open onOpenChange={(v) => !v && s.data(false)}>
      <DialogContent
        className="map-data-dialog ms-paste"
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          restore()
        }}
        showCloseButton={false}
        onKeyDown={(e) => {
          e.stopPropagation()
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            apply()
          }
        }}
      >
        <DialogTitle>
          <FileSpreadsheet />
          {tr('지도 자료 붙여넣기')}
          <button aria-label={tr('자료 창 닫기')} onClick={() => s.data(false)}>
            <X />
          </button>
        </DialogTitle>
        <div className="ms-segments" role="group" aria-label={tr('자료 유형')}>
          <button
            disabled={plane}
            aria-pressed={kind === 'numeric'}
            onClick={() => {
              switchTo('numeric')
              reset()
            }}
          >
            <Map />
            {tr('지역별 음영')}
          </button>
          <button
            disabled={plane}
            aria-pressed={groups}
            onClick={() => {
              switchTo('categories')
              reset()
            }}
          >
            <PaintBucket />
            {tr('지역별 분류')}
          </button>
          <button
            aria-pressed={points}
            onClick={() => {
              switchTo('points')
              reset()
            }}
          >
            <MapPin />
            {tr('지점 위경도')}
          </button>
        </div>
        <DialogDescription>
          {points
            ? tr('기호, 경도, 위도 순서로 복사하세요. 값을 넣으면 비례원, 구간 또는 수치 상자로 표시할 수 있습니다. 위경도는 도·분·초와 십진수를 지원합니다.')
            : groups
              ? tr('지명과 분류를 붙여넣으세요. 색상(#777777)과 기호는 선택입니다. 분류를 지우려면 - 를 씁니다.')
              : s.m.type === 'worldMap' && s.m.divisions
                ? tr('주·도 이름이나 코드, 값, 기호 순서로 붙여넣으세요. 이름이 같은 곳에는 US-CA, JP-13 같은 코드를 씁니다. 값 칸을 비우면 기호만 바꿉니다.')
                : tr('엑셀·스프레드시트에서 지명, 값, 기호 순서로 복사하세요. 기호만 지정할 때는 값 칸을 비워 두세요. 같은 지명은 시도까지 쓰거나 코드를 입력하세요.')}
        </DialogDescription>
        <div className="ms-data-grid">
          <div>
            <div className="ms-row">
              <b>{points ? tr('기호 · 경도 · 위도') : groups ? tr('지명 · 분류 · 색상 · 기호') : tr('지명 · 값 · 기호')}</b>
              <button onClick={() => void copy()}>
                {copied ? <Check /> : <Copy />}
                {copied
                  ? tr('복사됨')
                  : selected
                    ? tr('선택한 자료 복사')
                    : points && !s.m.pins?.length
                      ? tr('머리글 복사')
                      : tr('기존 자료 복사')}
              </button>
            </div>
            <textarea
              ref={bindField}
              autoFocus
              aria-label={tr('지도 자료')}
              placeholder={sample}
              spellCheck={false}
              value={raw}
              onChange={(e) => input(e.target.value)}
            />
            <div className="ms-row">
              <small>{problem || (points ? tr('머리글 없는 4열은 반지름 · 탭 · CSV') : tr('탭 · CSV 지원'))}</small>
              {raw ? (
                <button
                  onClick={() => {
                    input('')
                    field.current?.focus()
                  }}
                >
                  {tr('입력 비우기')}
                </button>
              ) : (
                <button onClick={() => input(sample)}>{tr('예시 넣기')}</button>
              )}
            </div>
          </div>
          <div>
            <div className="ms-row">
              <b>{tr('미리보기')}</b>
              <span>
                {table && total && !errors.length
                  ? tr('{0}곳 · 새 분류 {1}개', total, table.added)
                  : sites && total
                    ? tr('추가 {0} · 수정 {1}', sites.added, (total - sites.added))
                    : tr('{0}곳', total)}
              </span>
            </div>
            <div ref={preview.ref} className="ms-data-preview" aria-live="polite">
              {errors.length ? (
                <div role="alert">
                  <p>
                    <AlertTriangle />
                    {tr('확인이 필요한 행 {0}개', errors.length)}
                  </p>
                  {errors.slice(0, 10).map((t, i) =>
                    /^\d+행/.test(t) ? (
                      <button key={i} onClick={() => selectRow(t)} data-ui-hint="" aria-description={tr('입력에서 이 행 선택')}>
                        {t}
                      </button>
                    ) : (
                      <p key={i}>{t}</p>
                    ),
                  )}
                </div>
              ) : !total ? (
                <p>
                  {points
                    ? tr('각 지점의 위치와 추가·수정 여부를 확인할 수 있습니다.')
                    : groups
                      ? tr('같은 분류의 지역은 같은 색과 무늬로 연결됩니다. 예시를 넣어 확인해 보세요.')
                      : tr('붙여 넣으면 지역과 숫자가 맞는지 먼저 확인할 수 있습니다.')}
                </p>
              ) : table ? (
                <TablePreview table={table} viewport={preview} edit={(line) => selectRow(tr('{0}행', line))} />
              ) : sites ? (
                <PointPreview data={sites} />
              ) : (
                region && (
                  <>
                    {!!preview.before && <div aria-hidden style={{ height: preview.before }} />}
                    {[...region.entries].slice(preview.first, preview.end).map(([id, entry]) => (
                      <div key={id} className="ms-row" style={{ height: 33 }}>
                        <i style={{ background: regionFill({ id, ...entry }, region.map.classes) }} />
                        <b>{s.title(id, true)}</b>
                        <span>{entry.value ?? '—'}</span>
                        <span>{entry.label}</span>
                      </div>
                    ))}
                    {!!preview.after && <div aria-hidden style={{ height: preview.after }} />}
                  </>
                )
              )}
            </div>
            {table && (
              <TableOptions
                table={table}
                palette={palette}
                pick={pick}
                replace={replace}
                overwrite={overwrite}
                legend={legend}
                keyOn={showKey}
              />
            )}
            {sites &&
              (sites.map.pinScale || sites.entries.some((e) => e.pin.readout)) &&
              sites.entries.some((q) => q.pin.value !== undefined || q.pin.band !== undefined) && (
                <div className="ms-row">
                  <label htmlFor="pin-data-mode">{tr('원 크기')}</label>
                  <SearchSelect
                    aria-label={tr('원 크기')}
                    id="pin-data-mode"
                    value={sites.map.pinScale?.mode ?? 'readout'}
                    onValueChange={(next) => setMode(next as ScaleMode | 'readout')}
                  >
                    <option value="area" disabled={sites.map.pins?.some((p) => p.band !== undefined)}>
                      {tr('값에 비례하는 넓이')}
                    </option>
                    <option value="bands">{tr('구간별 크기와 명암')}</option>
                    <option value="readout" disabled={sites.map.pins?.some((p) => p.band !== undefined)}>
                      {tr('기본 크기 · 수치 상자')}
                    </option>
                  </SearchSelect>
                </div>
              )}
            {sites && (
              <div className="ms-row">
                <Toggle checked={fit} change={fitView}>
                  {tr('입력 지점에 지도 맞춤')}
                </Toggle>
                {ready && sites.outside > 0 && <small className="ms-warn">{tr('도곽 밖 {0}곳', sites.outside)}</small>}
              </div>
            )}
          </div>
        </div>
        <footer className="ms-row">
          <small>
            {table ? (
              tr('기존 수치와 표에 없는 지역은 유지합니다. 적용 후 색칠 도구에서 분류를 편집할 수 있습니다.')
            ) : sites ? (
              <>
                {tr('순번이 비면 새 지점으로 추가합니다. 기존 지점은 순번으로 수정하며 경로는 유지합니다.{0}{1}', fit &&
                s.m.type === 'koreaMap' &&
                sites.map.type === 'koreaMap' &&
                sites.map.insets?.length !== s.m.insets?.length
                  ? tr(' 해당 섬의 삽도는 본도로 돌아갑니다.')
                  : '', fit &&
                sites.map.type === 'worldMap' &&
                s.m.type === 'worldMap' &&
                sites.map.projection !== s.m.projection
                  ? tr(' 지점이 보이도록 도법도 바뀝니다.')
                  : '')}
              </>
            ) : (
              <>
                {tr('{0} 나머지 지역은 유지합니다.', s.m.classes ? tr('기존 구간을 유지합니다.') : tr('수치 자료가 있으면 음영과 범례를 만듭니다.'))}
              </>
            )}
          </small>
          <button onClick={() => s.data(false)}>{tr('취소')}</button>
          <button className="ms-primary" data-ui-hint="" aria-description="Ctrl / ⌘ Enter" disabled={!ready} onClick={apply}>
            <Check />
            {tr('자료 적용')}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
