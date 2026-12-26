import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { ChartPaste } from './ChartPaste'
import { useEffect, useState, type PointerEvent } from 'react'
import {
  ChartColumn,
  ChartColumnStacked,
  ChartBar,
  Percent,
  ClipboardPaste,
  Check,
  Columns2,
  Rows2,
} from 'lucide-react'
import type { ColumnChartMark as Chart } from '../../src/charts/column-types'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import { displayShare } from '../../src/charts/column-share'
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
  const last = m.mode === 'percent' && b?.j === m.series.length - 1
  const dot = b && (last ? b.foot : b.at)
  const y = b ? l.p(0, last ? b.low : b.high) : undefined,
    other = b ? l.p(l.extent, last ? b.low : b.high) : undefined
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
        {b && dot && y && other && (
          <>
            <line x1={y.x} y1={y.y} x2={other.x} y2={other.y} strokeDasharray={4 / z + ' ' + 3 / z} />
            <path d={b.d} fill="currentColor" fillOpacity={0.23} strokeWidth={1.5 / z} />
            <circle cx={dot.x} cy={dot.y} r={4.5 / z} fill="white" strokeWidth={1.7 / z} />
          </>
        )}
      </g>
      {b && dot && hover && (
        <Badge
          x={(origin.x + dot.x) * z}
          y={(origin.y + dot.y) * z - 21}
          text={
            (name ? name + '  ' : '') +
            (m.mode === 'percent' ? displayShare(b.end - b.start) : Number(hover.value.toPrecision(7)))
          }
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
  const stacked = m?.mode === 'stacked' || m?.mode === 'percent'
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
        if (q && q.mark.groups[q.i].values.some((c, j) => c.value !== m!.groups[q.i].values[j].value))
          editPart('paint', q.mark)
      },
    }
  }
  useEffect(() => {
    if (!active) return
    const keyboard = (e: KeyboardEvent) => {
      if (
        e.isComposing ||
        e.defaultPrevented ||
        (e.target as Element).closest('[role=menu],[role=dialog],[role=combobox],[data-select-popup]')
      )
        return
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
  const hasNegative = m.groups.some((g) => g.values.some((c) => c.value < 0))
  const same = painting ? 'paint' : 'chart'
  const bar = (
    <div
      className="float plot-ink column-ink"
      data-slot="plot-ink"
      data-paste={table !== undefined || undefined}
      role="group"
      aria-label={t('막대그래프 편집')}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {table === undefined ? (
        <>
          <div className="plot-ink-row">
            <button
              aria-label={t('막대 그리기')}
              data-ui-hint=""
              aria-pressed={painting}
              onClick={() => (painting ? finish() : select(id, 'paint'))}
            >
              <ChartColumn />
              <span>{t('막대 그리기')}</span>
            </button>
            <i />
            <button aria-label={t('막대 범주 추가')} data-ui-hint="" aria-description={t('범주 추가')} onClick={() => add('group')}>
              <Rows2 />
              <span>{t('범주 +')}</span>
            </button>
            <button aria-label={t('막대 계열 추가')} data-ui-hint="" aria-description={t('계열 추가')} onClick={() => add('series')}>
              <Columns2 />
              <span>{t('계열 +')}</span>
            </button>
            {m.series.length > 1 && (
              <button
                aria-label={t('누적 막대')}
                data-ui-hint="" aria-description={t('누적 막대 전환')}
                aria-pressed={m.mode === 'stacked'}
                onClick={() => editPart(same, arrangeColumns(m, m.mode === 'stacked' ? 'grouped' : 'stacked'))}
              >
                <ChartColumnStacked />
                <span>{t('누적')}</span>
              </button>
            )}
            {m.series.length > 1 && (
              <button
                aria-label={t('100% 누적 막대')}
                data-ui-hint="" aria-description={hasNegative ? t('음수는 구성비로 표시할 수 없습니다') : t('합계를 100%로 맞춰 구성비 비교')}
                aria-pressed={m.mode === 'percent'}
                disabled={hasNegative}
                onClick={() => editPart(same, arrangeColumns(m, m.mode === 'percent' ? 'grouped' : 'percent'))}
              >
                <Percent />
              </button>
            )}
            <button
              aria-label={t('가로 막대')}
              data-ui-hint="" aria-description={t('가로 막대 전환')}
              aria-pressed={!!m.horizontal}
              onClick={() => editPart(same, arrangeColumns(m, m.mode ?? 'grouped', !m.horizontal))}
            >
              <ChartBar />
            </button>
            <i />
            <button
              aria-label={t('표 붙여넣기')}
              data-ui-hint=""
              onClick={() => {
                leave()
                write({ source: m, text: '' })
              }}
            >
              <ClipboardPaste />
              <span>{t('표 붙여넣기')}</span>
            </button>
            {painting && (
              <button className="plot-submit" aria-label={t('막대 그리기 완료')} data-ui-hint="" aria-description={t('완료 (Enter)')} onClick={finish}>
                <Check />
                <span>{t('완료')}</span>
              </button>
            )}
          </div>
          {painting && (
            <div className="column-hint">
              {stacked && m.series.length > 1 && (
                <SearchSelect
                  aria-label={t('그릴 계열')}
                  value={j}
                  onValueChange={(next) => {
                    choose(+next)
                    leave()
                  }}
                >
                  {m.series.map((s, i) => (
                    <option key={s.id} value={i}>
                      {s.label?.text || s.id}
                    </option>
                  ))}
                </SearchSelect>
              )}
              <small>{t('막대 끝을 클릭하거나 드래그 · Shift 눈금 맞춤 · Ctrl/⌘ 정밀 조절')}</small>
            </div>
          )}
        </>
      ) : (
        <ChartPaste
          name={t('막대 데이터 붙여넣기')}
          value={table}
          error={error}
          close={close}
          apply={finish}
          hint={t('스프레드시트에서 표를 복사하세요. 첫 열은 범주, 첫 행은 계열 이름으로 쓸 수 있습니다. 숫자만 넣으면 기존 범주 이름을 유지합니다.')}
          placeholder={t('범주\t봄\t가을\n서울\t24\t17\n부산\t52\t41')}
          change={(text) => {
            write({ source: m, text })
            report('')
          }}
        />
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
