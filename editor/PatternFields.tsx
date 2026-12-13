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
          ['grain', '불규칙한 점'],
          ['fibers', '섬유'],
        ]}
        change={(kind) =>
          kind
            ? set(q, { ...v, spacing: Math.max(v?.spacing ?? 7, r / (kind !== 'hatch' ? 177 : 4090)), kind })
            : clear(q)
        }
      />
      {v && (
        <>
          {num(
            [...q, 'spacing'],
            '간격',
            7,
            Math.max(0.1, r / (v.kind !== 'hatch' ? 177 : 4090)),
            Math.max(70, r / 177),
          )}
          {num([...q, 'angle'], '기울기', v.kind === 'dots' || v.kind === 'grain' ? 0 : 45, -180, 180)}
          {num([...q, 'phase'], '시작 위치', 0, -20, 20)}
          {num(
            [...q, 'size'],
            v.kind === 'dots' || v.kind === 'grain' ? '점 반지름' : '선 굵기',
            1,
            0.01,
            16,
            0.05,
          )}
          {v.kind === 'fibers' && num([...q, 'length'], '섬유 길이', v.spacing * 2.5, 0.1, 250)}
          {(v.kind === 'grain' || v.kind === 'fibers') && (
            <div className="science-row">
              <button onClick={() => set([...q, 'seed'], (v.seed ?? 17) + 1)}>무늬 새로 섞기</button>
            </div>
          )}
          {num([...q, 'opacity'], '무늬 불투명도', 1, 0, 1, 0.01)}
          {text([...q, 'color'], '무늬 색', 'black')}
        </>
      )}
    </>
  )
}
