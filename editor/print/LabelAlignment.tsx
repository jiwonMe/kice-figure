import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react'

export type Alignment = 'left' | 'center' | 'right'
const items = [
  ['left', '왼쪽', AlignLeft, 'L'],
  ['center', '가운데', AlignCenter, 'T'],
  ['right', '오른쪽', AlignRight, 'R'],
] as const
export function LabelAlignment({
  value,
  change,
  inline = false,
}: {
  value: Alignment
  change: (v: Alignment) => void
  inline?: boolean
}) {
  return (
    <div className="label-align" role="group" aria-label="글자 정렬">
      {items.map(([a, name, Icon, key]) => (
        <button
          type="button"
          key={a}
          aria-label={name + ' 정렬'}
          aria-pressed={value === a}
          data-ui-hint="" aria-description={name + ' 정렬' + (inline ? ' (⌘ / Ctrl + Alt + ' + key + ')' : '')}
          onClick={() => change(a)}
        >
          <Icon />
        </button>
      ))}
    </div>
  )
}
