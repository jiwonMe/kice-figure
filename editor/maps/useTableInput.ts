import { useRef, useCallback, type RefObject } from 'react'

type State = { text: string; start: number; end: number }
/** Avoid the browser's per-line native edit cost for multi-thousand-row
 * pastes. Keep normal IME, small pastes and single-cell edits native. */
export function useTableInput(ref: RefObject<HTMLTextAreaElement | null>, input: (s: string) => void) {
  const write = useRef(input)
  write.current = input
  return useCallback(
    (el: HTMLTextAreaElement | null) => {
      ref.current = el
      if (!el) return
      let edit: { before: State; after: State } | undefined
      const put = ({ text, start, end }: State) => {
        el.value = text
        el.setSelectionRange(start, end)
        write.current(text)
      }
      function insert(event: Event, raw: string | undefined | null) {
        if (!el || !raw || raw.length < 2500 || event.defaultPrevented || !event.cancelable) return
        const value = raw.replace(/\r\n?/g, '\n')
        if (!value.includes('\n')) return
        event.preventDefault()
        const before = { text: el.value, start: el.selectionStart, end: el.selectionEnd }
        const start = before.start + value.length
        const after = {
          text: before.text.slice(0, before.start) + value + before.text.slice(before.end),
          start,
          end: start,
        }
        edit = { before, after }
        put(after)
      }
      const paste = (e: ClipboardEvent) => insert(e, e.clipboardData?.getData('text/plain'))
      const incoming = (e: InputEvent) => {
        if (!e.isComposing && e.inputType.startsWith('insert')) insert(e, e.data)
      }
      const undo = (e: KeyboardEvent) => {
        if (!edit || e.isComposing || !(e.ctrlKey || e.metaKey) || e.altKey) return
        const key = e.key.toLowerCase()
        if (key !== 'z' && key !== 'y') return
        const forward = e.shiftKey || key === 'y'
        const [next, from] = forward ? [edit.after, edit.before] : [edit.before, edit.after]
        if (el.value !== from.text) return
        e.preventDefault()
        e.stopPropagation()
        put(next)
      }
      el.addEventListener('paste', paste)
      el.addEventListener('beforeinput', incoming)
      el.addEventListener('keydown', undo)
      return () => {
        ref.current = null
        el.removeEventListener('paste', paste)
        el.removeEventListener('beforeinput', incoming)
        el.removeEventListener('keydown', undo)
      }
    },
    [ref],
  )
}
