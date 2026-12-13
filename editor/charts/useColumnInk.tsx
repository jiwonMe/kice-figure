import { useEffect, useState, type PointerEvent } from 'react'
import { ChartColumn, ChartColumnStacked, ChartBar, ClipboardPaste, Check, X, Columns2, Rows2 } from 'lucide-react'
import type { ColumnChartMark as Chart } from '../../src/charts/column-types'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import { columnLayout } from '../../src/charts/column-geometry'
import { addColumn, arrangeColumns, pickColumn, readColumnTable } from '../../src/charts/column-edit'
import { useLayerOrigin } from '../canvas/useLayerOrigin'
import { node, type Document } from '../model'
import { Badge } from '../canvas/GripPrimitives'
import './plot-ink.css'
type Pick = NonNullable<ReturnType<typeof pickColumn>>
type Press = PointerEvent<HTMLDivElement>
function ColumnPreview({
  m,
  z,
  origin,
  hover,
  j,
}: {
  m: Chart
  z: number
  origin: Point
  hover?: Pick
  j?: number
}) {
  const l = columnLayout(m),
    b = hover?.bar
  const y = b ? l.p(0, b.high) : undefined,
    other = b ? l.p(l.extent, b.high) : undefined
  const bars = j === undefined ? l.bars : l.bars.filter((b) => b.j === j)
  const group = hover && m.groups[hover.i]
  const name =
    hover &&
    group &&
    [group.label?.text, m.series.length > 1 ? (m.series[hover.j].label?.text ?? m.series[hover.j].id) : '']
      .filter(Boolean)
      .join(' · ')
  return (
    <g className="plot-ink-guide">
      <g
        transform={'scale(' + z + ') translate(' + origin.x + ' ' + origin.y + ')'}
        stroke="currentColor"
        fill="none"
        strokeWidth={1 / z}
      >
        {bars.map((b) => {
          const a = l.p(b.along - l.barWidth / 2, 0),
            c = l.p(b.along + l.barWidth / 2, l.range)
          return (
            <rect
              key={b.i + '-' + b.j}
              x={a.x}
              y={c.y}
              width={c.x - a.x}
              height={a.y - c.y}
              fill="currentColor"
              fillOpacity={b.i === hover?.i && b.j === hover?.j ? 0.07 : 0.015}
              strokeOpacity={0.39}
              strokeDasharray={3 / z + ' ' + 3 / z}
            />
          )
        })}
        {b && y && other && (
          <>
            <line x1={y.x} y1={y.y} x2={other.x} y2={other.y} strokeDasharray={4 / z + ' ' + 3 / z} />
            <path d={b.d} fill="currentColor" fillOpacity={0.23} strokeWidth={1.5 / z} />
            <circle cx={b.at.x} cy={b.at.y} r={4.5 / z} fill="white" strokeWidth={1.7 / z} />
          </>
        )}
      </g>
      {b && hover && (
        <Badge
          x={(origin.x + b.at.x) * z}
          y={(origin.y + b.at.y) * z - 21}
          text={(name ? name + '  ' : '') + Number(hover.value.toPrecision(7))}
        />
      )}
    </g>
  )
}

