import { useEffect, useRef, useState } from 'react'
import { Grid2x2 } from 'lucide-react'
import { draw, drawingElement } from '../../render'
import type { Document } from '../../model'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { address } from '../../../src/workspace/sheet'

type Props = { m: Field; typography?: Document['typography']; active?: string; count: number }
export function ObservationPreview({ m, typography, active, count }: Props) {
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
        if (!closed) fail(e instanceof Error ? e.message : '미리보기를 열 수 없습니다.')
      }
    }, 90)
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [m, typography, pad, width, height])
  const stride = Math.max(1, Math.ceil(Math.sqrt((nx * ny) / 2600)))
  const grid = show || !!active
  const r = Math.min(m.width / 63, m.height / 40, Math.max(m.width / (nx - 1), m.height / (ny - 1)) * 0.18)
  return (
    <div className="ob-visual">
      <div className="ob-space">
        <b>인쇄 미리보기</b>
        <button aria-pressed={show} onClick={() => toggle(!show)} title="파란 관측 위치는 인쇄되지 않습니다">
          <Grid2x2 />
          관측 위치
        </button>
      </div>
      <div className="ob-window">
        <div className="ob-paper" style={{ aspectRatio: width + '/' + height }}>
          <div className="ob-render" ref={holder} />
          {grid && (
            <svg
              className="ob-points"
              aria-label="인쇄에서 제외할 관측 위치"
              viewBox={'0 0 ' + width + ' ' + height}
            >
              {values.map((row, i) =>
                row.map((n, j) => {
                  const focused = address(i, j) === active
                  if (!focused && (!show || i % stride || j % stride)) return null
                  const x = pad + (j * m.width) / (nx - 1),
                    y = pad + (i * m.height) / (ny - 1)
                  return (
                    <g
                      key={i + '-' + j}
                      transform={'translate(' + x + ' ' + y + ')'}
                      data-sample={address(i, j)}
                      data-active={focused}
                    >
                      <circle
                        r={focused ? r : r * 0.4}
                        stroke="#fff"
                        strokeWidth={r * 0.2}
                        fill="#0d99ff"
                        fillOpacity={focused ? 1 : 0.58}
                      />
                      {focused && <circle r={r * 1.45} stroke="#0d99ff" strokeWidth={r * 0.18} fill="none" />}
                      <title>{address(i, j) + ' · ' + n}</title>
                    </g>
                  )
                }),
              )}
            </svg>
          )}
        </div>
      </div>
      {failed ? (
        <span role="alert">{failed}</span>
      ) : (
        <div className="ob-space ob-meta">
          <span>
            {count}개 선 생성 · {m.lines.length}개 표시
          </span>
          <small>
            {grid
              ? stride > 1
                ? '관측 위치 일부는 생략합니다'
                : '파란 위치는 인쇄되지 않습니다'
              : '적용 후 선과 수치를 직접 조절할 수 있습니다'}
          </small>
        </div>
      )}
    </div>
  )
}
