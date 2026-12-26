import { t } from '../../../src/i18n/index'
import { useSyncExternalStore } from 'react'
import { Magnet, Check } from 'lucide-react'
import { DropdownMenuItem } from '../../components/ui/dropdown-menu'

const key = 'kice-figure:point-snap'
const label = t('선·도형·교점에 맞추기')
const tip = t('{0} · 가장자리 포함 · Ctrl/⌘를 누른 채 드래그하면 일시 해제', label)
const listeners = new Set<() => void>()
function read() {
  try {
    return localStorage.getItem(key) !== 'off'
  } catch {
    return true
  }
}
let enabled = read()
function subscribe(update: () => void) {
  listeners.add(update)
  return () => {
    listeners.delete(update)
  }
}
function toggle() {
  enabled = !enabled
  try {
    localStorage.setItem(key, enabled ? 'on' : 'off')
  } catch {
    /* Also works in a private tab. */
  }
  for (const update of listeners) update()
}
export const usePointSnapping = () =>
  useSyncExternalStore(
    subscribe,
    () => enabled,
    () => true,
  )
export function PointSnapSwitch() {
  const active = usePointSnapping()
  return (
    <button
      className="point-snap-switch"
      type="button"
      data-ui-hint="" aria-description={tip}
      aria-label={label}
      aria-pressed={active}
      onClick={toggle}
    >
      <Magnet aria-hidden />
    </button>
  )
}
export function PointSnapMenu() {
  const active = usePointSnapping()
  return (
    <DropdownMenuItem data-ui-hint="" aria-description={tip} onSelect={toggle}>
      {active ? <Check /> : <Magnet />}
      {label}
    </DropdownMenuItem>
  )
}
