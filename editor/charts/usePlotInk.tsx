import { t } from '../../src/i18n/index'
import { CheckBox } from '@/components/ui/check'
import { ReadingMenu } from './ReadingTools'
import { PlotLinkMenu, type PlotLinks } from './PlotLinks'
import { SearchSelect } from '@/components/ui/search-select'
import { useLayerOrigin } from '../canvas/useLayerOrigin'
import { useState, useEffect, useRef, type PointerEvent } from 'react'
import {
  MoveDown,
  MoveLeft,
  ChartLine,
  ChartSpline,
  ChartScatter,
  ClipboardPaste,
  ScanSearch,
  Check,
  X,
  Undo2,
  CircleDot,
  Minus,
} from 'lucide-react'
import {
  pointNames,
  plotLabels,
  type PointNames,
  type PointFormat,
  type selectedPlotPoints,
} from '../../src/charts/plot-points'
import { signalAxes } from '../../src/charts/signal-scales'
import { curvePath } from '../../src/graphics/cubic'
import { onlyPoints, pastePlot, symmetricPlane } from '../../src/charts/plot-table'
import { addPlotSeries, plotKnots, plotSnap, type PlotMethod } from '../../src/charts/plot-compose'
import type { SignalPlotMark } from '../../src/charts/signal-types'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import { node, type Document } from '../model'
import { Badge } from '../canvas/GripPrimitives'
import './plot-ink.css'

const methods = [
  ['line', ChartLine, t('꺾은선')],
  ['smooth', ChartSpline, t('곡선')],
  ['points', ChartScatter, t('점 찍기')],
] as const
type Draft = PointFormat & {
  method: PlotMethod
  source: SignalPlotMark
  points: Point[]
  dot: boolean
  dashed: boolean
  table?: string
  replace?: boolean
  fit?: boolean
}
type Press = PointerEvent<HTMLDivElement>
const display = (x: number) => Number(x.toPrecision(5))
const minimum = (method: PlotMethod) => (method === 'points' ? 1 : 2)

function PlotPreview({
  origin,
  m,
  draft,
  hover,
  z,
}: {
  origin: Point
  m: SignalPlotMark
  draft: Draft
  hover?: Point
  z: number
}) {
  const { project, map, vector, x0, y0 } = signalAxes(m).view()
  const { method, dot, dashed, points } = draft
  const cursor = hover && map(hover)
  const fs = m.fontSize ?? 26
  const data = hover ? [...points, hover] : points
  const labels = draft.names && draft.names !== 'none' ? plotLabels(data, map, fs, draft.names) : []
  const path = plotKnots(data, method).map((k) => ({
    ...map(k),
    in: k.in && vector(k.in),
    out: k.out && vector(k.out),
  }))
  const radius = Math.max(3, (m.fontSize ?? 22) * 0.15 * z) / z
  return (
    <g className="plot-ink-guide" pointerEvents="none">
      <g
        transform={'scale(' + z + ') translate(' + origin.x + ' ' + origin.y + ')'}
        stroke="currentColor"
        fill="none"
      >
        {path.map(({ x, y }, i) => {
          const vertical = project(data[i].x, y0)
          const horizontal = project(x0, data[i].y)
          const preview = i === points.length
          const name = labels[i]
          return (
            <g key={i} strokeWidth={1 / z} strokeDasharray={4 / z + ' ' + 3 / z}>
              {(draft.xGuide || preview) && (
                <line x1={x} x2={x} y1={y} y2={vertical.y} opacity={draft.xGuide ? 1 : 0.36} />
              )}
              {(draft.yGuide || preview) && (
                <line x1={x} x2={horizontal.x} y1={y} y2={y} opacity={draft.yGuide ? 1 : 0.36} />
              )}
              {draft.axisValues && (
                <g fill="currentColor" fontSize={fs} stroke="none" textAnchor="middle" dominantBaseline="central">
                  {draft.xGuide && (
                    <text x={x} y={vertical.y + fs * 0.76}>
                      {display(data[i].x)}
                    </text>
                  )}
                  {draft.yGuide && (
                    <text y={y} x={horizontal.x - fs * 0.74}>
                      {display(data[i].y)}
                    </text>
                  )}
                </g>
              )}
              {name && (
                <text
                  x={x + name.dx}
                  y={y + name.dy}
                  fontSize={fs}
                  textAnchor="middle"
                  dominantBaseline="central"
                  stroke="none"
                  fill="currentColor"
                >
                  {name.text}
                </text>
              )}
            </g>
          )
        })}
        {method !== 'points' && path.length > 1 && (
          <path
            d={curvePath(path)}
            strokeWidth={Math.max(1.3 / z, m.strokeWidth ?? 2)}
            strokeDasharray={dashed ? '6 4' : undefined}
          />
        )}
        {path.map(({ x, y }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={dot || method === 'points' ? radius : 3.5 / z}
            strokeWidth={1.5 / z}
            fill={i === points.length || (!dot && method !== 'points') ? 'white' : 'currentColor'}
          />
        ))}
        {cursor && <circle cx={cursor.x} cy={cursor.y} r={8 / z} strokeWidth={1 / z} opacity=".6" />}
      </g>
      {cursor && hover && (
        <Badge
          x={(cursor.x + origin.x) * z}
          y={(cursor.y + origin.y) * z - 22 - (labels.length ? fs * z : 0)}
          kind="readout"
          text={display(hover.x) + ' , ' + display(hover.y)}
        />
      )}
    </g>
  )
}

