import type { ReactNode } from 'react'
import { dimensionBaseline, reprojectDimension, type DimensionAxis } from '../src/diagram-dimension'
import type { DiagramPoint as Point, DiagramGuide, DiagramAngleGuide } from '../src/diagram-types'
import type { CommonFields } from './OffsetFields'
import { Toggle } from 'dialkit'
import type { Path } from './model'
import { Pick } from './ScienceFields'

export function DimensionProjection({
  fields,
  fs,
  p,
  g,
  a,
  b,
  title = '치수선 위치',
}: {
  fields: CommonFields
  fs: number
  p: Path
  g: DiagramGuide<unknown>
  a: Point
  b: Point
  title?: string
}) {
  const { set, num } = fields
  return (
    <>
      <Pick
        label="치수선 방향"
        value={g.axis ?? 'x'}
        options={[
          ['x', '가로'],
          ['y', '세로'],
          ['aligned', '두 점과 평행'],
        ]}
        change={(axis) => set(p, reprojectDimension(a, b, g, axis as DimensionAxis, fs))}
      />
      {g.axis === 'aligned' && (
        <p className="science-help">치수선을 끌어 간격을 조절하세요. 음수를 입력하면 반대쪽에 표시됩니다.</p>
      )}
      {num([...p, 'baseline'], title, dimensionBaseline(a, b, g, fs), -10000, 10000)}
    </>
  )
}
type Measurement<T> = DiagramGuide<T> | DiagramAngleGuide<T>
type FieldProps<T> = {
  value: Measurement<T>
  p: Path
  fs: number
  fields: CommonFields
  ids: [string, string][]
  position: (a: T) => Point
  extra?: (q: T, p: Path) => ReactNode
  anchorEditor?: (q: T, p: Path, label: string) => ReactNode
}
export function MeasurementFields<T>({
  value: g,
  p,
  fs,
  fields,
  ids,
  position,
  extra,
  anchorEditor,
}: FieldProps<T>) {
  const { set, num, text, choose, toggle, clear } = fields
  const a = position(g.from),
    b = position(g.to)
  const endpoint = (q: T, k: string, label: string) => {
    if (anchorEditor) return anchorEditor(q, [...p, k], label)
    const path = [...p, k],
      pos = position(q),
      free = typeof q === 'object' && q && 'x' in q && 'y' in q
    return (
      <>
        <Pick
          label={label}
          value={typeof q === 'string' ? '@' + q : free ? '' : 'link'}
          options={[
            ['', '직접 배치'],
            ...(!free && typeof q !== 'string' ? [['link', '도형에 연결됨'] as [string, string]] : []),
            ...ids.map(([id, name]): [string, string] => ['@' + id, name]),
          ]}
          change={(s) => set(path, s ? s.slice(1) : pos)}
        />
        {extra?.(q, path)}
        {free && (
          <>
            {num([...path, 'x'], label + ' X')}
            {num([...path, 'y'], label + ' Y')}
          </>
        )}
      </>
    )
  }
  return (
    <>
      {'vertex' in g ? (
        <>
          {num([...p, 'radius'], '반지름', g.radius, 0.5, 300)}
          {toggle([...p, 'square'], '직각 표시')}
          {num([...p, 'haloWidth'], '글자 흰 테두리', 0, 0, 16)}
          {endpoint(g.vertex, 'vertex', '꼭짓점')}
        </>
      ) : (
        <>
          {choose([...p, 'kind'], '선 모양', {
            line: '선분',
            arrow: '화살표',
            double: '양쪽 화살표',
            dimension: '치수선',
          })}
          {g.kind === 'dimension' ? (
            <>
              <DimensionProjection {...{ fields, fs, p, g, a, b }} />
              {num([...p, 'extension'], '연장 길이', fs * 0.25, 0, 300)}
              {g.label && (
                <Toggle
                  label="표기 뒤 치수선 끊기"
                  checked={!!g.gap}
                  onChange={(v) => (v ? set([...p, 'gap'], g.fontSize ?? fs) : clear([...p, 'gap']))}
                />
              )}
              {g.gap && num([...p, 'gap'], '비울 길이', fs, 0.1, 250)}
            </>
          ) : (
            (!g.kind || g.kind === 'line') && num([...p, 'bend'], '휘어짐', 0, -150, 150)
          )}
          {g.kind &&
            g.kind !== 'line' &&
            num([...p, 'headSize'], '화살촉 크기', fs * (g.kind === 'dimension' ? 0.47 : 0.43), 1, 100)}
          {(!g.kind || g.kind === 'line' || g.kind === 'dimension') && (
            <Toggle
              label="점선"
              checked={!!g.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
            />
          )}
          {g.dash && (!g.kind || g.kind === 'line' || g.kind === 'dimension') && (
            <div className="dash-pairs">
              {g.dash.map((n, i) =>
                num(
                  [...p, 'dash', i],
                  ['선 길이', '공백', '짧은 선', '두 번째 공백'][i] ?? '길이 ' + (i + 1),
                  n,
                  0.1,
                  500,
                ),
              )}
            </div>
          )}
          {num([...p, 'strokeWidth'], '굵기', 1, 0.1, 20)}
        </>
      )}
      {text([...p, 'label'], '표기')}
      {g.label && (
        <details className="science-detail">
          <summary>표기 위치와 크기</summary>
          {num([...p, 'fontSize'], '글자 크기', fs, 1, 120)}
          {num(
            [...p, 'dx'],
            '가로 이동',
            'kind' in g && g.kind === 'dimension' && g.axis === 'y' ? -(g.fontSize ?? fs) : 0,
            -200,
            200,
          )}
          {num(
            [...p, 'dy'],
            '세로 이동',
            'kind' in g && g.kind === 'dimension' && (g.axis ?? 'x') === 'x' ? (g.fontSize ?? fs) * 0.85 : 0,
            -200,
            200,
          )}
        </details>
      )}
      {endpoint(g.from, 'from', '시작점')}
      {endpoint(g.to, 'to', '끝점')}
    </>
  )
}
