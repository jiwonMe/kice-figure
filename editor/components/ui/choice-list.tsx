import { t } from '../../../src/i18n/index'
import { Check } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'

export type Choice = { index: number; value: string; label: string; title?: string; disabled: boolean }
export type Group = { label?: string; items: Choice[] }

const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
// Index only the open menu. A model or region list can contain hundreds of names.
function indexGroups(groups: Group[]) {
  return groups.map(({ label, items }) => ({
    label,
    items: items.map((item) => {
      const text = [item.label, item.value, item.title, label].map((s) => normalize(s ?? '')).join(' ')
      const initials = text.replace(/[가-힣]/g, (letter) => letter.normalize('NFD')[0])
      return { ...item, text, initials }
    }),
  }))
}
function matchingGroups(groups: ReturnType<typeof indexGroups>, query: string) {
  const words = query.trim().split(/\s+/).map(normalize)
  if (!words[0]) return groups
  return groups
    .map(({ label, items }) => ({
      label,
      items: items.filter(({ text, initials }) =>
        words.every((word) => text.includes(word) || initials.includes(word)),
      ),
    }))
    .filter((group) => group.items.length)
}

export type MenuProps = {
  name: string
  listId: string
  groups: Group[]
  current?: Choice
  initial: string
  choose: (choice: Choice) => void
  tab: () => void
}

export function useChoiceList(
  { name, listId, groups, current, initial, choose, tab }: MenuProps,
  editable = false,
) {
  const list = useRef<HTMLDivElement>(null)
  const [query, filter] = useState(initial)
  const [highlight, point] = useState<number>()
  const index = useMemo(() => indexGroups(groups), [groups])
  const visible = useMemo(() => matchingGroups(index, query), [index, query])
  const items = visible.flatMap((g) => g.items)
  const enabled = items.filter((item) => !item.disabled)
  const active =
    enabled.find((item) => item.index === (highlight ?? (query ? undefined : current?.index))) ??
    (editable ? undefined : enabled[0])
  const optionId = (item: Choice) => listId + '-' + item.index
  const activeId = active && optionId(active)
  const keyboard = useRef(true)
  const pointerChoice = useRef(false)
  const first = active === enabled[0]
  useLayoutEffect(() => {
    const box = list.current
    if (!box || !keyboard.current) return
    const reveal = () => {
      if (!keyboard.current) return
      if (query && first) box.scrollTop = 0
      const row = activeId && box.ownerDocument.getElementById(activeId)
      if (!row) return
      const top = row.offsetTop
      const bottom = top + row.offsetHeight
      if (top < box.scrollTop) box.scrollTop = top
      else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight
    }
    reveal()
    // Radix applies the available height after the portal is first mounted.
    const resize = new ResizeObserver(reveal)
    resize.observe(box)
    return () => resize.disconnect()
  }, [activeId, query, first])
  function search(text: string) {
    keyboard.current = true
    point(undefined)
    filter(text)
  }
  function navigate(e: KeyboardEvent) {
    e.stopPropagation()
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
    if (e.key === 'Tab') return tab()
    if (e.key === 'Enter') {
      e.preventDefault()
      if (active) choose(active)
      else if (editable) tab()
      return
    }
    if (!enabled.length || e.ctrlKey || e.metaKey || e.altKey) return
    const n = enabled.length
    const i = active ? enabled.indexOf(active) : -1
    const row = list.current?.querySelector<HTMLElement>('[data-active]')
    const page = Math.max(1, Math.floor((list.current?.clientHeight ?? 240) / (row?.offsetHeight || 30)))
    let next
    switch (e.key) {
      case 'ArrowDown':
        next = (i + 1) % n
        break
      case 'ArrowUp':
        next = i <= 0 ? n - 1 : i - 1
        break
      case 'PageDown':
        next = Math.min(n - 1, i + page)
        break
      case 'PageUp':
        next = Math.max(0, i - page)
        break
      case 'Home':
        if (query || editable) return
        next = 0
        break
      case 'End':
        if (query || editable) return
        next = n - 1
        break
      default:
        return
    }
    e.preventDefault()
    keyboard.current = true
    point(enabled[next].index)
  }
  function option(item: Choice) {
    const selected = item.index === current?.index
    return (
      <div
        key={item.index}
        id={optionId(item)}
        role="option"
        data-value={item.value}
        aria-selected={selected}
        aria-disabled={item.disabled || undefined}
        data-active={active === item || undefined}
        data-ui-hint={item.title || item.label}
        data-hint-overflow={item.title && item.title !== item.label ? undefined : ''}
        onPointerMove={(e) => {
          if (!item.disabled && e.pointerType === 'mouse' && active !== item) {
            keyboard.current = false
            point(item.index)
          }
        }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (item.disabled) return
          pointerChoice.current = true
          choose(item)
        }}
      >
        <Check aria-hidden="true" />
        <span>{item.label}</span>
      </div>
    )
  }

  const options = (
    <>
      <div role="listbox" id={listId} ref={list} aria-label={name}>
        {visible.map((group) =>
          group.label ? (
            <div role="group" aria-label={group.label} key={group.items[0]?.index}>
              <div className="choice-heading" aria-hidden="true">
                {group.label}
              </div>
              {group.items.map(option)}
            </div>
          ) : (
            group.items.map(option)
          ),
        )}
      </div>
      <span role="status" className={items.length ? 'sr-only' : 'choice-empty'}>
        {items.length
          ? t('{0}개 항목', items.length)
          : editable
            ? t('검색 결과가 없습니다. 입력한 값을 그대로 사용할 수 있어요.')
            : t('검색 결과가 없습니다')}
      </span>
    </>
  )
  return { search, query, navigate, activeId, pointerChoice, options }
}
