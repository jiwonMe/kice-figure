import { useRef, useState, type ReactNode } from 'react'
import { ColorControl, SelectControl, Slider, TextControl, Toggle } from 'dialkit'
import {
  ChevronDown,
  Ellipsis,
  Copy,
  Trash2,
  SlidersHorizontal,
  Database,
  CodeXml,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
} from './components/ui/dropdown-menu'
import {
  at,
  lookup,
  label,
  markPath,
  names,
  node,
  orientBars,
  parent,
  type Document,
  type Path,
  type RecordNode,
  type Update,
} from './model'
import { Button } from './components/ui/button'
import { MapRegions } from './MapRegions'
import type { KoreaMapMark } from '../src/korea-map'
import { mapProjection, type WorldMapMark } from '../src/world-map'
import { Spreadsheet } from './Spreadsheet'
import { recordSheet, tableSheet, removeMapPin } from '../src/sheet'
import { LayerIcon } from './Layers'

const ko: Record<string, string> = {
  centralMeridian: '중심 경도',
  equator: '적도 Y',
  stretchY: '세로 배율',
  waterFill: '바다',
  landFill: '육지',
  borders: '국경선',
  equatorLabel: '적도 표기',
  lon: '경도',
  lat: '위도',
  leader: '지시선',
  rx: '가로 반경',
  ry: '세로 반경',
  x: 'X',
  y: 'Y',
  x2: '끝 X',
  y2: '끝 Y',
  width: '너비',
  height: '높이',
  radius: '반경',
  size: '크기',
  fontSize: '글자 크기',
  font: '글꼴',
  fontWeight: '굵기',
  text: '내용',
  label: '라벨',
  labels: '레이블',
  fill: '채우기',
  stroke: '선 색상',
  strokeWidth: '선 두께',
  strokeDash: '점선',
  opacity: '불투명도',
  angle: '각도',
  lineHeight: '줄 높이',
  align: '정렬',
  baseline: '기준선',
  orient: '방향',
  step: '간격',
  gap: '간격',
  padding: '여백',
  offset: '오프셋',
  top: '위',
  left: '왼쪽',
  right: '오른쪽',
  bottom: '아래',
  columns: '열',
  rows: '행',
  rowHeight: '행 높이',
  title: '제목',
  arrow: '화살표',
  origin: '원점',
  points: '점',
  line: '선',
  legend: '범례',
  frame: '테두리',
  scale: '척도',
  field: '필드',
  value: '값',
  values: '값',
  parts: '구성 요소',
  plot: '그래프 영역',
  encode: '표현',
  update: '속성',
  name: '이름',
  nodes: '노드',
  edges: '연결',
  sets: '집합',
  regions: '영역',
  series: '계열',
  cells: '셀',
  rowSpan: '병합 행',
  colSpan: '병합 열',
  snap: '픽셀 맞춤',
  fit: '자동 맞춤',
  doubleRules: '이중선',
  caption: '설명',
  horizontal: '가로',
  vertical: '세로',
  center: '가운데',
  middle: '중앙',
  alphabetic: '알파벳',
  domain: '정의역',
  range: '범위',
  category: '범주',
  amount: '값',
  scales: '척도',
  spacing: '간격',
  chain: '원자 배열',
  shells: '전자 껍질',
  background: '배경색',
  innerRadius: '안쪽 반경',
  outerRadius: '바깥 반경',
  endAngle: '종료 각도',
  startAngle: '시작 각도',
  cornerRadius: '모서리 반경',
  paddingInner: '내부 여백',
  paddingOuter: '외부 여백',
}
const title = (key: string) => (Object.hasOwn(ko, key) ? ko[key] : key)
function Section({ name, children, open = true }: { name: string; children: ReactNode; open?: boolean }) {
  const [expand, set] = useState(open)
  return (
    <section className="props">
      <button onClick={() => set(!expand)} aria-expanded={expand}>
        {name}
        <ChevronDown />
      </button>
      {expand && <div className="fields">{children}</div>}
    </section>
  )
}
const options: Record<string, string[]> = {
  align: ['left', 'center', 'right'],
  baseline: ['top', 'middle', 'bottom', 'alphabetic', 'line-top', 'line-bottom'],
  orient: ['left', 'right', 'top', 'bottom'],
  fontStyle: ['normal', 'italic'],
  shape: ['circle', 'square', 'cross', 'diamond', 'triangle-up', 'triangle-down'],
}
function range(key: string, v: number): [number, number, number] {
  if (/opacity/i.test(key) || ['paddingInner', 'paddingOuter'].includes(key)) return [0, Math.max(v, 1), 0.01]
  if (/angle/i.test(key)) return [-360, 360, 0.1]
  const min = /width|height|size|radius|spacing|step/i.test(key) ? 0 : -Math.max(100, Math.ceil(Math.abs(v)))
  const max = /strokeWidth/i.test(key) ? 5 : /size|gap|spacing/i.test(key) ? 64 : 300
  return [Math.min(min, v), Math.max(max, Math.ceil(v * 1.5)), Number.isInteger(v) && v >= 10 ? 0.1 : 0.01]
}
// The document is committed asynchronously after validation and rendering.
// DialKit's controlled textarea needs a synchronous value during that gap.
function InspectorText({
  name,
  value,
  change,
}: {
  name: string
  value: string
  change: (v: string) => void
}) {
  const [draft, setDraft] = useState<string>()
  const composing = useRef(false)
  return (
    <div
      onBlur={() => {
        composing.current = false
        setDraft(undefined)
      }}
      onCompositionStart={() => {
        composing.current = true
      }}
      onCompositionEnd={(e) => {
        composing.current = false
        const text = (e.target as HTMLTextAreaElement).value
        setDraft(text)
        change(text)
      }}
    >
      <TextControl
        label={name}
        value={draft ?? value}
        onChange={(text) => {
          setDraft(text)
          if (!composing.current) change(text)
        }}
      />
    </div>
  )
}
function Numeric({
  value,
  name,
  bounds,
  change,
}: {
  value: number
  name: string
  bounds: [number, number, number]
  change: (v: number) => void
}) {
  // Do not change the mapping under the pointer during a slider drag.
  const [[lo, hi, step]] = useState(bounds)
  return (
    <Slider
      label={name}
      value={value}
      min={Math.min(lo, value)}
      max={Math.max(hi, value)}
      step={step}
      onChange={change}
    />
  )
}
function Field({
  doc,
  path,
  update,
  field = String(path.at(-1)),
  name = title(field),
  fallback,
  bounds,
}: {
  doc: Document
  path: Path
  update: Update
  field?: string
  name?: string
  fallback?: unknown
  bounds?: [number, number, number]
}) {
  const value: unknown = at(doc, path) ?? fallback
  const change = (v: unknown) => update([[path, v]], JSON.stringify(path))
  if (typeof value === 'number') {
    return <Numeric name={name} value={value} bounds={bounds ?? range(field, value)} change={change} />
  }
  if (typeof value === 'boolean') return <Toggle label={name} checked={value} onChange={change} />
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) return null
    if (
      /(fill|stroke|color|background)$/i.test(field) &&
      (/^#([\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(value) || ['black', 'white'].includes(value))
    ) {
      const hex =
        value === 'black'
          ? '#000000'
          : value === 'white'
            ? '#ffffff'
            : value.length === 4
              ? '#' +
                value
                  .slice(1)
                  .split('')
                  .map((c) => c + c)
                  .join('')
              : value
      return <ColorControl label={name} value={hex} onChange={change} />
    }
    const opts =
      field === 'orient' && ['vertical', 'horizontal'].includes(value)
        ? ['vertical', 'horizontal']
        : options[field]
    if (Array.isArray(opts) && opts.includes(value))
      return (
        <SelectControl
          label={name}
          value={value}
          options={opts.map((v) => ({ value: v, label: title(v) }))}
          onChange={change}
        />
      )
    return <InspectorText name={name} value={value} change={change} />
  }
  if (!value || typeof value !== 'object') return null
  const keys = Object.keys(value)
  if (keys.length === 1 && keys[0] === 'value')
    return <Field {...{ doc, path: [...path, 'value'], update, name, field }} />
  return (
    <Section open={keys.length <= 4 && path.length < 6} name={name}>
      {keys.map((k) => (
        <Field
          key={k}
          {...{ doc, update }}
          path={[...path, k]}
          name={Array.isArray(value) ? `${name} ${+k + 1}` : title(k)}
        />
      ))}
    </Section>
  )
}
function DataFields({ doc, path, update }: { doc: Document; path: Path; update: Update }) {
  const data = at(doc, path)
  const sheet = recordSheet(doc, [...path, 'values'])
  if (!sheet)
    return (
      <Section name={data.name + ' · 변환 설정'} open={false}>
        <Field {...{ doc, path, update }} name="세부 설정" />
      </Section>
    )
  return (
    <Spreadsheet
      sheet={sheet}
      update={update}
      title={data.name === 'observations' ? '그래프 데이터' : data.name}
    />
  )
}
function Controls({
  doc,
  id,
  update,
  dataTab,
}: {
  doc: Document
  id: string
  update: Update
  dataTab: boolean
}) {
  const m = node(doc, id),
    base = markPath(id),
    scope = id ? parent(id) : ''
  const source = lookup(doc, id, 'data', m.from?.data)
  const field = (p: Path, fallback?: unknown, name?: string, key?: string) => (
    <Field
      key={p.join('/')}
      doc={doc}
      update={update}
      path={[...base, ...p]}
      fallback={fallback}
      name={name}
      field={key}
    />
  )
  const fields = (o: RecordNode, exclude: string[] = [], prefix: Path = []) =>
    Object.keys(o)
      .filter((k) => !exclude.includes(k))
      .map((k) => field([...prefix, k]))
  const table = m.type === 'table' ? tableSheet(doc, base) : undefined
  if (dataTab) {
    const paths: Path[] = []
    for (let s = id; ; s = parent(s)) {
      node(doc, s).data?.forEach((_: unknown, i: number) => paths.push([...markPath(s), 'data', i]))
      if (!s) break
    }
    if (source)
      paths.sort((a, b) => Number(String(b) === String(source)) - Number(String(a) === String(source)))
    const world = m.type === 'worldMap'
    const pins = world ? recordSheet(doc, [...base, 'pins'], 'pins') : undefined
    const regions =
      world || m.type === 'koreaMap'
        ? recordSheet(doc, [...base, world ? 'countries' : 'regions'], 'regions')
        : undefined
    return (
      <>
        {table && <Spreadsheet sheet={table} update={update} title="표 내용" />}
        {pins && <Spreadsheet sheet={pins} update={update} title="지점과 영역" />}
        {regions && (
          <>
            <Spreadsheet sheet={regions} update={update} title={world ? '국가별 데이터' : '지역별 데이터'} />
            <Section name="지역 추가 및 범례" open={!regions.rows.length && !pins?.rows.length}>
              <MapRegions map={m as KoreaMapMark | WorldMapMark} base={base} update={update} />
            </Section>
          </>
        )}
        {paths.map((p) => (
          <DataFields key={String(p)} doc={doc} path={p} update={update} />
        ))}
        {!table && !regions && !paths.length && (
          <p className="empty">데이터가 있는 그래프, 표 또는 지도를 선택하세요.</p>
        )}
      </>
    )
  }
  if (m.type === 'koreaMap')
    return (
      <>
        <Section name="행정구역과 음영">
          <MapRegions map={m as KoreaMapMark} base={base} update={update} />
        </Section>
        <>
          <Section name="지도 스타일">
            {field(['landFill'], '#ffffff')}
            {field(['stroke'], '#222222')}
            {field(['strokeWidth'], 0.7)}
            {field(['fontSize'], 18)}
          </Section>
          <Section name="도곽" open={false}>
            {['x', 'y', 'width', 'height'].map((k) => field([k]))}
          </Section>
        </>
      </>
    )
  if (m.type === 'worldMap') {
    const map = m as WorldMapMark
    const pins = map.pins ?? []
    const slider = (path: Path, label: string, bounds: [number, number, number], fallback?: number) => (
      <Field
        key={path.join('/')}
        doc={doc}
        path={[...base, ...path]}
        update={update}
        name={label}
        bounds={bounds}
        fallback={fallback}
      />
    )
    const add = (area: boolean) => {
      const pos = mapProjection(map).invert!([map.width / 2, map.height / 2])!
      const pin = {
        label: String.fromCharCode(65 + (pins.length % 26)),
        lon: pos[0],
        lat: Math.max(-90, Math.min(90, pos[1])),
        dx: 22,
        dy: -22,
        leader: true,
        ...(area ? { area: { rx: 16, ry: 8, angle: 0 } } : { radius: 5 }),
      }
      update([
        [
          [...base, 'pins'],
          [...pins, pin],
        ],
      ])
    }
    return (
      <>
        <>
          <Section name="지도 투영">
            <SelectControl
              label="도법"
              value={map.projection ?? 'miller'}
              options={[
                { value: 'miller', label: '밀러 원통' },
                { value: 'equirectangular', label: '정거 원통' },
                { value: 'conic', label: '정각 원뿔' },
              ]}
              onChange={(v) => {
                const projection = v as WorldMapMark['projection']
                const center = mapProjection(map).invert!([map.width / 2, map.height / 2])
                const next = mapProjection({ ...map, projection, equator: 0 })
                const projected = center && Math.abs(center[1]) <= 90 ? next(center) : null
                const equator = projected ? map.height / 2 - projected[1] : map.equator
                update([
                  [[...base, 'projection'], projection],
                  [[...base, 'equator'], equator],
                ])
              }}
            />
            {slider(['centralMeridian'], '중심 경도', [-180, 180, 0.01])}
            {map.projection === 'conic' && slider(['parallel'], '표준 위선', [1, 85, 0.1], 45)}
            {slider(['scale'], '배율 (px/°)', [0.1, Math.max(6, map.scale * 2), 0.001])}
            {slider(['equator'], '적도 Y', [-map.height, map.height * 2, 0.1])}
            {slider(['stretchY'], '세로 배율', [0.5, 2, 0.001], 1)}
          </Section>
          <Section name="바탕 지도">
            {field(['waterFill'], '#e6e6e6')}
            {field(['landFill'], '#ffffff')}
            {field(['stroke'], '#111111')}
            {field(['strokeWidth'], 0.65)}
            {field(['borders'], false)}
            {map.projection !== 'conic' && field(['equatorLabel'], false)}
            {field(['fontSize'], 24)}
          </Section>
        </>
        <Section name="국가별 색상" open={!!map.countries?.length}>
          <MapRegions map={map} base={base} update={update} />
        </Section>
        {pins.length > 1 && (
          <Section name="이동 경로" open={!!map.routes?.length}>
            {map.routes?.map((route, i) => (
              <Section key={i} name={`연결 ${i + 1}`}>
                {(['from', 'to'] as const).map((side) => (
                  <SelectControl
                    key={side}
                    label={side === 'from' ? '출발' : '도착'}
                    value={String(route[side])}
                    options={pins
                      .map((p, j) => ({ label: `${j + 1}. ${p.label || '지점'}`, value: String(j) }))
                      .filter((o) => +o.value !== route[side === 'from' ? 'to' : 'from'])}
                    onChange={(v) => update([[[...base, 'routes', i, side], Number(v)]])}
                  />
                ))}
                {field(['routes', i, 'strokeWidth'], 1.5)}
                {field(['routes', i, 'stroke'], map.stroke ?? '#111111')}
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => update([[[...base, 'routes'], map.routes!.filter((_, j) => j !== i)]])}
                >
                  연결 삭제
                </Button>
              </Section>
            ))}
            <Button
              variant="secondary"
              size="xs"
              onClick={() =>
                update([
                  [
                    [...base, 'routes'],
                    [...(map.routes ?? []), { from: 0, to: 1 }],
                  ],
                ])
              }
            >
              + 연결
            </Button>
          </Section>
        )}
        <Section name="지점과 영역">
          <div className="flex gap-2">
            <Button size="xs" variant="secondary" onClick={() => add(false)}>
              + 지점
            </Button>
            <Button size="xs" variant="secondary" onClick={() => add(true)}>
              + 영역
            </Button>
          </div>
          {pins.map((pin, i) => {
            const loc = ['pins', i]
            return (
              <Section key={i} name={pin.label || '지점 ' + (i + 1)} open={i === 0}>
                {field([...loc, 'label'])}
                {slider([...loc, 'lon'], '경도', [-180, 180, 0.001])}
                {slider([...loc, 'lat'], '위도', [-90, 90, 0.001])}
                {slider([...loc, 'dx'], '라벨 X', [-100, 100, 0.1], 0)}
                {slider([...loc, 'dy'], '라벨 Y', [-100, 100, 0.1], -18)}
                {field([...loc, 'leader'], false)}
                {pin.area ? (
                  <>
                    {field([...loc, 'area', 'rx'])}
                    {field([...loc, 'area', 'ry'])}
                    {field([...loc, 'area', 'angle'], 0)}
                  </>
                ) : (
                  <>
                    {field([...loc, 'radius'], 5)}
                    {field([...loc, 'fill'], map.stroke ?? '#111111')}
                  </>
                )}
                {field([...loc, 'strokeWidth'], pin.area ? 1.8 : 0)}
                <Button size="xs" variant="secondary" onClick={() => update(removeMapPin(map, base, i))}>
                  삭제
                </Button>
              </Section>
            )
          })}
        </Section>
        <Section name="도곽" open={false}>
          {['x', 'y', 'width', 'height'].map((k) => field([k]))}
        </Section>
      </>
    )
  }
  if (m.type === 'table' && m.rows)
    return (
      <>
        <Section name="표 설정">{fields(m, ['type', 'rows', 'columns', 'name'])}</Section>
        {m.columns && field(['columns'])}
        {table && <Spreadsheet sheet={table} update={update} title="표 내용" />}
        <Section name="셀 세부 설정" open={false}>
          {m.rows.map((r: RecordNode, i: number) => (
            <Section key={i} name={`${i + 1}행`} open={i === 0}>
              {r.cells.map((_: unknown, j: number) =>
                field(['rows', i, 'cells', j], undefined, `${j + 1}열`),
              )}
              {fields(r, ['cells'], ['rows', i])}
            </Section>
          ))}
        </Section>
      </>
    )
  if (!id)
    return (
      <>
        <Section name="크기">
          {m.page ? fields(m.page, [], ['page']) : [field(['width']), field(['height'])]}
          {field(['background'], '#fefefe')}
        </Section>
        {m.plot && <Section name="그래프 영역">{fields(m.plot, [], ['plot'])}</Section>}
        {m.scales && field(['scales'], undefined, '척도')}
      </>
    )
  if (m.type === 'barSeries') {
    const select = (key: string, name: string, options: string[], labels: string[]) => (
      <SelectControl
        label={name}
        value={m[key] ?? options[0]}
        options={options.map((value, i) => ({ value, label: labels[i] }))}
        onChange={(v) => update(key === 'orient' ? orientBars(doc, id, v) : [[[...base, key], v]])}
      />
    )
    return (
      <>
        <Section name="레이아웃">
          {select('orient', '방향', ['vertical', 'horizontal'], ['세로', '가로'])}
          {select('layout', '배치', ['stack', 'group'], ['누적', '그룹'])}
          {m.layout === 'group' && m.series.length > 1 && field(['groupGap'], 0, '막대 간격')}
        </Section>
        <Section name="스타일">
          {m.series.map((s: RecordNode, i: number) =>
            field(['series', i, 'fill'], '#ffffff', m.series.length > 1 ? s.field : '채우기'),
          )}
          {field(['stroke'], '#000000')}
          {field(['strokeWidth'], 1)}
        </Section>
        {source && <DataFields doc={doc} path={source} update={update} />}
        {m.legend && field(['legend'])}
        {m.labels && field(['labels'])}
        <Section name="계열 설정" open={false}>
          {field(['series'])}
          {field(['category'])}
          {field(['valueScale'], undefined, '값 척도')}
        </Section>
      </>
    )
  }
  const phase = m.encode?.update ? 'update' : m.encode?.enter ? 'enter' : ''
  const enc = m.encode?.[phase]
  const native = ['text', 'rule', 'rect', 'symbol', 'line', 'arc', 'area'].includes(m.type)
  const defaults: RecordNode = native
    ? {
        ...(m.type === 'text' ? { fontSize: 11, align: 'left' } : {}),
        ...(!['rule', 'line'].includes(m.type) ? { fill: '#000000' } : {}),
        ...(m.type !== 'text' ? { stroke: '#000000', strokeWidth: 1 } : {}),
        opacity: 1,
      }
    : {}
  const shared = [
    'plotAxis',
    'plotGuide',
    'plotSeries',
    'plotFrame',
    'interval',
    'timeline',
    'plateauSeries',
  ].includes(m.type)
    ? node(doc, scope).plot
    : undefined
  return (
    <>
      {source && <DataFields doc={doc} path={source} update={update} />}
      {m.type === 'group' &&
        m.data?.map((d: RecordNode, i: number) =>
          Array.isArray(d.values) ? (
            <DataFields key={i} doc={doc} path={[...base, 'data', i]} update={update} />
          ) : null,
        )}
      {enc && (
        <Section name="표현">
          {Object.keys({ ...enc, ...defaults }).map((k) =>
            k in enc
              ? field(['encode', phase, k])
              : field(['encode', phase, k, 'value'], defaults[k], title(k), k),
          )}
        </Section>
      )}
      {m.plot && <Section name="그래프 영역">{fields(m.plot, [], ['plot'])}</Section>}
      {Object.keys(m).some(
        (k) => !['marks', 'type', 'encode', 'from', 'data', 'plot', 'name'].includes(k),
      ) && (
        <Section name="세부 설정">
          {fields(m, ['marks', 'type', 'encode', 'from', 'data', 'plot', 'name'])}
        </Section>
      )}
      {shared && (
        <Section name="공유 그래프 영역">
          {Object.keys(shared).map((k) => (
            <Field key={k} doc={doc} path={[...markPath(scope), 'plot', k]} update={update} />
          ))}
        </Section>
      )}
    </>
  )
}
export function Inspector({
  doc,
  id,
  update,
  action,
}: {
  doc: Document
  id: string
  update: Update
  action: (cmd: string) => void
}) {
  const [dataTab, set] = useState(false)
  const m = node(doc, id)
  return (
    <aside className="right dialkit-root" data-mode="inline">
      <div className="tabs">
        <button className={!dataTab ? 'active' : ''} onClick={() => set(false)}>
          <SlidersHorizontal />
          속성
        </button>
        <button className={dataTab ? 'active' : ''} onClick={() => set(true)}>
          <Database />
          데이터
        </button>
        <button title="JSON 편집" onClick={() => action('json')}>
          <CodeXml />
        </button>
      </div>
      <div key={id + dataTab} className="scroll">
        <div className="object">
          <span>
            <LayerIcon m={m} />
          </span>
          <b>
            {m.type === 'group' && !m.name
              ? label(m, Number(id.split('.').at(-1)))
              : (names[m.type] ?? m.type ?? '아트보드')}
          </b>
          <small>{m.type ?? 'page'}</small>
          {id && (
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="레이어 메뉴">
                <Ellipsis />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => action('copy')}>
                  <Copy />
                  복제
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => action('up')}>
                  <ArrowUp />
                  앞으로
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => action('down')}>
                  <ArrowDown />
                  뒤로
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => action('delete')}>
                  <Trash2 />
                  삭제
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <Controls {...{ doc, id, update, dataTab }} />
      </div>
    </aside>
  )
}
