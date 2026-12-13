import { useState, useEffect, useMemo, type PointerEvent } from 'react'
import {
  ClipboardPaste,
  Check,
  PenLine,
  ChartColumn,
  ChartLine,
  ChartScatter,
  Scaling,
  Trash2,
} from 'lucide-react'
import type { ComboChartMark as Chart, ComboKind } from '../../src/charts/combo-types'
import { comboLayout, type ComboSample } from '../../src/charts/combo-geometry'
import {
  comboPart,
  moveComboValue,
  readComboTable,
  fitCombo,
  setComboValue,
  updateComboSeries,
} from '../../src/charts/combo-edit'
import { useLayerOrigin } from '../canvas/useLayerOrigin'
import { usePlacement } from '../canvas/usePlacement'
import { Badge, formatSize } from '../canvas/GripPrimitives'
import { node, type Document } from '../model'
import { ChartPaste } from './ChartPaste'

type Props = {
  doc: Document
  id: string
  svg: SVGSVGElement
  z: number
  enabled: boolean
  focusPart?: string
  editPart: (part: string, m: Chart) => void
  select: (id: string, part?: string) => void
}
type Press = PointerEvent<HTMLDivElement>
type Ghost = { preview: ComboSample; next: Chart; erase: boolean }

export function useComboInk({ doc, id, svg, z, enabled, focusPart, editPart, select }: Props) {
  const current = id && enabled ? node(doc, id) : undefined
  const m = current?.type === 'comboChart' ? (current as Chart) : undefined
  const layout = useMemo(() => (m ? comboLayout(m) : undefined), [m])
  const o = useLayerOrigin(m, id, svg, z)
  const { active, mode, choose, ghost, preview, leave, finish } = usePlacement<'draw' | 'paste', Ghost>(id, !!m)
  const [table, write] = useState('')
  const [error, report] = useState('')
  const [index, chooseSeries] = useState(0)
  const ref = focusPart && m ? comboPart(m, focusPart) : undefined
  const j = m ? Math.min(m.series.length - 1, ref?.kind === 'series' || ref?.kind === 'value' ? ref.j : index) : 0
  useEffect(() => {
    chooseSeries(0)
    write('')
    report('')
  }, [id])
  function pick(k: number) {
    leave()
    chooseSeries(k)
    select(id, 'series:' + k)
  }
  function read(e: Press, locked?: number): Ghost | undefined {
    if (!m || !o || !layout || mode !== 'draw') return
    const rect = svg.getBoundingClientRect()
    const x = (e.clientX - rect.left) / z - o.x,
      y = (e.clientY - rect.top) / z - o.y
    if (locked === undefined && (x < 0 || x > m.width || y > 0 || y < -m.height)) return
    const row = layout.traces[j]
    const i =
      locked ?? Math.max(0, Math.min(m.categories.length - 1, Math.round((x - layout.center(0)) / layout.step)))
    const prior = row.samples[i]
    if (e.altKey) return prior ? { preview: prior, next: setComboValue(m, j, i, null), erase: true } : undefined
    const seeded = prior ? m : setComboValue(m, j, i, m.stacked && row.s.kind === 'bar' ? 0 : row.scale.base)
    const l = prior ? layout : comboLayout(seeded)
    const q = l.traces[j].samples[i]!
    const next = moveComboValue(seeded, l, q, y, e.shiftKey, e.ctrlKey || e.metaKey)
    return { preview: comboLayout(next).traces[j].samples[i]!, next, erase: false }
  }
  function track(e: Press) {
    preview(read(e))
  }
  function start(e: Press) {
    const hit = read(e)
    if (!hit) return
    preview(hit)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, event: Press) => preview(read(event, hit.preview.i)),
      finish: (_: number, __: number, event: Press) => {
        const result = read(event, hit.preview.i)
        leave()
        if (result) editPart('value:' + j + ':' + hit.preview.i, result.next)
      },
    }
  }
  const show = active && mode === 'draw' && !!ghost && !!o && !!m && !!layout
  const q = ghost?.preview
  const guides = show && q && (
    <g transform={'translate(' + [o.x * z, o.y * z] + ')'} pointerEvents="none">
      <g
        transform={'scale(' + z + ')'}
        stroke={ghost.erase ? '#e34e3c' : '#0d99ff'}
        fill={ghost.erase ? '#e34e3c36' : '#0d99ff26'}
        strokeWidth={1.6 / z}
      >
        <path
          strokeDasharray={[4 / z, 3 / z].join(' ')}
          d={'M' + [q.side === 'left' ? 0 : m.width, q.y] + 'H' + q.x + 'V0'}
          fill="none"
        />
        {layout.traces[j].s.kind === 'bar' ? (
          <rect
            x={q.x - layout.bar / 2}
            width={layout.bar}
            y={Math.min(q.base, q.y)}
            height={Math.abs(q.y - q.base)}
          />
        ) : (
          <circle cx={q.x} cy={q.y} r={4 / z} />
        )}
      </g>
      <Badge
        x={q.x * z}
        y={q.y * z - 26}
        text={
          m.categories[q.i].replaceAll('\n', '') +
          ' · ' +
          m.series[j].name +
          ' ' +
          (ghost.erase ? '지우기' : formatSize(q.value))
        }
      />
    </g>
  )
  if (!m || !o) return { active: false, leave, start, finish, track }
  const series = m.series[j]
  function apply() {
    if (!m) return
    try {
      editPart('chart', readComboTable(m, table))
      write('')
      report('')
      finish()
    } catch (e) {
      report(e instanceof Error ? e.message : '자료를 확인해 주세요.')
    }
  }
  function switchKind(kind: ComboKind) {
    if (!m || kind === series.kind) return
    editPart('series:' + j, updateComboSeries(m, j, { kind }))
    leave()
  }
  const bar = (
    <div
      className="float plot-ink column-ink"
      data-slot="plot-ink"
      data-paste={mode === 'paste' || undefined}
      role="group"
      aria-label="복합 그래프 편집"
      onWheel={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {mode === 'paste' ? (
        <ChartPaste
          name="복합 그래프 표 붙여넣기"
          value={table}
          change={(v) => {
            write(v)
            report('')
          }}
          error={error}
          close={finish}
          apply={apply}
          hint="첫 열에 월·연령 등 범주를 넣으세요. 첫 행에 계열 이름이 있으면 같은 이름의 축과 스타일이 유지됩니다. 빈칸은 결측으로 처리됩니다."
          placeholder={'월\t기온\t강수량\n1\t-3\t28\n2\t1\t45'}
        />
      ) : (
        <>
          <div className="plot-ink-row column-hint">
            <select aria-label="편집 계열" value={j} onChange={(e) => pick(+e.target.value)}>
              {m.series.map((s, k) => (
                <option key={k} value={k}>
                  {s.name} · {s.axis === 'right' ? '오른쪽' : '왼쪽'}
                </option>
              ))}
            </select>
            <button
              aria-label="값 찍기"
              title="선택한 계열에 값 찍기"
              aria-pressed={active}
              onClick={() => (active ? finish() : choose('draw'))}
            >
              <PenLine />
              <span>값 찍기</span>
            </button>
            <i />
            {(
              [
                ['bar', '막대', ChartColumn],
                ['line', '선', ChartLine],
                ['point', '점', ChartScatter],
              ] as const
            ).map(([kind, title, Icon]) => (
              <button
                key={kind}
                title={title + ' 계열로 전환'}
                aria-label={title + ' 계열로 전환'}
                aria-pressed={series.kind === kind}
                onClick={() => switchKind(kind)}
              >
                <Icon />
              </button>
            ))}
            <i />
            <button
              title="축을 데이터에 맞추기"
              aria-label="축을 데이터에 맞추기"
              onClick={() => {
                leave()
                editPart('chart', fitCombo(m, true))
              }}
            >
              <Scaling />
            </button>
            <button
              title="선택한 계열의 값을 비우고 새로 입력"
              aria-label="계열 값 비우기"
              onClick={() => {
                leave()
                const next = structuredClone(m)
                next.series[j].values.fill(null)
                editPart('series:' + j, next)
                choose('draw')
              }}
            >
              <Trash2 />
            </button>
            <button
              title="표 붙여넣기"
              aria-label="표 붙여넣기"
              onClick={() => {
                leave()
                report('')
                choose('paste')
              }}
            >
              <ClipboardPaste />
              <span>표 붙여넣기</span>
            </button>
            {active && (
              <button className="plot-submit" title="완료 · Esc" aria-label="값 찍기 완료" onClick={finish}>
                <Check />
              </button>
            )}
          </div>
          {active && <small>높이를 클릭하거나 끌기 · Shift 눈금 맞춤 · Ctrl/⌘ 정밀 조절 · Alt 지우기</small>}
        </>
      )}
    </div>
  )
  return { active, bar, guides, start, track, leave, finish }
}
