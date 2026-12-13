import type { InkPattern } from '../src/diagram-pattern'
import { Pick } from './ScienceFields'
import type { CommonFields } from './OffsetFields'
import type { Path } from './model'
export function PatternFields({
  fields,
  path: q,
  value: v,
  radius: r,
}: {
  fields: CommonFields
  path: Path
  value?: InkPattern
  radius: number
}) {
  const { set, num, text, clear } = fields
  return (
    <>
      <Pick
        label="무늬"
        value={v?.kind ?? ''}
        options={[
          ['', '없음'],
          ['hatch', '평행선'],
          ['dots', '점'],
        ]}
        change={(kind) =>
          kind
            ? set(q, { ...v, spacing: Math.max(v?.spacing ?? 7, r / (kind === 'dots' ? 177 : 4090)), kind })
            : clear(q)
        }
      />
      {v && (
        <>
          {num(
            [...q, 'spacing'],
            '간격',
            7,
            Math.max(0.1, r / (v.kind === 'dots' ? 177 : 4090)),
            Math.max(70, r / 177),
          )}
          {num([...q, 'angle'], '기울기', v.kind === 'dots' ? 0 : 45, -180, 180)}
          {num([...q, 'phase'], '시작 위치', 0, -20, 20)}
          {num([...q, 'size'], v.kind === 'dots' ? '점 반지름' : '선 굵기', 1, 0.01, 16, 0.05)}
          {text([...q, 'color'], '무늬 색', 'black')}
        </>
      )}
    </>
  )
}
