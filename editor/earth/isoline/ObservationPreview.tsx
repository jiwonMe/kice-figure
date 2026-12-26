import { t } from '../../../src/i18n/index'
import { type MouseEvent, useMemo, useEffect, useRef, useState } from 'react'
import { Grid2x2 } from 'lucide-react'
import { draw, drawingElement } from '../../render'
import type { Document } from '../../model'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { positionDescription } from './SurveyPosition'
import { address, readAddress, type Point } from '../../../src/workspace/sheet'

type Props = {
  m: Field
  typography?: Document['typography']
  active?: string
  count: number
  jump: (p: Point) => void
}
export function ObservationPreview({ m, typography, active, count, jump }: Props) {
  const holder = useRef<HTMLDivElement>(null)
  const [show, toggle] = useState(false)
  const [failed, fail] = useState('')
  const pad = Math.max(6, (m.fontSize ?? 20) * 0.8),
    width = Math.ceil(m.width + 2 * pad),
    height = Math.ceil(m.height + 2 * pad)
  const { values } = m.grid!
  const nx = values[0].length,
    ny = values.length
  useEffect(() => {
    let closed = false
    const timer = setTimeout(async () => {
      try {
        const plate = await draw({
          figureVersion: 1,
          page: { width, height },
          typography,
          marks: [{ ...m, x: pad, y: pad }],
        })
        if (closed) return
        const svg = drawingElement(plate.svg, new Set())
        holder.current?.replaceChildren(svg)
        fail('')
      } catch (e) {
        if (!closed) fail(e instanceof Error ? e.message : t('미리보기를 열 수 없습니다.'))
      }
    }, 90)
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [m, typography, pad, width, height])
  const stride = Math.max(1, Math.ceil(Math.sqrt((nx * ny) / 950)))
  const [hover, scan] = useState<Point>()
  const stepX = m.width / (nx - 1),
    stepY = m.height / (ny - 1)
  const samples = useMemo(() => {
    if (!show) return null
    const r = Math.min(m.width / 120, m.height / 92, 0.21 * stride * Math.min(stepX, stepY))
    let d = ''
    for (let i = 0; i < ny; i += stride)
      for (let j = 0; j < nx; j += stride) d += 'M' + (pad + j * stepX) + ',' + (pad + i * stepY) + 'h.001'
    return <path d={d} stroke="#0d99ff" strokeWidth={2 * r} strokeLinecap="round" opacity=".68" />
  }, [show, stride, nx, ny, pad, stepX, stepY, m.width, m.height])
  function closest(e: MouseEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM()
    if (!matrix) return
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    const i = Math.round((y - pad) / stepY),
      j = Math.round((x - pad) / stepX)
    if (x < pad - 1 || y < pad - 1 || x > pad + m.width + 1 || y > pad + m.height + 1) return
    return { row: Math.max(0, Math.min(ny - 1, i)), col: Math.max(0, Math.min(nx - 1, j)) }
  }
  const cell = readAddress(active)
  const here = hover ?? cell
  const coord = (p: Point) => ({ x: p.col * stepX, y: p.row * stepY })
  const name = here && values[here.row]?.[here.col] != null && address(here.row, here.col)
  const readout =
    here && name && (positionDescription(m, coord(here)) || values[here.row][here.col] + (m.grid?.unit ?? ''))
  const marker = (p: Point | undefined, main: boolean) => {
    if (!p || values[p.row]?.[p.col] == null) return null
    const { x, y } = coord(p)
    const r = Math.min(m.width, m.height) * 0.011
    return (
      <g
        transform={'translate(' + (pad + x) + ' ' + (pad + y) + ')'}
        data-sample={address(p.row, p.col)}
        data-active={main}
      >
        <circle r={r} stroke="#fff" strokeWidth={r * 0.45} fill={main ? '#0d99ff' : '#fff9'} />
        <circle r={1.4 * r} fill="none" stroke="#0d99ff" strokeWidth={r * 0.32} />
      </g>
    )
  }
  return (
    <div className="ob-visual">
      <div className="ob-space">
        <b>{t('인쇄 미리보기')}</b>
        <button
          aria-pressed={show}
          onClick={() => toggle(!show)}
          data-ui-hint="" aria-description={stride > 1 ? t('관측 위치 일부를 생략합니다') : t('파란 관측 위치는 인쇄되지 않습니다')}
        >
          <Grid2x2 />
          {t('관측 위치')}
        </button>
      </div>
      <div className="ob-window">
        <div className="ob-paper" style={{ aspectRatio: width + '/' + height }}>
          <div className="ob-render" ref={holder} />
          <svg
            className="ob-points"
            aria-label={t('인쇄에서 제외할 관측 위치')}
            viewBox={'0 0 ' + width + ' ' + height}
            onMouseMove={(e) => {
              const p = closest(e)
              scan((old) => (old?.row === p?.row && old?.col === p?.col ? old : p))
            }}
            onMouseLeave={() => scan(undefined)}
            onClick={(e) => {
              const p = closest(e)
              if (p) {
                scan(undefined)
                jump(p)
              }
            }}
          >
            {samples}
            {marker(cell, true)}
            {marker(hover, false)}
          </svg>
        </div>
      </div>
      {failed ? (
        <span role="alert">{failed}</span>
      ) : (
        <>
          <div className="ob-space ob-meta">
            <span>
              {t('{0}개 선 생성 · {1}개 표시', count, m.lines.length)}
            </span>
            <small>
              {show
                ? stride > 1
                  ? t('관측 위치 일부는 생략합니다')
                  : t('파란 위치는 인쇄되지 않습니다')
                : t('적용 후 선과 수치를 직접 조절할 수 있습니다')}
            </small>
          </div>
          <div className="ob-cursor">
            {name ? (
              <>
                <b>{name}</b>
                {readout}
              </>
            ) : (
              <>{t('위치를 누르면 해당 관측값을 편집합니다')}</>
            )}
          </div>
        </>
      )}
    </div>
  )
}
