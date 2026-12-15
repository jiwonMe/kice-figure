import type { ReactNode, KeyboardEvent } from 'react'
import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import { PropertyPanel, PropertyTools } from '../properties/PropertyNavigation'
import type { PropertyPage } from '../panel-memory'
import './controls.css'

type Props = {
  className: string
  page?: PropertyPage
  reset: () => void
  description: string
  tabs?: ReactNode
  children: ReactNode
}

export function ControlPanel({ className, page, reset, description, tabs, children }: Props) {
  return (
    <PropertyPanel lab page={page} className={className}>
      <div className="lab-panel-heading">
        {tabs}
        <h3>
          <SlidersHorizontal />
          실험 조건
        </h3>
        <PropertyTools />
        <button className="lab-quiet" aria-label="실험 조건 초기화" data-ui-hint={description} onClick={reset}>
          <RotateCcw />
          초기화
        </button>
      </div>
      <div className="scroll">{children}</div>
    </PropertyPanel>
  )
}

/** The apparatus and the inspector are two routes to the same input.
 * A collapsed group or the mobile analysis tab must never swallow focus. */
export function focusLabField(root: HTMLElement | null, key: string) {
  requestAnimationFrame(() => {
    const row = root?.querySelector<HTMLElement>('.lab-inspector [data-field="' + CSS.escape(key) + '"]')
    if (!row) return
    const group = row.closest('.props')
    const trigger = group?.querySelector<HTMLButtonElement>(':scope > [data-section-trigger][aria-expanded=false]')
    const focus = () => {
      const input = row.querySelector<HTMLElement>('input:enabled,button[role=combobox]:enabled')
      input?.focus({ preventScroll: true })
      row.scrollIntoView({ block: 'nearest' })
    }
    if (!trigger) return focus()
    trigger.click()
    requestAnimationFrame(focus)
  })
}

export function findLabField(e: KeyboardEvent<HTMLDivElement>, reveal: () => void) {
  if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.code !== 'KeyF' || e.nativeEvent.isComposing) return false
  e.preventDefault()
  e.stopPropagation()
  const dialog = e.currentTarget
  reveal()
  requestAnimationFrame(() => {
    const opened = dialog.querySelector<HTMLInputElement>('.property-finder input')
    if (opened) opened.select()
    else dialog.querySelector<HTMLButtonElement>('.lab-inspector .property-find')?.click()
  })
  return true
}
type ComparisonRow = {
  name: string
  reference: string
  current: string
  restore: () => void
}
export function LabComparison({ rows }: { rows: ComparisonRow[] }) {
  return (
    <div className="lab-baseline" role="group" aria-label="기준값과 현재 값">
      <div>
        <span>조건</span>
        <span>기준</span>
        <span>현재</span>
      </div>
      {rows.map(({ name, reference, current, restore }) => (
        <button
          type="button"
          key={name}
          disabled={reference === current}
          data-ui-hint={name + '만 기준값 ' + reference + ' 적용'}
          aria-label={name + ' 기준값 적용'}
          aria-description={reference + ' → ' + current}
          onClick={restore}
        >
          <span>{name}</span>
          <span>{reference}</span>
          <strong>{current}</strong>
        </button>
      ))}
    </div>
  )
}
