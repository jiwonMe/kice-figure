import { ImagePlus, Eye, EyeOff, ChevronRight, Lock } from 'lucide-react'
import { noteIndex, plateLabel, plateLabels } from '../../src/illustration/bitmap-edit'
import type { BitmapPlateMark } from '../../src/types'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { useIllustrations } from './IllustrationProvider'
import type { Path, RecordNode, Update } from '../model'

export function OpenIllustration({
  mark,
  base,
  update,
  index,
}: {
  mark: RecordNode
  base: Path
  update: Update
  index?: number
}) {
  const actions = useIllustrations()
  return (
    <div className="science-row">
      <button className="illustration-edit" onClick={() => actions.edit(mark, base, update, index)}>
        <ImagePlus size={15} />
        삽화·주석 편집
        <ChevronRight size={13} />
      </button>
    </div>
  )
}
export function BitmapControls(props: ScienceProps<BitmapPlateMark>) {
  const { mark: m, base, update, focusPart, selectPart } = props
  const { num, text, set } = controls(props)
  const i = noteIndex(m, focusPart ?? '')
  const note = m.notes[i]
  return (
    <>
      <Section name="삽화">
        <OpenIllustration mark={m} base={base} update={update} index={i} />
        <p className="science-help">
          그림을 더블클릭해 주석을 그립니다. 글자를 더블클릭하면 바로 수정할 수 있습니다.
        </p>
        {num(['opacity'], '그림 불투명도', 1, 0, 1, 0.05)}
        {num(['fontSize'], '기본 글자 크기', 18, 1, 300)}
        {num(['strokeWidth'], '기본 선 굵기', 1.2, 0.1, 50)}
      </Section>
      {note && (
        <Section name={plateLabels[note.kind]}>
          {'text' in note && (
            <>
              {text(['notes', i, 'text'], '문구')}
              {num(['notes', i, 'fontSize'], '글자 크기', m.fontSize ?? 18, 1, 300)}
            </>
          )}
          {note.kind !== 'label' && num(['notes', i, 'strokeWidth'], '굵기', m.strokeWidth ?? 1.2, 0.1, 50)}
        </Section>
      )}
      {m.notes.length > 0 && (
        <Section name={'주석 ' + m.notes.length + '개'}>
          {m.notes.map((n, j) => (
            <div key={j} className="science-row">
              <button
                style={{ minWidth: 0, flex: 1 }}
                disabled={n.locked || n.hidden}
                aria-pressed={i === j}
                onClick={() => selectPart('note:' + j)}
              >
                {n.locked && <Lock size={12} />}
                <span className="truncate">{plateLabel(n)}</span>
              </button>
              <button title={n.hidden ? '표시' : '숨기기'} onClick={() => set(['notes', j, 'hidden'], !n.hidden)}>
                {n.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          ))}
        </Section>
      )}
    </>
  )
}