export function useColumnInk({
  doc,
  id,
  svg,
  z,
  enabled,
  editPart,
  warn,
  focusPart,
  select,
}: {
  doc: Document
  id: string
  svg: SVGSVGElement
  z: number
  enabled: boolean
  editPart: (part: string, m: Chart) => void
  warn: (message: string) => void
  focusPart?: string
  select: (id: string, focus?: string) => void
}) {
  const mark = enabled && id ? node(doc, id) : undefined
  const m = mark?.type === 'columnChart' ? (mark as Chart) : undefined
  const origin = useLayerOrigin(m, id, svg, z)
  const [draft, write] = useState<{ source: Chart; text: string }>()
  const [hover, show] = useState<Pick>()
  const [series, choose] = useState(0)
  const [error, report] = useState('')
  const table = m && draft?.source === m ? draft.text : undefined
  const visible = !!m && !!origin
  const painting = visible && focusPart === 'paint' && table === undefined
  const stacked = m?.mode === 'stacked'
  const j = stacked ? Math.min(series, m.series.length - 1) : undefined
  const active = painting || table !== undefined
  function leave() {
    show(undefined)
  }
  function close() {
    write(undefined)
    report('')
    leave()
  }
  useEffect(() => {
    close()
  }, [id, m])
  useEffect(() => {
    choose(0)
  }, [id])
  function finish() {
    if (!m) return
    if (table !== undefined) {
      try {
        const q = readColumnTable(m, table)
        editPart('chart', q)
        close()
      } catch (e) {
        report(e instanceof Error ? e.message : String(e))
      }
      return
    }
    leave()
    select(id, 'chart')
  }
  function sample(e: Press, locked?: Pick) {
    if (!painting || !m || !origin) return
    const r = svg.getBoundingClientRect()
    return pickColumn(
      m,
      { x: (e.clientX - r.left) / z - origin.x, y: (e.clientY - r.top) / z - origin.y },
      j,
      e.shiftKey,
      e.ctrlKey || e.metaKey,
      locked,
    )
  }
  function track(e: Press) {
    if (painting) show(sample(e))
  }
  function start(e: Press) {
    if (!painting) return
    const hit = sample(e)
    if (!hit) {
      finish()
      return
    }
    show(hit)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, event: Press) => show(sample(event, hit)),
      finish: (_: number, __: number, event: Press) => {
        const q = sample(event, hit)
        leave()
        if (q && q.value !== m!.groups[q.i].values[q.j].value) editPart('paint', q.mark)
      },
    }
  }
  useEffect(() => {
    if (!active) return
    const keyboard = (e: KeyboardEvent) => {
      if (e.isComposing || e.defaultPrevented || (e.target as Element).closest('[role=menu],[role=dialog]')) return
      if (e.key === 'Escape' && table !== undefined) close()
      else if (e.key === 'Enter' && table !== undefined && (e.metaKey || e.ctrlKey)) finish()
      else if (!painting || (e.target as Element).closest('input,select,textarea,[contenteditable=true]')) return
      else if (e.key === 'Escape' || e.key === 'Enter') finish()
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', keyboard, true)
    return () => window.removeEventListener('keydown', keyboard, true)
  })
  if (!visible) return { active: false, start, track, leave, finish }
  function add(kind: 'group' | 'series') {
    if (!m) return
    try {
      const q = addColumn(m, kind)
      if (kind === 'series') choose(q.series.length - 1)
      editPart('paint', q)
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    }
  }
  const same = painting ? 'paint' : 'chart'
  const bar = (
    <div
      className="float plot-ink column-ink"
      data-slot="plot-ink"
      data-paste={table !== undefined || undefined}
      role="group"
      aria-label="막대그래프 편집"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {table === undefined ? (
        <>
          <div className="plot-ink-row">
            <button
              aria-label="막대 그리기"
              title="막대 그리기"
              aria-pressed={painting}
              onClick={() => (painting ? finish() : select(id, 'paint'))}
            >
              <ChartColumn />
              <span>막대 그리기</span>
            </button>
            <i />
            <button aria-label="막대 범주 추가" title="범주 추가" onClick={() => add('group')}>
              <Rows2 />
              <span>범주 +</span>
            </button>
            <button aria-label="막대 계열 추가" title="계열 추가" onClick={() => add('series')}>
              <Columns2 />
              <span>계열 +</span>
            </button>
            {m.series.length > 1 && (
              <button
                aria-label="누적 막대"
                title="누적 막대 전환"
                aria-pressed={stacked}
                onClick={() => editPart(same, arrangeColumns(m, stacked ? 'grouped' : 'stacked'))}
              >
                <ChartColumnStacked />
                <span>누적</span>
              </button>
            )}
            <button
              aria-label="가로 막대"
              title="가로 막대 전환"
              aria-pressed={!!m.horizontal}
              onClick={() => editPart(same, arrangeColumns(m, m.mode ?? 'grouped', !m.horizontal))}
            >
              <ChartBar />
            </button>
            <i />
            <button
              aria-label="표 붙여넣기"
              title="표 붙여넣기"
              onClick={() => {
                leave()
                write({ source: m, text: '' })
              }}
            >
              <ClipboardPaste />
              <span>표 붙여넣기</span>
            </button>
            {painting && (
              <button className="plot-submit" aria-label="막대 그리기 완료" title="완료 (Enter)" onClick={finish}>
                <Check />
                <span>완료</span>
              </button>
            )}
          </div>
          {painting && (
            <div className="column-hint">
              {stacked && m.series.length > 1 && (
                <select
                  aria-label="그릴 계열"
                  value={j}
                  onChange={(e) => {
                    choose(+e.target.value)
                    leave()
                  }}
                >
                  {m.series.map((s, i) => (
                    <option key={s.id} value={i}>
                      {s.label?.text || s.id}
                    </option>
                  ))}
                </select>
              )}
              <small>막대 끝을 클릭하거나 드래그 · Shift 눈금 맞춤 · Ctrl/⌘ 정밀 조절</small>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="plot-ink-row">
            <strong>표 붙여넣기</strong>
            <button title="닫기 (Esc)" aria-label="표 붙여넣기 취소" onClick={close}>
              <X />
            </button>
          </div>
          <p>
            스프레드시트에서 표를 복사하세요. 첫 열은 범주, 첫 행은 계열 이름으로 쓸 수 있습니다. 숫자만 넣으면
            기존 범주 이름을 유지합니다.
          </p>
          <textarea
            aria-label="막대 데이터 붙여넣기"
            autoFocus
            placeholder={'범주\t봄\t가을\n서울\t24\t17\n부산\t52\t41'}
            value={table}
            onChange={(e) => {
              write({ source: m, text: e.target.value })
              report('')
            }}
          />
          {error && <p role="alert">{error}</p>}
          <div className="plot-ink-row">
            <strong>기존 표를 교체합니다</strong>
            <button
              className="plot-submit"
              title="적용 (Ctrl/⌘ + Enter)"
              aria-label="표 적용"
              onClick={finish}
              disabled={!table.trim()}
            >
              <Check />
              적용
            </button>
          </div>
        </>
      )}
    </div>
  )
  return {
    active,
    start,
    track,
    leave,
    finish,
    bar,
    guides: painting && <ColumnPreview m={m} origin={origin} z={z} j={j} hover={hover} />,
  }
}
