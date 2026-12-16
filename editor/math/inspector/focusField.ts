/** Explicit navigation reveals even a folded inspector group and places the
 * caret only after its inputs are visible. */
export function focusField(input?: HTMLInputElement | HTMLTextAreaElement | null, center = false) {
  if (!input) return
  input
    .closest('[data-property-section]')
    ?.querySelector<HTMLButtonElement>('[data-section-trigger][aria-expanded="false"]')
    ?.click()
  const handle = requestAnimationFrame(() => {
    if (!input.isConnected) return
    input.focus({ preventScroll: true })
    input.scrollIntoView({ block: center ? 'center' : 'nearest', inline: 'nearest' })
  })
  return () => cancelAnimationFrame(handle)
}

export function focusVariable(el: HTMLElement, name: string) {
  const root = el.closest('.ms-scroll')
  return focusField(
    root?.querySelector<HTMLInputElement>('[data-variable="' + CSS.escape(name) + '"] input[role=spinbutton]'),
    true,
  )
}