export function usePlotInk({
  doc,
  id,
  svg,
  z,
  enabled,
  selected,
  links,
  enlarge,
  format,
  editPart,
  warn,
}: {
  doc: Document
  id: string
  svg: SVGSVGElement
  z: number
  enabled: boolean
  selected: ReturnType<typeof selectedPlotPoints>
  links?: PlotLinks
  enlarge?: () => void
  format: (f: PointFormat) => void
  editPart: (part: string, m: SignalPlotMark) => void
  warn: (message: string) => void
}) {
  const mark = enabled && id ? node(doc, id) : undefined
  const m = mark?.type === 'signalPlot' ? (mark as SignalPlotMark) : undefined
  const origin = useLayerOrigin(m, id, svg, z)
  const [saved, write] = useState<Draft>()
  const [hover, show] = useState<Point>()
  const last = useRef(0)
  const [error, report] = useState('')
  const visible = !!m && !!origin
  const draft = m && saved?.source === m ? saved : undefined
  const table = draft?.table
  const drawing = !!draft && table === undefined
  function close() {
    write(undefined)
    report('')
    show(undefined)
    last.current = 0
  }
  useEffect(() => {
    close()
  }, [m, id])
  function begin(method: PlotMethod, table?: string) {
    if (!m) return
    last.current = 0
    report('')
    show(undefined)
    write({
      source: m,
      method,
      table,
      dot: method === 'line',
      dashed: false,
      points: [],
      fit: table !== undefined && symmetricPlane(m) && !m.series.length,
    })
  }
  function undo() {
    if (!draft) return
    last.current = 0
    write({ ...draft, points: draft.points.slice(0, -1) })
  }
  function finish() {
    if (!draft || !m) return
    try {
      const { method, dot, dashed } = draft
      const style = {
        dot,
        dashed,
        names: draft.names,
        axisValues: draft.axisValues,
        xGuide: draft.xGuide,
        yGuide: draft.yGuide,
        stroke: '#111111',
        width: m.strokeWidth ?? 2,
        radius: +((m.fontSize ?? 22) * 0.15).toFixed(3),
      }
      const { part, mark } =
        table === undefined
          ? addPlotSeries(m, draft.points, method, style)
          : pastePlot(m, table, method, style, draft)
      editPart(part, mark)
      close()
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (table !== undefined) report(message)
      else warn(message)
    }
  }
  function sample(e: Press) {
    if (!m || !origin || !draft) return
    const r = svg.getBoundingClientRect()
    const p = { x: (e.clientX - r.left) / z - origin.x, y: (e.clientY - r.top) / z - origin.y }
    return plotSnap(m, p, z, e.ctrlKey || e.metaKey, e.shiftKey, draft.points.at(-1))
  }
  function track(e: Press) {
    if (drawing) show(sample(e))
  }
  function start(e: Press) {
    if (!drawing || !draft || !m || !visible) return
    const r = svg.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return
    track(e)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: () => show(undefined),
      move: (_: number, __: number, p: Press) => track(p),
      finish: (_: number, __: number, event: Press) => {
        const next = sample(event),
          prev = draft.points.at(-1)
        if (!next) return
        if (prev) {
          const { map } = signalAxes(m).view(),
            a = map(prev),
            b = map(next)
          if (
            Math.hypot(a.x - b.x, a.y - b.y) * z < 4 &&
            event.timeStamp - last.current < 470 &&
            draft.points.length >= minimum(draft.method)
          ) {
            finish()
            return
          }
          if (prev.x === next.x && prev.y === next.y) return
        }
        last.current = event.timeStamp
        show(undefined)
        write({ ...draft, points: [...draft.points, next] })
      },
    }
  }
  useEffect(() => {
    if (!draft) return
    const keyboard = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        (e.target as Element).closest('[role=menu],[role=dialog],[role=combobox],[data-select-popup]')
      )
        return
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape') close()
      else if (e.key === 'Enter' && (mod || drawing)) finish()
      else if (!drawing || (e.target as Element).closest('textarea,input,select,[contenteditable=true]')) return
      else if (e.key === 'Backspace' || e.key === 'Delete' || (mod && e.code === 'KeyZ')) undo()
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', keyboard, true)
    return () => window.removeEventListener('keydown', keyboard, true)
  })
  if (!visible) return { active: false, start, track, leave: () => show(undefined), finish }
  const toggles = draft && draft.method !== 'points' && (
    <>
      <button
        aria-label={t('점 표시')}
        aria-pressed={draft.dot}
        data-ui-hint=""
        onClick={() => write({ ...draft, dot: !draft.dot })}
      >
        <CircleDot />
      </button>
      <button
        aria-label={t('점선으로 연결')}
        aria-pressed={draft.dashed}
        data-ui-hint=""
        onClick={() => write({ ...draft, dashed: !draft.dashed })}
      >
        <Minus strokeDasharray="3 2" />
      </button>
    </>
  )
  const choices = methods.map(([method, Icon, label]) => (
    <button
      key={method}
      aria-label={method === 'points' ? label : t('{0} 그리기', label)}
      data-ui-hint=""
      aria-pressed={draft?.method === method}
      onClick={() => (draft ? write({ ...draft, method }) : begin(method))}
    >
      <Icon />
      <span>{label}</span>
    </button>
  ))
  const cancel = (
    <button aria-label={t('그래프 그리기 취소')} data-ui-hint="" aria-description={t('취소 (Esc)')} onClick={close}>
      <X />
    </button>
  )
  const done = (
    <button
      aria-label={draft?.replace ? t('기존 점 교체 적용') : t('그래프에 추가')}
      className="plot-submit"
      data-ui-hint="" aria-description={drawing ? t('추가 (Enter)') : (draft?.replace ? t('교체') : t('추가')) + ' (Ctrl / ⌘ + Enter)'}
      disabled={drawing && draft!.points.length < minimum(draft!.method)}
      onClick={finish}
    >
      <Check />
      <span>{draft?.replace ? t('교체') : t('추가')}</span>
    </button>
  )
  const onFormat = (f: PointFormat) => (draft ? write({ ...draft, ...f }) : format(f))
  const formatting = (draft || selected) && (
    <div className="plot-ink-row plot-style">
      <b>{draft ? t('점 설정') : t('{0}점 선택', selected?.count)}</b>
      {!draft && links && <PlotLinkMenu links={links} />}
      {!draft && enlarge && (
        <button data-ui-hint="" aria-description={t('선택한 점을 새 창에 확대해 표시')} aria-label={t('선택한 점 확대')} onClick={enlarge}>
          <ScanSearch />
          <span>{t('확대')}</span>
        </button>
      )}
      <SearchSelect
        aria-label={t('점 이름')}
        title={t('점에 이름을 차례로 붙이기')}
        value={draft ? (draft.names ?? (table !== undefined ? 'table' : 'none')) : ''}
        onValueChange={(next) => onFormat({ names: next === 'table' ? undefined : (next as PointNames) })}
      >
        {table !== undefined && <option value="table">{t('표의 이름')}</option>}
        {!draft && (
          <option disabled value="">
            {t('점 이름')}
          </option>
        )}
        {Object.entries(pointNames).map(([key, name]) => [key, t(name)]).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </SearchSelect>
      {(
        [
          ['xGuide', MoveDown, t('X축')],
          ['yGuide', MoveLeft, t('Y축')],
        ] as const
      ).map(([key, Icon, text]) => {
        const state = draft ? !!draft[key] : selected![key]
        return (
          <button
            key={key}
            aria-label={t('{0} 투영선', text)}
            aria-pressed={state}
            data-ui-hint="" aria-description={t('{0}까지 점선 연결', text)}
            onClick={() =>
              onFormat({
                [key]: state !== true,
                ...(!draft && selected?.axisValues === true ? { axisValues: true } : {}),
              })
            }
          >
            <Icon strokeDasharray="3 1" />
            {t('{0} 점선', text)}
          </button>
        )
      })}
      {((draft ?? selected)?.xGuide || (draft ?? selected)?.yGuide) && (
        <button
          aria-label={t('축에 좌표 표시')}
          aria-pressed={draft ? !!draft.axisValues : selected!.axisValues}
          data-ui-hint="" aria-description={t('점이 이동하면 눈금 값도 바뀝니다')}
          onClick={() => onFormat({ axisValues: (draft ?? selected)?.axisValues !== true })}
        >
          {t('축 값')}
        </button>
      )}
      {!draft && selected?.canHide && (
        <button
          aria-pressed={selected.dots}
          data-ui-hint=""
          aria-label={t('선택한 점 표시')}
          onClick={() => onFormat({ dots: selected.dots !== true })}
        >
          <CircleDot />
          <span>{t('점')}</span>
        </button>
      )}
    </div>
  )
  const bar = (
    <div
      className="float plot-ink"
      data-slot="plot-ink"
      data-paste={table !== undefined || undefined}
      role="group"
      aria-label={t('그래프에 그리기')}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {!draft ? (
        <>
          <div className="plot-ink-row">
            <b>{t('그래프에 추가')}</b>
            {choices}
            <i />
            <button
              data-ui-hint=""
              aria-label={t('좌표 붙여넣기')}
              onClick={() =>
                begin(onlyPoints(m) || (symmetricPlane(m) && !m.series.length) ? 'points' : 'line', '')
              }
            >
              <ClipboardPaste />
              <span>{t('좌표 붙여넣기')}</span>
            </button>
            <ReadingMenu mark={m} edit={editPart} />
          </div>
          {!selected && links && <div className="plot-ink-row plot-style"><PlotLinkMenu links={links} /></div>}
          {formatting}
        </>
      ) : table !== undefined ? (
        <>
          <div className="plot-ink-row">
            <strong>{t('좌표 붙여넣기')}</strong>
            {cancel}
          </div>
          <p>{t('X, Y 두 열 또는 이름, X, Y 세 열을 붙여넣으세요. 엑셀 표와 CSV를 사용할 수 있습니다.')}</p>
          <textarea
            autoFocus
            aria-label={t('좌표 두 열')}
            placeholder={t('이름\tX\tY\nA\t−2\t37\nB\t1.4\t63')}
            value={table}
            onChange={(e) => {
              write({ ...draft, table: e.target.value })
              report('')
            }}
          />
          {error && <p role="alert">{error}</p>}
          {(onlyPoints(m) || symmetricPlane(m)) && (
            <div className="plot-table-options">
              {onlyPoints(m) && (
                <label data-ui-hint={t('기존 점을 지우고 붙여넣은 좌표로 교체합니다.')}>
                  <CheckBox
                    checked={!!draft.replace}
                    onCheckedChange={(checked) => write({ ...draft, replace: checked })}
                  />
                  {t('기존 점 교체')}
                </label>
              )}
              {symmetricPlane(m) && (
                <label data-ui-hint={t('원점과 크기를 유지하고 눈금을 다시 계산합니다.')}>
                  <CheckBox
                    checked={!!draft.fit}
                    onCheckedChange={(checked) => write({ ...draft, fit: checked })}
                  />
                  {t('좌표에 축 맞춤')}
                </label>
              )}
            </div>
          )}
          <div className="plot-ink-row">
            {choices}
            {toggles}
            {done}
          </div>
          {formatting}
        </>
      ) : (
        <>
          <div className="plot-ink-row">
            {choices}
            <i />
            {toggles}
            <b>{t('{0}점', draft.points.length)}</b>
            <button
              disabled={!draft.points.length}
              data-ui-hint="" aria-description={t('마지막 점 취소 (Backspace)')}
              aria-label={t('마지막 점 취소')}
              onClick={undo}
            >
              <Undo2 />
            </button>
            {cancel}
            {done}
          </div>
          {formatting}
          <small>{t('좌표를 클릭 · Shift 수평/수직 · Ctrl/⌘ 자유 배치 · 더블클릭 또는 Enter로 추가')}</small>
        </>
      )}
    </div>
  )
  return {
    active: !!draft,
    start,
    track,
    leave: () => show(undefined),
    finish,
    bar,
    guides: draft && drawing && <PlotPreview m={m} origin={origin} z={z} draft={draft} hover={hover} />,
  }
}
