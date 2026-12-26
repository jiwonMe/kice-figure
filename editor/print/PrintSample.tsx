import { t } from '../../src/i18n/index'
import { useEffect, useRef } from 'react'
import type { FigureMark, TypographyPreset } from '../../src/types'
import { draw, drawingElement } from '../render'

function label(text: string, x: number, y: number, size: number): FigureMark {
  return {
    type: 'text',
    encode: {
      update: {
        text: { value: text },
        x: { value: x },
        y: { value: y },
        fontSize: { value: size },
        align: { value: 'center' },
        baseline: { value: 'middle' },
      },
    },
  }
}

// Use the same font routing, optical widths and script positions as the
// artboard. A preview has no selectable layers or history of its own.
export function PrintSample({
  value,
  math = false,
  cell = false,
  table = false,
  typography,
}: {
  value?: string
  math?: boolean
  cell?: boolean
  table?: boolean
  typography?: TypographyPreset
}) {
  const holder = useRef<HTMLDivElement>(null)
  const sample = value === undefined
  const width = sample ? 216 : 260
  const height = sample ? 48 : cell ? Math.min(96, 10 + 26 * (value?.split('\n').length ?? 1)) : math ? 55 : 36
  useEffect(() => {
    let disposed = false
    const timer = setTimeout(async () => {
      const text = cell ? value : value?.split('\n')[0]
      if (!sample && (!text || text.length > 240)) return
      const marks: FigureMark[] =
        text === undefined
          ? [label('기온 변화', 56, 24, 19), label('12.5', 129, 24, 20), label('㉠', 184, 24, 23)]
          : cell
            ? [
                {
                  type: 'table',
                  x: 0,
                  y: 0,
                  width,
                  rows: [{ cells: [text], height }],
                  strokeWidth: 0,
                  fontSize: 17,
                  padding: 4,
                },
              ]
            : [
                math
                  ? { type: 'drawingGuide', x: width / 2, y: height / 2, fontSize: 20, formula: { text } }
                  : label(text, width / 2, height / 2, 20),
              ]
      try {
        const result = await draw({ figureVersion: 1, page: { width, height }, typography, marks })
        if (disposed || !holder.current) return
        const svg = drawingElement(result.svg, new Set())
        for (const layer of svg.querySelectorAll('[data-layer]')) layer.removeAttribute('data-layer')
        holder.current.replaceChildren(svg)
      } catch {
        if (!disposed) holder.current?.replaceChildren()
      }
    }, 60)
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [value, math, cell, sample, width, height, typography])
  return (
    <div
      ref={holder}
      className={sample ? 'page-font-sample' : 'math-sample'}
      aria-label={
        sample ? t('도판 글꼴 미리보기') : cell ? (table ? t('셀 미리보기') : t('본문 미리보기')) : t('수식 미리보기')
      }
      style={{ height }}
    />
  )
}
