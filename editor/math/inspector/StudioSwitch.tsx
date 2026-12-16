import { CheckBox } from '../../components/ui/check'
import { Grid2X2, Locate, Repeat2, Tags } from 'lucide-react'
import type { Studio } from './StudioPanel'

export function StudioSwitch({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <label
      className="ms-switch"
      data-inspector-field=""
      data-property-name={label}
      data-property-kind="flag"
      data-property-value={checked ? '켜짐' : '꺼짐'}
      data-ui-hint={hint}
    >
      <span>{label}</span>
      <CheckBox aria-label={label} role="switch" checked={checked} onCheckedChange={onChange} />
    </label>
  )
}

export function aids(s: Studio) {
  return [
    {
      label: '작도 격자',
      short: '격자',
      hint: '격자 표시 · 인쇄에는 포함되지 않습니다',
      icon: Grid2X2,
      checked: s.grid,
      onChange: s.displayGrid,
    },
    {
      label: '격자에 맞추기',
      short: '맞춤',
      hint: '격자 교차점에 맞춰 점을 배치합니다',
      icon: Locate,
      checked: s.gridSnap,
      onChange: s.snapGrid,
    },
    {
      label: '새 점 이름 표시',
      short: '점 이름',
      hint: '새로 만든 점에 이름을 붙입니다',
      icon: Tags,
      checked: s.labels,
      onChange: s.label,
    },
    {
      label: '연속 작도',
      short: '연속',
      hint: '그린 뒤에도 같은 도구를 사용합니다',
      icon: Repeat2,
      checked: s.repeat,
      onChange: s.keep,
    },
  ]
}

export function AidBar({ state: s }: { state: Studio }) {
  return (
    <div role="group" aria-label="작도 보조 도구" className="ms-assists">
      {aids(s).map(({ label, short, hint, checked, onChange, icon: Icon }) => (
        <button
          key={label}
          aria-pressed={checked}
          type="button"
          aria-label={label}
          data-ui-hint={hint}
          onClick={() => onChange(!checked)}
        >
          <Icon />
          <span>{short}</span>
        </button>
      ))}
    </div>
  )
}
