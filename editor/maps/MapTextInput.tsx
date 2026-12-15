import { useEffect, useState, useRef } from 'react'

export function MapTextInput({
  original,
  x,
  y,
  z,
  size,
  leading = 1.12,
  font,
  title,
  limit,
  single = false,
  finishEdit,
}: {
  original: string
  x: number
  y: number
  z: number
  size: number
  leading?: number
  font?: import('../../src/maps/caption-style').MapCaptionStyle['labelFont']
  title: string
  limit: number
  single?: boolean
  finishEdit: (label: string, accept: boolean) => void
}) {
  const [text, draft] = useState(original)
  const input = useRef<HTMLTextAreaElement>(null)
  const done = useRef(false)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  function finish(accept: boolean) {
    if (done.current) return
    done.current = true
    const label = text
    finishEdit(label, accept)
  }
  const w = Math.max(
    64,
    Math.min((Math.max(...text.split('\n').map((v) => v.length)) + 1.5) * size * z, Math.max(100, limit * z)),
  )
  return (
    <textarea
      aria-label={title}
      className="ms-label-editor"
      ref={input}
      value={text}
      rows={Math.max(1, text.split('\n').length)}
      style={{
        left: x * z,
        top: y * z,
        width: w,
        fontSize: Math.max(13, size * z),
        fontFamily:
          font === 'serif'
            ? 'SM중명조, KoPubWorldBatang, AppleMyungjo, serif'
            : font?.startsWith('gothic')
              ? 'Pretendard, Apple SD Gothic Neo, sans-serif'
              : undefined,
        lineHeight: leading,
      }}
      onChange={(e) => draft(single ? e.currentTarget.value.replace(/[\r\n]+/g, ' ') : e.currentTarget.value)}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.preventDefault()
          finish(false)
        } else if (e.key === 'Enter' && (!e.shiftKey || single)) {
          e.preventDefault()
          finish(true)
        }
      }}
    />
  )
}
