import { t } from '../../src/i18n/index'
import { useState, type ReactNode, type KeyboardEvent } from 'react'
import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { PropertyPanel, PropertyTools } from '../properties/PropertyNavigation'
import type { PropertyPage } from '../panel-memory'
import './controls.css'

type Props = {
  className: string
  page: PropertyPage
  reset: () => void
  options: { name: string; detail: string; disabled: boolean; apply: () => void }[]
  description: string
  tabs?: ReactNode
  children: ReactNode
}

export function ControlPanel({ className, page, reset, options, description, tabs, children }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <PropertyPanel studio="lab" page={page} className={className}>
      <div className="lab-panel-heading">
        {tabs}
        <h3>
          <SlidersHorizontal />
          {t('실험 조건')}
        </h3>
        <PropertyTools />
        <div
          className="lab-reset"
          onContextMenu={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setOpen(true)
          }}
        >
          <button
            className="lab-quiet"
            aria-label={t('실험 조건 초기화')}
            data-ui-hint={t('{0} · 우클릭으로 초기화 범위 선택', description)}
            onClick={reset}
          >
            <RotateCcw />
            <span>{t('초기화')}</span>
          </button>
          <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger aria-label={t('초기화 범위 선택')} data-ui-hint="">
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="lab-menu lab-reset-options" aria-label={t('초기화 범위')}>
              {options.map(({ name, detail, disabled, apply }) => (
                <DropdownMenuItem
                  key={name}
                  aria-label={name}
                  aria-description={detail}
                  disabled={disabled}
                  onSelect={apply}
                >
                  {name}
                  <small>{detail}</small>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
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
    <div className="lab-baseline" role="group" aria-label={t('기준값과 현재 값')}>
      <div>
        <span>{t('조건')}</span>
        <span>{t('기준')}</span>
        <span>{t('현재')}</span>
      </div>
      {rows.map(({ name, reference, current, restore }) => (
        <button
          type="button"
          key={name}
          disabled={reference === current}
          data-ui-hint={t('{0}만 기준값 {1} 적용', name, reference)}
          aria-label={t('{0} 기준값 적용', name)}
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
