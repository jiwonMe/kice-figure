import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useState, useEffect, type PointerEvent, type ReactNode } from 'react'
import { ClipboardPaste, Check, PenLine, Scaling, Trash2 } from 'lucide-react'
import { useLayerOrigin } from '../canvas/useLayerOrigin'
import { usePlacement } from '../canvas/usePlacement'
import { Badge, formatSize } from '../canvas/GripPrimitives'
import { type Document } from '../model'
import { ChartPaste } from './ChartPaste'

type SeriesChart = { x: number; y: number; series: { name: string; values: (number | null)[] }[] }
type Point = { i: number; x: number; y: number; value: number }
export type SeriesProps<Chart> = {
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

type Ghost<Chart, Q> = { preview: Q; next: Chart; erase: boolean }
type Options<Chart extends SeriesChart, Q extends Point> = {
  mark?: Chart
  title: string
  series?: number
  hint: string
  placeholder: string
  instruction: string
  label: (m: Chart, j: number) => string
  category: (m: Chart, i: number) => string
  read: (m: Chart, j: number, x: number, y: number, e: Press, locked?: number) => Ghost<Chart, Q> | undefined
  guide: (m: Chart, j: number, ghost: Ghost<Chart, Q>) => ReactNode
  tools: (m: Chart, j: number, start: (k: number, next: Chart) => void, leave: () => void) => ReactNode
  fit: (m: Chart, fit: boolean) => Chart
  paste: (m: Chart, raw: string, transpose: boolean) => Chart
}

/** Keep the pressed category locked through a drag, even across a different axis. */
export function useSeriesInk<Chart extends SeriesChart, Q extends Point>(
  { id, svg, z, editPart, select }: SeriesProps<Chart>,
  opts: Options<Chart, Q>,
) {
  const m = opts.mark
  const [transpose, flip] = useState(false)
  const o = useLayerOrigin(m, id, svg, z)
  const { active, mode, choose, ghost, preview, leave, finish } = usePlacement<'draw' | 'paste', Ghost<Chart, Q>>(
    id,
    !!m,
  )
  const [table, write] = useState('')
  const [error, report] = useState('')
  const [index, chooseSeries] = useState(0)

  const j = m ? Math.min(m.series.length - 1, opts.series ?? index) : 0
  useEffect(() => {
    chooseSeries(0)
    flip(false)
    write('')
    report('')
  }, [id])
  function pick(k: number) {
    leave()
    chooseSeries(k)
    select(id, 'series:' + k)
  }
  function read(e: Press, locked?: number): Ghost<Chart, Q> | undefined {
    if (!m || !o || mode !== 'draw') return
    const rect = svg.getBoundingClientRect()
    const x = (e.clientX - rect.left) / z - o.x,
      y = (e.clientY - rect.top) / z - o.y

    return opts.read(m, j, x, y, e, locked)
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
  const show = active && mode === 'draw' && !!ghost && !!o && !!m
  const q = ghost?.preview
  const guides = show && q && (
    <g transform={'translate(' + [o.x * z, o.y * z] + ')'} pointerEvents="none">
      <g
        transform={'scale(' + z + ')'}
        stroke={ghost.erase ? '#e34e3c' : '#0d99ff'}
        fill={ghost.erase ? '#e34e3c36' : '#0d99ff26'}
        strokeWidth={1.6 / z}
      >
        {opts.guide(m, j, ghost)}
      </g>
      <Badge
        x={q.x * z}
        y={q.y * z - 26}
        text={
          opts.category(m, q.i).replaceAll('\n', '') +
          ' · ' +
          m.series[j].name +
          ' ' +
          (ghost.erase ? t('지우기') : formatSize(q.value))
        }
      />
    </g>
  )
  if (!m || !o) return { active: false, leave, start, finish, track }

  function draw(k: number, next: Chart) {
    leave()
    chooseSeries(k)
    editPart('series:' + k, next)
    choose('draw')
  }
  function apply() {
    if (!m) return
    try {
      editPart('chart', opts.paste(m, table, transpose))
      write('')
      report('')
      finish()
    } catch (e) {
      report(e instanceof Error ? e.message : t('자료를 확인해 주세요.'))
    }
  }

  const bar = (
    <div
      className="float plot-ink column-ink"
      data-slot="plot-ink"
      data-paste={mode === 'paste' || undefined}
      role="group"
      aria-label={t('{0} 편집', opts.title)}
      onWheel={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {mode === 'paste' ? (
        <ChartPaste
          name={t('{0} 표 붙여넣기', opts.title)}
          value={table}
          change={(v) => {
            write(v)
            report('')
          }}
          error={error}
          close={finish}
          apply={apply}
          hint={opts.hint}
          placeholder={opts.placeholder}
          transpose={transpose}
          flip={(v) => {
            flip(v)
            report('')
          }}
        />
      ) : (
        <>
          <div className="plot-ink-row column-hint">
            <SearchSelect aria-label={t('편집 계열')} value={j} onValueChange={(next) => pick(+next)}>
              {m.series.map((_, k) => (
                <option key={k} value={k}>
                  {opts.label(m, k)}
                </option>
              ))}
            </SearchSelect>
            <button
              aria-label={t('값 찍기')}
              data-ui-hint="" aria-description={t('선택한 계열에 값 찍기')}
              aria-pressed={active}
              onClick={() => (active ? finish() : choose('draw'))}
            >
              <PenLine />
              <span>{t('값 찍기')}</span>
            </button>
            <i />

            {opts.tools(m, j, draw, leave)}
            <i />
            <button
              data-ui-hint=""
              aria-label={t('축을 데이터에 맞추기')}
              onClick={() => {
                leave()
                editPart('chart', opts.fit(m, true))
              }}
            >
              <Scaling />
            </button>
            <button
              data-ui-hint="" aria-description={t('선택한 계열의 값을 비우고 새로 입력')}
              aria-label={t('계열 값 비우기')}
              onClick={() => {
                const next = structuredClone(m)
                next.series[j].values.fill(null)
                draw(j, next)
              }}
            >
              <Trash2 />
            </button>
            <button
              data-ui-hint=""
              aria-label={t('표 붙여넣기')}
              onClick={() => {
                leave()
                report('')
                choose('paste')
              }}
            >
              <ClipboardPaste />
              <span>{t('표 붙여넣기')}</span>
            </button>
            {active && (
              <button className="plot-submit" data-ui-hint="" aria-description={t('완료 · Esc')} aria-label={t('값 찍기 완료')} onClick={finish}>
                <Check />
              </button>
            )}
          </div>
          {active && <small>{t('{0} · Shift 눈금 맞춤 · Ctrl/⌘ 정밀 조절 · Alt 지우기', opts.instruction)}</small>}
        </>
      )}
    </div>
  )
  return { active, bar, guides, start, track, leave, finish }
}
