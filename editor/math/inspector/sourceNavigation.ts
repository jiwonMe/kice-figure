export type Span = { start: number; end: number }
export function lineSpan(text: string, line: number): Span | undefined {
  if (line < 0 || !Number.isSafeInteger(line)) return
  let start = 0
  for (let i = 0; i < line; i++) {
    start = text.indexOf('\n', start) + 1
    if (!start) return
  }
  const end = text.indexOf('\n', start)
  return { start, end: end === -1 ? text.length : end }
}

export function findSource(text: string, query: string): Span[] {
  if (!query) return []
  const line = /^:(\d+)$/.exec(query.trim())
  if (line) {
    const range = lineSpan(text, +line[1] - 1)
    return range ? [range] : []
  }
  const haystack = text.toLowerCase(),
    needle = query.toLowerCase()
  const ranges: Span[] = []
  for (let start = haystack.indexOf(needle); start >= 0; start = haystack.indexOf(needle, start + needle.length)) {
    ranges.push({ start, end: start + needle.length })
  }
  return ranges
}
export function location(text: string, offset: number) {
  const prefix = text.slice(0, offset)
  return { line: prefix.split('\n').length, column: offset - prefix.lastIndexOf('\n') }
}

export function revealSource(el: HTMLTextAreaElement, span: Span, focus = true) {
  if (focus) el.focus({ preventScroll: true })
  el.setSelectionRange(span.start, span.end)
  const { line, column } = location(el.value, span.start)
  const style = getComputedStyle(el)
  const step = parseFloat(style.lineHeight)
  el.scrollTop = Math.max(0, (line - 1) * step - el.clientHeight / 3)
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return
  ctx.font = style.fontSize + ' ' + style.fontFamily
  const left = ctx.measureText(el.value.slice(span.start + 1 - column, span.start)).width
  el.scrollLeft = Math.max(0, left - el.clientWidth / 3)
  if (focus) return
  // Native selection isn't painted while the find input owns focus.
  const width = ctx.measureText(el.value.slice(span.start, span.end)).width
  el.style.setProperty('--found-left', left + 'px')
  el.style.setProperty('--found-width', width + 'px')
}
