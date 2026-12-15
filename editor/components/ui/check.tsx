import { Check } from 'lucide-react'
import './check.css'

type CheckBoxProps = {
  checked: boolean
  disabled?: boolean
  role?: 'checkbox' | 'switch'
  'aria-label'?: string
  onCheckedChange: (checked: boolean) => void
}

// Keep the surrounding label clickable and share the drawing inspector's check mark.
export function CheckBox({ checked, disabled, role = 'checkbox', onCheckedChange, ...props }: CheckBoxProps) {
  return (
    <button
      {...props}
      type="button"
      className="ui-check"
      role={role}
      aria-checked={!!checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
    >
      {role === 'switch' ? <span aria-hidden /> : checked && <Check aria-hidden />}
    </button>
  )
}
