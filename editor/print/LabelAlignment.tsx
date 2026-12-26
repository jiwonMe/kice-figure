import { t } from '../../src/i18n/index'
import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react'

export type Alignment = 'left' | 'center' | 'right'
const items = [
  ['left', t('왼쪽'), AlignLeft, 'L'],
  ['center', t('가운데'), AlignCenter, 'T'],
  ['right', t('오른쪽'), AlignRight, 'R'],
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
    <div className="label-align" role="group" aria-label={t('글자 정렬')}>
      {items.map(([a, name, Icon, key]) => (
        <button
          type="button"
          key={a}
          aria-label={t('{0} 정렬', name)}
          aria-pressed={value === a}
          data-ui-hint="" aria-description={t('{0} 정렬{1}', name, (inline ? ' (⌘ / Ctrl + Alt + ' + key + ')' : ''))}
          onClick={() => change(a)}
        >
          <Icon />
        </button>
      ))}
    </div>
  )
}
