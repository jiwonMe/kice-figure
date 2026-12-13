import { LabelAlignment } from './LabelAlignment'
import { Toggle } from 'dialkit'
import type { OffsetLabel } from '../src/diagram-label'
import type { Path } from './model'
import { InspectorText } from './PropertyControls'
import type { controls } from './ScienceFields'

export type CommonFields = Omit<ReturnType<typeof controls>, 'change'>

export function OffsetFields({
  fields,
  p,
  value,
  label,
  fs,
  dx = 0,
  dy = 0,
  leader = false,
  circle = false,
}: {
  fields: CommonFields
  p: Path
  value?: OffsetLabel
  label: string
  fs: number
  dx?: number
  dy?: number
  leader?: boolean
  circle?: boolean
}) {
  const { set, clear, num, toggle } = fields
  return (
    <>
      <InspectorText
        key={p.join('/')}
        name={label}
        value={value?.text ?? ''}
        change={(text) => (text || typeof p.at(-1) === 'number' ? set([...p, 'text'], text, true) : clear(p))}
      />
      {value && (
        <details className="science-detail">
          <summary>{label} 배치</summary>
          {num([...p, 'dx'], '가로 이동', dx, -200, 200)}
          {num([...p, 'dy'], '세로 이동', dy, -200, 200)}
          {fields.optional(
            [...p, 'font'],
            '서체',
            { 'kice:gothic': '고딕', 'kice:serif': '명조', 'kice:math': '수식' },
            '자동',
          )}
          <InspectorText
            name="글자 색상"
            value={value.fill ?? ''}
            change={(v) => (v.trim() ? set([...p, 'fill'], v, true) : clear([...p, 'fill']))}
          />
          {num([...p, 'fontSize'], '글자 크기', fs, 1, 100)}
          {(value.text.includes('\n') || value.box) && (
            <LabelAlignment value={value.align ?? 'center'} change={(a) => set([...p, 'align'], a)} />
          )}
          {value.text.includes('\n') && num([...p, 'leading'], '줄 간격', (value.fontSize ?? fs) * 1.24, 1, 150)}
          {value.text.includes('\n\n') &&
            num([...p, 'emptyLineHeight'], '빈 줄 높이', value.leading ?? (value.fontSize ?? fs) * 1.24, 0, 150)}
          {(/^[A-Z](?:_\d+)?기|\p{Script=Hangul}\(|\(.*?,\s*\p{Script=Hangul}|^\d[\d.,]*\p{Script=Hangul}|\p{Script=Hangul}.*\s+[A-Za-z*]|\n[A-Za-z*]/u.test(
            value.text,
          ) ||
            value.mathSize) &&
            num([...p, 'mathSize'], '영문·기호 크기', value.fontSize ?? fs, 1, 120)}
          {num([...p, 'haloWidth'], '흰 테두리', 0, 0, 16)}
          {circle && (
            <>
              <Toggle
                label="동그라미"
                checked={!!value.circle}
                onChange={(v) => (v ? set([...p, 'circle'], fs * 0.48) : clear([...p, 'circle']))}
              />
              {value.circle && num([...p, 'circle'], '기호 반지름', value.circle, 0.1, 120)}
            </>
          )}
          {leader && toggle([...p, 'leader'], '지시선')}
        </details>
      )}
    </>
  )
}
